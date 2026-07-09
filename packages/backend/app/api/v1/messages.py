from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, field_serializer
from typing import Optional, List
from uuid import UUID
from datetime import datetime

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.models.message import MessageThread, Message, ThreadParticipant

router = APIRouter()


class MessageResponse(BaseModel):
    id: UUID
    sender_id: UUID
    content: str
    file_url: Optional[str] = None
    file_name: Optional[str] = None
    sent_at: datetime
    read_at: Optional[datetime] = None

    class Config:
        from_attributes = True

    @field_serializer("id")
    def serialize_id(self, v: UUID) -> str:
        return str(v)

    @field_serializer("sender_id")
    def serialize_sender_id(self, v: UUID) -> str:
        return str(v)

    @field_serializer("sent_at")
    def serialize_sent_at(self, v: datetime) -> str:
        return v.isoformat()

    @field_serializer("read_at")
    def serialize_read_at(self, v: Optional[datetime]) -> Optional[str]:
        return v.isoformat() if v else None


class ParticipantInfo(BaseModel):
    id: UUID
    full_name: str
    email: str

    class Config:
        from_attributes = True

    @field_serializer("id")
    def serialize_id(self, v: UUID) -> str:
        return str(v)


class ThreadResponse(BaseModel):
    id: UUID
    application_id: Optional[UUID] = None
    lead_id: Optional[UUID] = None
    created_at: datetime
    last_message: Optional[MessageResponse] = None
    participants: List[ParticipantInfo] = []

    class Config:
        from_attributes = True

    @field_serializer("id")
    def serialize_id(self, v: UUID) -> str:
        return str(v)

    @field_serializer("application_id")
    def serialize_application_id(self, v: Optional[UUID]) -> Optional[str]:
        return str(v) if v else None

    @field_serializer("lead_id")
    def serialize_lead_id(self, v: Optional[UUID]) -> Optional[str]:
        return str(v) if v else None

    @field_serializer("created_at")
    def serialize_created_at(self, v: datetime) -> str:
        return v.isoformat()


class ThreadDetailResponse(BaseModel):
    id: UUID
    application_id: Optional[UUID] = None
    created_at: datetime
    participants: List[ParticipantInfo]

    class Config:
        from_attributes = True

    @field_serializer("id")
    def serialize_id(self, v: UUID) -> str:
        return str(v)

    @field_serializer("application_id")
    def serialize_application_id(self, v: Optional[UUID]) -> Optional[str]:
        return str(v) if v else None

    @field_serializer("created_at")
    def serialize_created_at(self, v: datetime) -> str:
        return v.isoformat()


class ThreadCreate(BaseModel):
    application_id: Optional[UUID] = None
    participant_ids: List[UUID]


class MessageCreate(BaseModel):
    content: str
    file_url: Optional[str] = None
    file_name: Optional[str] = None


async def _get_participants_info(db: AsyncSession, thread_id: UUID) -> List[ParticipantInfo]:
    result = await db.execute(
        select(ThreadParticipant)
        .where(ThreadParticipant.thread_id == thread_id)
    )
    participants = result.scalars().all()
    infos = []
    for p in participants:
        user_result = await db.execute(select(User).where(User.id == p.user_id))
        user = user_result.scalar_one_or_none()
        if user:
            infos.append(ParticipantInfo(id=user.id, full_name=user.full_name, email=user.email))
    return infos


@router.get("/threads", response_model=List[ThreadResponse])
async def list_threads(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(ThreadParticipant)
        .where(ThreadParticipant.user_id == current_user.id)
    )
    participations = result.scalars().all()

    thread_ids = [p.thread_id for p in participations]

    threads = []
    for thread_id in thread_ids:
        result = await db.execute(select(MessageThread).where(MessageThread.id == thread_id))
        thread = result.scalar_one_or_none()
        if thread:
            last_msg_result = await db.execute(
                select(Message)
                .where(Message.thread_id == thread_id)
                .order_by(Message.sent_at.desc())
                .limit(1)
            )
            last_message = last_msg_result.scalar_one_or_none()
            participants = await _get_participants_info(db, thread_id)
            threads.append({
                "id": str(thread.id),
                "application_id": str(thread.application_id) if thread.application_id else None,
                "lead_id": str(thread.lead_id) if thread.lead_id else None,
                "created_at": thread.created_at,
                "last_message": last_message,
                "participants": participants,
            })

    return threads


@router.post("/threads", response_model=ThreadDetailResponse)
async def create_thread(
    data: ThreadCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    thread = MessageThread(application_id=data.application_id)
    db.add(thread)
    await db.flush()

    for participant_id in data.participant_ids:
        tp = ThreadParticipant(thread_id=thread.id, user_id=participant_id)
        db.add(tp)

    await db.flush()

    participants = await _get_participants_info(db, thread.id)

    return ThreadDetailResponse(
        id=str(thread.id),
        application_id=str(thread.application_id) if thread.application_id else None,
        created_at=thread.created_at,
        participants=participants,
    )


@router.get("/threads/{thread_id}", response_model=ThreadDetailResponse)
async def get_thread(
    thread_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(MessageThread).where(MessageThread.id == thread_id))
    thread = result.scalar_one_or_none()

    if not thread:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Thread not found",
        )

    participants = await _get_participants_info(db, thread_id)

    return ThreadDetailResponse(
        id=str(thread.id),
        application_id=str(thread.application_id) if thread.application_id else None,
        created_at=thread.created_at,
        participants=participants,
    )


@router.get("/threads/{thread_id}/messages", response_model=List[MessageResponse])
async def get_thread_messages(
    thread_id: UUID,
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(
        select(Message)
        .where(Message.thread_id == thread_id)
        .order_by(Message.sent_at.desc())
        .offset(skip)
        .limit(limit)
    )
    messages = result.scalars().all()
    return messages


@router.post("/threads/{thread_id}/messages", response_model=MessageResponse)
async def send_message(
    thread_id: UUID,
    data: MessageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    message = Message(
        thread_id=thread_id,
        sender_id=current_user.id,
        content=data.content,
        file_url=data.file_url,
        file_name=data.file_name,
    )
    db.add(message)
    await db.flush()

    return message


@router.put("/{message_id}/read")
async def mark_message_read(
    message_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Message).where(Message.id == message_id))
    message = result.scalar_one_or_none()

    if not message:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Message not found",
        )

    message.read_at = datetime.utcnow()

    return {"message": "Message marked as read"}

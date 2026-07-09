from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel, field_serializer
from typing import Optional, List
from uuid import UUID
from datetime import datetime

from app.core.database import get_db
from app.core.security import require_role, get_current_user
from app.core.notifications import send_email
from app.models.user import User
from app.models.email_log import EmailLog
from app.models.newsletter import NewsletterSubscriber

router = APIRouter()


class SubscribeRequest(BaseModel):
    email: str
    full_name: Optional[str] = None


class UnsubscribeRequest(BaseModel):
    email: str


class SendNewsletterRequest(BaseModel):
    subject: str
    body_text: str
    body_html: Optional[str] = None


class SubscriberResponse(BaseModel):
    id: UUID
    email: str
    full_name: Optional[str] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

    @field_serializer("id")
    def serialize_id(self, v: UUID) -> str:
        return str(v)

    @field_serializer("created_at")
    def serialize_created_at(self, v: datetime) -> str:
        return v.isoformat()


class NewsletterStats(BaseModel):
    total_subscribers: int


@router.post("/subscribe", response_model=SubscriberResponse)
async def subscribe(
    request: SubscribeRequest,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(NewsletterSubscriber).where(NewsletterSubscriber.email == request.email)
    )
    existing = result.scalar_one_or_none()

    if existing:
        existing.is_active = True
        existing.full_name = request.full_name or existing.full_name
        return existing

    subscriber = NewsletterSubscriber(
        email=request.email,
        full_name=request.full_name,
    )
    db.add(subscriber)
    await db.flush()
    return subscriber


@router.post("/unsubscribe")
async def unsubscribe(
    request: UnsubscribeRequest,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(NewsletterSubscriber).where(NewsletterSubscriber.email == request.email)
    )
    subscriber = result.scalar_one_or_none()

    if not subscriber:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscriber not found",
        )

    subscriber.is_active = False
    return {"message": "Unsubscribed successfully"}


@router.get("/subscribers", response_model=List[SubscriberResponse])
async def list_subscribers(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(NewsletterSubscriber)
        .where(NewsletterSubscriber.is_active == True)
        .order_by(NewsletterSubscriber.created_at.desc())
        .offset(skip)
        .limit(limit)
    )
    subscribers = result.scalars().all()
    return subscribers


@router.post("/send")
async def send_newsletter(
    request: SendNewsletterRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(NewsletterSubscriber).where(NewsletterSubscriber.is_active == True)
    )
    subscribers = result.scalars().all()

    if not subscribers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active subscribers found",
        )

    sent_count = 0
    failed_count = 0

    for subscriber in subscribers:
        try:
            success = await send_email(
                to=subscriber.email,
                subject=request.subject,
                body=request.body_text,
                html=request.body_html,
                category="newsletter",
                db=db,
            )
            if success:
                sent_count += 1
            else:
                failed_count += 1
        except Exception as e:
            failed_count += 1
            email_log = EmailLog(
                to_email=subscriber.email,
                from_email=current_user.email,
                subject=request.subject,
                body_text=request.body_text,
                status="failed",
                category="newsletter",
                error_message=str(e),
            )
            db.add(email_log)

    return {
        "message": "Newsletter sent",
        "total_subscribers": len(subscribers),
        "sent": sent_count,
        "failed": failed_count,
    }


@router.get("/stats", response_model=NewsletterStats)
async def get_newsletter_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(func.count(NewsletterSubscriber.id))
        .where(NewsletterSubscriber.is_active == True)
    )
    total = result.scalar() or 0
    return NewsletterStats(total_subscribers=total)

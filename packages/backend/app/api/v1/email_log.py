from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel, field_serializer
from typing import Optional, List
from uuid import UUID
from datetime import datetime

from app.core.database import get_db
from app.core.security import require_role
from app.models.user import User
from app.models.email_log import EmailLog

router = APIRouter()


class EmailLogResponse(BaseModel):
    id: UUID
    to_email: str
    from_email: str
    subject: str
    body_text: Optional[str] = None
    status: str
    category: str
    error_message: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

    @field_serializer("id")
    def serialize_id(self, v: UUID) -> str:
        return str(v)

    @field_serializer("created_at")
    def serialize_created_at(self, v: datetime) -> str:
        return v.isoformat()


class EmailLogStats(BaseModel):
    total: int
    by_category: dict
    by_status: dict


@router.get("/stats", response_model=EmailLogStats)
async def get_email_log_stats(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(select(func.count(EmailLog.id)))
    total = result.scalar() or 0

    cat_result = await db.execute(
        select(EmailLog.category, func.count(EmailLog.id)).group_by(EmailLog.category)
    )
    by_category = {row[0]: row[1] for row in cat_result.all()}

    status_result = await db.execute(
        select(EmailLog.status, func.count(EmailLog.id)).group_by(EmailLog.status)
    )
    by_status = {row[0]: row[1] for row in status_result.all()}

    return EmailLogStats(total=total, by_category=by_category, by_status=by_status)


@router.get("/", response_model=List[EmailLogResponse])
async def list_email_logs(
    category: Optional[str] = None,
    email_status: Optional[str] = Query(None, alias="status"),
    skip: int = 0,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    query = select(EmailLog)

    if category:
        query = query.where(EmailLog.category == category)
    if email_status:
        query = query.where(EmailLog.status == email_status)

    query = query.order_by(EmailLog.created_at.desc())
    result = await db.execute(query.offset(skip).limit(limit))
    logs = result.scalars().all()
    return logs


@router.get("/{log_id}", response_model=EmailLogResponse)
async def get_email_log(
    log_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(select(EmailLog).where(EmailLog.id == log_id))
    log = result.scalar_one_or_none()

    if not log:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Email log not found",
        )

    return log

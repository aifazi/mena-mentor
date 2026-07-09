from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID
from datetime import datetime, timedelta

from app.core.database import get_db
from app.core.security import require_role
from app.models.user import User
from app.models.lead import Lead
from app.models.application import Application
from app.models.customer import Customer
from app.models.appointment import Appointment
from app.models.document import Document
from app.models.invoice import Invoice, Payment
from app.models.task import Task

router = APIRouter()


class DashboardMetrics(BaseModel):
    revenue_today: float
    revenue_mtd: float
    revenue_ytd: float
    active_clients: int
    new_leads_today: int
    new_leads_week: int
    pending_approvals: int
    appointments_today: int
    open_tasks: int
    pending_payments: float
    renewals_due_30: int
    renewals_due_60: int
    renewals_due_90: int
    conversion_rate: float


@router.get("/dashboard", response_model=DashboardMetrics)
async def get_dashboard_metrics(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    now = datetime.utcnow()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    month_start = today_start.replace(day=1)
    year_start = month_start.replace(month=1)
    
    # Active clients (in Processing stage)
    result = await db.execute(
        select(func.count(Application.id))
        .where(Application.current_stage == "processing")
    )
    active_clients = result.scalar() or 0
    
    # New leads today
    result = await db.execute(
        select(func.count(Lead.id))
        .where(Lead.created_at >= today_start)
    )
    new_leads_today = result.scalar() or 0
    
    # New leads this week
    week_start = today_start - timedelta(days=today_start.weekday())
    result = await db.execute(
        select(func.count(Lead.id))
        .where(Lead.created_at >= week_start)
    )
    new_leads_week = result.scalar() or 0
    
    # Pending document approvals
    result = await db.execute(
        select(func.count(Document.id))
        .where(Document.status == "pending_review")
    )
    pending_approvals = result.scalar() or 0
    
    # Appointments today
    result = await db.execute(
        select(func.count(Appointment.id))
        .where(Appointment.appointment_date == today_start.date())
        .where(Appointment.status == "booked")
    )
    appointments_today = result.scalar() or 0
    
    # Pending payments
    result = await db.execute(
        select(func.sum(Invoice.total))
        .where(Invoice.status == "pending")
    )
    pending_payments = float(result.scalar() or 0)

    # Revenue today (from paid invoices)
    result = await db.execute(
        select(func.coalesce(func.sum(Invoice.total), 0))
        .where(Invoice.status == "paid")
        .where(Invoice.paid_at >= today_start)
    )
    revenue_today = float(result.scalar() or 0)

    # Revenue MTD
    result = await db.execute(
        select(func.coalesce(func.sum(Invoice.total), 0))
        .where(Invoice.status == "paid")
        .where(Invoice.paid_at >= month_start)
    )
    revenue_mtd = float(result.scalar() or 0)

    # Revenue YTD
    result = await db.execute(
        select(func.coalesce(func.sum(Invoice.total), 0))
        .where(Invoice.status == "paid")
        .where(Invoice.paid_at >= year_start)
    )
    revenue_ytd = float(result.scalar() or 0)

    # Open tasks
    result = await db.execute(
        select(func.count(Task.id))
        .where(Task.status.in_(["pending", "in_progress"]))
    )
    open_tasks = result.scalar() or 0

    # Renewals due (using document expiry dates)
    now_date = now.date()
    in_30 = now_date + timedelta(days=30)
    in_60 = now_date + timedelta(days=60)
    in_90 = now_date + timedelta(days=90)

    result = await db.execute(
        select(func.count(Document.id))
        .where(Document.expiry_date != None)
        .where(Document.expiry_date >= now_date)
        .where(Document.expiry_date <= in_30)
    )
    renewals_due_30 = result.scalar() or 0

    result = await db.execute(
        select(func.count(Document.id))
        .where(Document.expiry_date != None)
        .where(Document.expiry_date >= now_date)
        .where(Document.expiry_date <= in_60)
    )
    renewals_due_60 = result.scalar() or 0

    result = await db.execute(
        select(func.count(Document.id))
        .where(Document.expiry_date != None)
        .where(Document.expiry_date >= now_date)
        .where(Document.expiry_date <= in_90)
    )
    renewals_due_90 = result.scalar() or 0

    # Conversion rate (leads -> applications)
    result = await db.execute(select(func.count(Lead.id)))
    total_leads = result.scalar() or 0

    result = await db.execute(select(func.count(Application.id)))
    total_apps = result.scalar() or 0

    conversion_rate = round((total_apps / total_leads * 100) if total_leads > 0 else 0, 2)

    return DashboardMetrics(
        revenue_today=revenue_today,
        revenue_mtd=revenue_mtd,
        revenue_ytd=revenue_ytd,
        active_clients=active_clients,
        new_leads_today=new_leads_today,
        new_leads_week=new_leads_week,
        pending_approvals=pending_approvals,
        appointments_today=appointments_today,
        open_tasks=open_tasks,
        pending_payments=pending_payments,
        renewals_due_30=renewals_due_30,
        renewals_due_60=renewals_due_60,
        renewals_due_90=renewals_due_90,
        conversion_rate=conversion_rate,
    )


VALID_ROLES = ["customer", "consultant", "senior_consultant", "admin", "super_admin"]


class RoleUpdateRequest(BaseModel):
    role: str


@router.get("/users")
async def list_users(
    role: Optional[str] = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    query = select(User)

    if role:
        query = query.where(User.role == role)

    count_query = select(func.count(User.id))
    if role:
        count_query = count_query.where(User.role == role)
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0

    result = await db.execute(query.offset(skip).limit(limit))
    users = result.scalars().all()

    return {
        "total": total,
        "users": [
            {
                "id": str(u.id),
                "email": u.email,
                "full_name": u.full_name,
                "role": u.role,
                "status": u.status,
                "created_at": u.created_at,
            }
            for u in users
        ],
    }


@router.put("/users/{user_id}/role")
async def update_user_role(
    user_id: UUID,
    request: RoleUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    if request.role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role. Must be one of: {', '.join(VALID_ROLES)}",
        )

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    user.role = request.role

    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "role": user.role,
        "status": user.status,
        "created_at": user.created_at,
    }

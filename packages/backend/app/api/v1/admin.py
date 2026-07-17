import asyncio
import hashlib
import re
import secrets
from datetime import datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import delete, func, or_, select
from sqlalchemy import delete as sa_delete
from sqlalchemy import update as sa_update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.database import get_db
from app.core.notifications import send_email
from app.core.permissions import ALL_PERMISSIONS
from app.core.security import (
    create_access_token,
    get_password_hash,
    require_permission,
    require_role,
    user_token_data,
)
from app.models.application import Application
from app.models.appointment import Appointment, ConsultantAvailability, ConsultantBlockedDate
from app.models.audit import AuditLog
from app.models.customer import Customer
from app.models.document import Document
from app.models.employee import Department, Designation, Employee
from app.models.invoice import Invoice
from app.models.journey import CustomerMilestone
from app.models.lead import Lead, LeadNote
from app.models.message import Message, MessageThread, ThreadParticipant
from app.models.notification import Notification, NotificationTemplate
from app.models.organization import Module, Organization, OrganizationModule
from app.models.role import Role, user_roles
from app.models.service import FreeZone, Service
from app.models.task import Task
from app.models.team import Team, team_members
from app.models.ticket import Ticket, TicketMessage
from app.models.user import User
from app.models.audit import AuditLog
from app.modules.registry import registry
from app.modules.uae_formation.models.customer_profile import UaeCustomerProfile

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
    open_tickets: int
    new_tickets_today: int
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
    week_start = today_start - timedelta(days=today_start.weekday())
    now_date = now.date()
    in_30 = now_date + timedelta(days=30)
    in_60 = now_date + timedelta(days=60)
    in_90 = now_date + timedelta(days=90)

    async def _count(query):
        r = await db.execute(query)
        return r.scalar() or 0

    async def _sum(query):
        r = await db.execute(query)
        return float(r.scalar() or 0)

    results = await asyncio.gather(
        _count(select(func.count(Application.id)).where(Application.current_stage == "processing")),
        _count(select(func.count(Lead.id)).where(Lead.created_at >= today_start)),
        _count(select(func.count(Lead.id)).where(Lead.created_at >= week_start)),
        _count(select(func.count(Document.id)).where(Document.status == "pending_review")),
        _count(select(func.count(Appointment.id)).where(Appointment.appointment_date == today_start.date(), Appointment.status == "booked")),
        _sum(select(func.coalesce(func.sum(Invoice.total), 0)).where(Invoice.status == "pending")),
        _sum(select(func.coalesce(func.sum(Invoice.total), 0)).where(Invoice.status == "paid", Invoice.paid_at >= today_start)),
        _sum(select(func.coalesce(func.sum(Invoice.total), 0)).where(Invoice.status == "paid", Invoice.paid_at >= month_start)),
        _sum(select(func.coalesce(func.sum(Invoice.total), 0)).where(Invoice.status == "paid", Invoice.paid_at >= year_start)),
        _count(select(func.count(Task.id)).where(Task.status.in_(["pending", "in_progress"]))),
        _count(select(func.count(Ticket.id)).where(Ticket.status.in_(["open", "in_progress", "waiting_on_customer"]))),
        _count(select(func.count(Ticket.id)).where(Ticket.created_at >= today_start)),
        _count(select(func.count(Document.id)).where(Document.expiry_date is not None, Document.expiry_date.between(now_date, in_30))),
        _count(select(func.count(Document.id)).where(Document.expiry_date is not None, Document.expiry_date.between(now_date, in_60))),
        _count(select(func.count(Document.id)).where(Document.expiry_date is not None, Document.expiry_date.between(now_date, in_90))),
        _count(select(func.count(Lead.id))),
        _count(select(func.count(Application.id))),
    )

    (active_clients, new_leads_today, new_leads_week, pending_approvals,
     appointments_today, pending_payments, revenue_today, revenue_mtd,
     revenue_ytd, open_tasks, open_tickets, new_tickets_today,
     renewals_due_30, renewals_due_60, renewals_due_90,
     total_leads, total_apps) = results

    conversion_rate = round((total_apps / total_leads * 100) if total_leads > 0 else 0, 2)

    return DashboardMetrics(
        revenue_today=revenue_today, revenue_mtd=revenue_mtd, revenue_ytd=revenue_ytd,
        active_clients=active_clients, new_leads_today=new_leads_today,
        new_leads_week=new_leads_week, pending_approvals=pending_approvals,
        appointments_today=appointments_today, open_tasks=open_tasks,
        open_tickets=open_tickets, new_tickets_today=new_tickets_today,
        pending_payments=pending_payments, renewals_due_30=renewals_due_30,
        renewals_due_60=renewals_due_60, renewals_due_90=renewals_due_90,
        conversion_rate=conversion_rate,
    )


VALID_ROLES = ["customer", "consultant", "senior_consultant", "admin", "super_admin"]


class RoleUpdateRequest(BaseModel):
    role: str


@router.get("/users")
async def list_users(
    role: str | None = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    query = select(User).options(selectinload(User.roles), selectinload(User.organization))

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
                "username": u.username,
                "phone": u.phone,
                "role": u.primary_role,
                "roles": u.role_names,
                "status": u.status,
                "email_verified": u.email_verified,
                "organization_id": str(u.organization_id) if u.organization_id else None,
                "organization_name": u.organization.name if u.organization else None,
                "created_at": u.created_at,
            }
            for u in users
        ],
    }


class CreateUserRequest(BaseModel):
    email: EmailStr
    full_name: str
    username: str | None = None
    phone: str | None = None
    roles: list[str] = ["customer"]
    status: str = "active"
    password: str | None = None
    send_verification: bool = True


class UserRolesRequest(BaseModel):
    roles: list[str]


class AssignOrgRequest(BaseModel):
    organization_id: str


class RoleCreateRequest(BaseModel):
    name: str
    display_name: str
    description: str | None = None
    permissions: list[str] = []


class RoleUpdateRequest2(BaseModel):
    display_name: str | None = None
    description: str | None = None
    permissions: list[str] | None = None


def _primary_from_names(names: list[str]) -> str:
    from app.models.user import PRIMARY_ROLE_ORDER

    for r in PRIMARY_ROLE_ORDER:
        if r in names:
            return r
    return names[0] if names else "customer"


async def _resolve_roles(db: AsyncSession, role_names: list[str]) -> list[Role]:
    role_names = [r for r in (role_names or []) if r]
    if not role_names:
        return []
    result = await db.execute(select(Role).where(Role.name.in_(role_names)))
    found = result.scalars().all()
    found_names = {r.name for r in found}
    missing = [n for n in role_names if n not in found_names]
    if missing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown role(s): {', '.join(missing)}",
        )
    return found


async def _set_user_roles(db: AsyncSession, user: User, role_names: list[str]) -> None:
    roles = await _resolve_roles(db, role_names)
    await db.execute(delete(user_roles).where(user_roles.c.user_id == user.id))
    for r in roles:
        await db.execute(
            user_roles.insert().values(user_id=user.id, role_id=r.id)
        )
    user.role = _primary_from_names(role_names)


@router.post("/users", status_code=status.HTTP_201_CREATED)
async def create_user(
    data: CreateUserRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    if data.status not in ("active", "inactive"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid status. Must be 'active' or 'inactive'.",
        )

    existing = await db.execute(select(User).where(User.email == data.email))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    if data.username:
        existing_user = await db.execute(select(User).where(User.username == data.username.strip().lower()))
        if existing_user.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A user with this username already exists.",
            )

    if data.phone:
        existing_phone = await db.execute(select(User).where(User.phone == data.phone.strip()))
        if existing_phone.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A user with this phone number already exists.",
            )

    placeholder = secrets.token_urlsafe(32)
    if data.password:
        raw_password = data.password
        password_hash_val = get_password_hash(data.password)
    else:
        raw_password = placeholder
        password_hash_val = get_password_hash(placeholder)
    roles = await _resolve_roles(db, data.roles)
    primary = _primary_from_names(data.roles)

    user = User(
        email=data.email,
        password_hash=password_hash_val,
        full_name=data.full_name,
        username=data.username.strip().lower() if data.username else None,
        phone=data.phone.strip() if data.phone else None,
        role=primary,
        status=data.status,
        email_verified=False,
        email_verification_token=None,
    )
    db.add(user)
    await db.flush()

    for r in roles:
        await db.execute(
            user_roles.insert().values(user_id=user.id, role_id=r.id)
        )

    if primary == "customer" or "customer" in data.roles:
        db.add(Customer(user_id=user.id, full_name=data.full_name))

    if data.send_verification:
        raw_token = secrets.token_urlsafe(32)
        prehash = hashlib.sha256(raw_token.encode()).hexdigest()
        user.email_verification_token = get_password_hash(prehash)
        invite_url = f"{settings.FRONTEND_URL}/accept-invite?token={raw_token}&email={user.email}"
        body = (
            f"Hello {user.full_name},\n\n"
            f"An administrator created an account for you.\n\n"
            f"Please set your password to activate your account:\n{invite_url}\n\n"
            f"This link expires in 7 days."
        )
        html = (
            f"<p>Hello {user.full_name},</p>"
            f"<p>An administrator created an account for you.</p>"
            f'<p style="text-align:center;margin:32px 0">'
            f'<a href="{invite_url}" '
            f'style="display:inline-block;padding:12px 32px;background-color:#0B6E7C;color:#fff;'
            f'text-decoration:none;border-radius:4px;font-size:16px">Set Password & Activate</a></p>'
            f'<p style="color:#666;font-size:13px">Or copy this link: <br><code>{invite_url}</code></p>'
            f"<p>This link expires in 7 days.</p>"
        )
        await send_email(
            user.email,
            "Set your password to activate your account",
            body,
            html,
            category="verification",
            db=db,
        )
    else:
        user.email_verified = True
        user.email_verification_token = None

    await db.commit()
    await db.refresh(user)

    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "username": user.username,
        "phone": user.phone,
        "role": user.primary_role,
        "roles": user.role_names,
        "status": user.status,
        "email_verified": user.email_verified,
        "created_at": user.created_at,
        "temporary_password": None if data.password else raw_password,
    }


@router.post("/users/{user_id}/verify")
async def verify_user(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(User).options(selectinload(User.roles)).where(User.id == user_id)
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    user.email_verified = True
    user.email_verification_token = None
    await db.commit()
    await db.refresh(user)

    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "role": user.primary_role,
        "roles": user.role_names,
        "status": user.status,
        "email_verified": user.email_verified,
        "created_at": user.created_at,
    }


@router.put("/users/{user_id}/role")
async def update_user_role(
    user_id: UUID,
    request: RoleUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    if request.role not in VALID_ROLES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid role. Must be one of: {', '.join(VALID_ROLES)}",
        )

    result = await db.execute(
        select(User).options(selectinload(User.roles)).where(User.id == user_id)
    )
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    # Set as the single (primary) role.
    await _set_user_roles(db, user, [request.role])
    await db.commit()
    await db.refresh(user)

    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "role": user.primary_role,
        "roles": user.role_names,
        "status": user.status,
        "created_at": user.created_at,
    }


@router.put("/users/{user_id}/roles")
async def update_user_roles(
    user_id: UUID,
    request: UserRolesRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(User).options(selectinload(User.roles)).where(User.id == user_id)
    )
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )

    await _set_user_roles(db, user, request.roles)
    await db.commit()
    await db.refresh(user)

    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "role": user.primary_role,
        "roles": user.role_names,
        "status": user.status,
        "created_at": user.created_at,
    }


@router.put("/users/{user_id}/organization")
async def assign_user_organization(
    user_id: UUID,
    data: AssignOrgRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    result = await db.execute(
        select(User).options(selectinload(User.roles), selectinload(User.organization)).where(User.id == user_id)
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    org_result = await db.execute(select(Organization).where(Organization.id == data.organization_id))
    org = org_result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")
    if org.status != "active":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Organization is not active")

    if user.organization_id and user.organization_id != org.id:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="User already belongs to another organization")

    user.organization_id = org.id
    await db.commit()
    await db.refresh(user)

    org_slug = org.slug if hasattr(org, 'slug') else None
    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "role": user.primary_role,
        "roles": user.role_names,
        "organization_id": str(org.id),
        "organization_slug": org_slug,
        "status": user.status,
        "created_at": user.created_at,
    }


# ── Admin User Profile Management ─────────────────

class AdminUserProfileUpdate(BaseModel):
    full_name: str | None = None
    username: str | None = None
    phone: str | None = None
    email: str | None = None
    status: str | None = None
    password: str | None = None


async def _check_unique_user_field(db: AsyncSession, field: str, value: str, exclude_id: UUID) -> None:
    column = getattr(User, field, None)
    if not column:
        return
    result = await db.execute(select(User).where(column == value, User.id != exclude_id))
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A user with this {field} already exists.",
        )


@router.get("/users/{user_id}/profile")
async def get_admin_user_profile(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    """Get detailed user profile with ticket/application/lead stats."""
    result = await db.execute(
        select(User).options(selectinload(User.roles), selectinload(User.customer_profile), selectinload(User.organization)).where(User.id == user_id)
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    customer = user.customer_profile
    customer_id = customer.id if customer else None

    # Ticket stats
    ticket_stats = {"total": 0, "open": 0, "in_progress": 0, "resolved": 0, "closed": 0}
    recent_tickets = []
    if customer_id:
        tkt_result = await db.execute(
            select(Ticket.id, Ticket.ticket_number, Ticket.subject, Ticket.status,
                   Ticket.priority, Ticket.category, Ticket.created_at)
            .where(Ticket.customer_id == customer_id).order_by(Ticket.created_at.desc()).limit(10)
        )
        for row in tkt_result.all():
            s = row.status
            ticket_stats["total"] += 1
            ticket_stats[s] = ticket_stats.get(s, 0) + 1
            recent_tickets.append({
                "id": str(row.id), "ticket_number": row.ticket_number, "subject": row.subject,
                "status": row.status, "priority": row.priority, "category": row.category,
                "created_at": row.created_at.isoformat() if row.created_at else None,
            })

    # Application stats
    app_stats = {"total": 0, "stages": {}}
    if customer_id:
        apps = (await db.execute(select(Application).where(Application.customer_id == customer_id))).scalars().all()
        app_stats["total"] = len(apps)
        for a in apps:
            app_stats["stages"][a.current_stage] = app_stats["stages"].get(a.current_stage, 0) + 1

    # Lead stats
    lead_stats = {"total": 0, "stages": {}}
    if customer_id:
        leads = (await db.execute(select(Lead).where(Lead.customer_id == customer_id))).scalars().all()
        lead_stats["total"] = len(leads)
        for lead in leads:
            lead_stats["stages"][lead.stage] = lead_stats["stages"].get(lead.stage, 0) + 1

    # Recent messages (threads)
    recent_threads = []
    thread_ids = (await db.execute(
        select(MessageThread.id).join(ThreadParticipant).where(ThreadParticipant.user_id == user.id)
    )).scalars().all()
    for tid in thread_ids[:5]:
        last_msg = (await db.execute(
            select(Message).where(Message.thread_id == tid).order_by(Message.sent_at.desc()).limit(1)
        )).scalar_one_or_none()
        if last_msg:
            recent_threads.append({
                "thread_id": str(tid),
                "last_message": last_msg.content[:100] if last_msg.content else "",
                "sent_at": last_msg.sent_at,
                "sender_id": str(last_msg.sender_id),
            })

    def _s(v):
        return v.isoformat() if isinstance(v, datetime) else v

    org_name = None
    if user.organization:
        org_name = user.organization.name

    return {
        "id": str(user.id), "email": user.email, "full_name": user.full_name,
        "username": user.username, "phone": user.phone, "avatar_url": user.avatar_url,
        "role": user.primary_role, "roles": user.role_names, "status": user.status, "email_verified": user.email_verified,
        "mfa_enabled": user.mfa_enabled,
        "organization_id": str(user.organization_id) if user.organization_id else None,
        "organization_name": org_name,
        "last_login": _s(user.last_login), "created_at": _s(user.created_at),
        "has_customer_profile": customer is not None,
        "customer_id": str(customer_id) if customer_id else None,
        "ticket_stats": ticket_stats,
        "recent_tickets": [{**t, "created_at": _s(t["created_at"])} for t in recent_tickets],
        "application_stats": app_stats,
        "lead_stats": lead_stats,
        "recent_threads": [{**th, "sent_at": _s(th["sent_at"])} for th in recent_threads],
    }


@router.put("/users/{user_id}/profile")
async def update_admin_user_profile(
    user_id: UUID,
    data: AdminUserProfileUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    """Edit user profile (super_admin only)."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    updates = {}
    if data.full_name is not None:
        updates["full_name"] = data.full_name.strip()
    if data.username is not None:
        val = data.username.strip().lower()
        if val:
            await _check_unique_user_field(db, "username", val, user_id)
        updates["username"] = val or None
    if data.phone is not None:
        val = data.phone.strip()
        if val:
            await _check_unique_user_field(db, "phone", val, user_id)
        updates["phone"] = val or None
    if data.email is not None:
        val = data.email.strip().lower()
        if val:
            await _check_unique_user_field(db, "email", val, user_id)
        updates["email"] = val
    if data.status is not None:
        if data.status not in ("active", "inactive"):
            raise HTTPException(status_code=400, detail="Status must be 'active' or 'inactive'.")
        updates["status"] = data.status
    if data.password is not None and data.password.strip():
        updates["password_hash"] = get_password_hash(data.password)

    for key, val in updates.items():
        setattr(user, key, val)
    await db.commit()
    await db.refresh(user)
    return {
        "id": str(user.id), "email": user.email, "full_name": user.full_name,
        "username": user.username, "phone": user.phone, "avatar_url": user.avatar_url,
        "role": user.primary_role, "roles": user.role_names, "status": user.status,
    }


@router.get("/users/{user_id}/tickets")
async def get_user_tickets(
    user_id: UUID,
    skip: int = 0,
    limit: int = 20,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    """Get all tickets for a user."""
    result = await db.execute(
        select(User).options(selectinload(User.customer_profile)).where(User.id == user_id)
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    customer = user.customer_profile
    if not customer:
        return {"total": 0, "tickets": []}

    tkt_result = await db.execute(
        select(Ticket.id, Ticket.ticket_number, Ticket.subject, Ticket.status,
               Ticket.priority, Ticket.category, Ticket.created_at)
        .where(Ticket.customer_id == customer.id)
        .order_by(Ticket.created_at.desc()).offset(skip).limit(limit)
    )
    count_result = await db.execute(
        select(func.count(Ticket.id)).where(Ticket.customer_id == customer.id)
    )
    rows = tkt_result.all()
    return {
        "total": count_result.scalar() or 0,
        "tickets": [{
            "id": str(r.id), "ticket_number": r.ticket_number, "subject": r.subject,
            "status": r.status, "priority": r.priority, "category": r.category,
            "created_at": r.created_at.isoformat() if r.created_at else None,
            "message_count": 0,
        } for r in rows],
    }


@router.get("/users/{user_id}/threads")
async def get_user_threads(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    """Get all message threads for a user with last message."""
    thread_ids = (await db.execute(
        select(MessageThread.id).join(ThreadParticipant).where(ThreadParticipant.user_id == user_id)
    )).scalars().all()
    threads = []
    for tid in thread_ids:
        thread = (await db.execute(select(MessageThread).where(MessageThread.id == tid))).scalar_one()
        last_msg = (await db.execute(
            select(Message).where(Message.thread_id == tid).order_by(Message.sent_at.desc()).limit(1)
        )).scalar_one_or_none()
        # Get participants
        part_result = await db.execute(
            select(ThreadParticipant).where(ThreadParticipant.thread_id == tid)
        )
        participants = []
        for p in part_result.scalars().all():
            u = (await db.execute(select(User).where(User.id == p.user_id))).scalar_one()
            participants.append({"id": str(u.id), "full_name": u.full_name, "email": u.email})
        threads.append({
            "id": str(tid),
            "lead_id": str(thread.lead_id) if thread.lead_id else None,
            "created_at": thread.created_at,
            "last_message": last_msg.content[:200] if last_msg else None,
            "last_message_at": last_msg.sent_at if last_msg else None,
            "participants": participants,
        })
    return threads


# ── Roles management ──────────────────────────────


def _role_out(r: Role) -> dict:
    return {
        "id": str(r.id),
        "name": r.name,
        "display_name": r.display_name,
        "description": r.description,
        "permissions": r.permissions or [],
        "is_system": r.is_system,
        "created_at": r.created_at,
        "updated_at": r.updated_at,
    }


@router.get("/roles")
async def list_roles(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(select(Role).order_by(Role.name))
    return [_role_out(r) for r in result.scalars().all()]


@router.post("/roles", status_code=status.HTTP_201_CREATED)
async def create_role(
    data: RoleCreateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles:manage")),
):
    name = data.name.strip().lower()
    if not name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Role name is required.",
        )
    invalid = [p for p in data.permissions if p not in ALL_PERMISSIONS]
    if invalid:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unknown permission(s): {', '.join(invalid)}",
        )

    existing = await db.execute(select(Role).where(Role.name == name))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A role with this name already exists.",
        )

    role = Role(
        name=name,
        display_name=data.display_name or name,
        description=data.description,
        permissions=data.permissions,
        is_system=False,
    )
    db.add(role)
    await db.commit()
    await db.refresh(role)
    return _role_out(role)


@router.get("/roles/{role_id}")
async def get_role(
    role_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(select(Role).where(Role.id == role_id))
    role = result.scalar_one_or_none()
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Role not found",
        )
    return _role_out(role)


@router.put("/roles/{role_id}")
async def update_role(
    role_id: UUID,
    data: RoleUpdateRequest2,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles:manage")),
):
    result = await db.execute(select(Role).where(Role.id == role_id))
    role = result.scalar_one_or_none()
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Role not found",
        )

    if data.display_name is not None:
        role.display_name = data.display_name
    if data.description is not None:
        role.description = data.description
    if data.permissions is not None:
        invalid = [p for p in data.permissions if p not in ALL_PERMISSIONS]
        if invalid:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Unknown permission(s): {', '.join(invalid)}",
            )
        role.permissions = data.permissions

    await db.commit()
    await db.refresh(role)
    return _role_out(role)


@router.delete("/roles/{role_id}")
async def delete_role(
    role_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles:manage")),
):
    result = await db.execute(select(Role).where(Role.id == role_id))
    role = result.scalar_one_or_none()
    if not role:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Role not found",
        )
    if role.is_system:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="System roles cannot be deleted.",
        )

    await db.execute(delete(user_roles).where(user_roles.c.role_id == role.id))
    await db.delete(role)
    await db.commit()
    return {"message": "Role deleted."}


# ── Impersonation ──────────────────────────────────────
#
# Super-admin-only: generates a short-lived access token to
# "log in as" another user for support/debugging purposes.
# Fully audit-logged; the frontend should show a banner while
# impersonating.


@router.post("/users/{user_id}/impersonate")
async def impersonate_user(
    user_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    result = await db.execute(
        select(User).options(selectinload(User.roles)).where(User.id == user_id)
    )
    target = result.scalar_one_or_none()
    if not target:
        raise HTTPException(status_code=404, detail="User not found.")

    token = create_access_token(
        data=user_token_data(target),
        expires_delta=timedelta(minutes=15),
    )

    db.add(AuditLog(
        user_id=current_user.id,
        action="impersonate",
        resource_type="user",
        resource_id=str(user_id),
        details=f"Super-admin {current_user.email} impersonated {target.email}",
    ))
    await db.commit()

    return {
        "access_token": token,
        "token_type": "bearer",
        "expires_in": 900,
        "user": {
            "id": str(target.id),
            "email": target.email,
            "full_name": target.full_name,
            "role": target.primary_role,
            "roles": target.role_names,
        },
    }


# ── Mock Data management ─────────────────────────────────


SEED_EMAILS = ("admin@uaebizlaunch.com", "consultant@uaebizlaunch.com", "customer@example.com")
SEED_DEPT_NAMES = ("Operations", "Sales & Consulting", "Finance & Accounts")
SEED_DESIGNATION_TITLES = ("Senior Consultant", "Consultant")
SEED_EMP_CODES = ("ADM-001", "CON-001")
SEED_FZ_NAMES = (
    "Dubai Multi Commodities Centre", "Abu Dhabi Global Market",
    "Dubai Internet City", "Sharjah Media City", "Ras Al Khaimah Economic Zone",
)
SEED_SVC_NAMES = (
    "Mainland Company Formation", "Free Zone Company Formation",
    "Trade Name Reservation", "PRO Services", "Visa Processing",
)
SEED_TEMPLATE_EVENTS = ("user_registered", "application_status_changed")


@router.get("/mock-data")
async def get_mock_data_status(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    """Check if seed/mock data exists."""
    user_count = await db.execute(
        select(func.count(User.id)).where(User.email.in_(SEED_EMAILS))
    )
    has_mock_data = user_count.scalar() > 0
    return {"has_mock_data": has_mock_data}


@router.post("/mock-data/seed")
async def seed_mock_data(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    """Run seed script to create mock data."""
    from seed import run_seed
    try:
        result = await run_seed(db)
        return {"success": True, "message": "Mock data seeded successfully.", "details": result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Seed failed: {str(e)}")


@router.post("/mock-data/clear")
async def clear_mock_data(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    """Remove all seed/mock data (preserves admin@uaebizlaunch.com user)."""
    user_result = await db.execute(
        select(User).where(User.email.in_(SEED_EMAILS))
    )
    seed_users = {u.email: u for u in user_result.scalars().all()}
    if not seed_users:
        return {"success": True, "message": "No mock data to clear."}

    user_ids = list({u.id for u in seed_users.values() if u.email != "admin@uaebizlaunch.com"})

    # Resolve seed customer (only for non-admin seed users)
    customer_result = await db.execute(
        select(Customer).where(Customer.user_id.in_(user_ids))
    )
    seed_customers = customer_result.scalars().all()
    customer_ids = [c.id for c in seed_customers]

    # ── Step 1: Delete all customer-related data ─────────────────
    if customer_ids:
        # Tickets & messages
        tkt_ids = (await db.execute(select(Ticket.id).where(Ticket.customer_id.in_(customer_ids)))).scalars().all()
        if tkt_ids:
            await db.execute(sa_delete(TicketMessage).where(TicketMessage.ticket_id.in_(tkt_ids)))
            await db.execute(sa_delete(Ticket).where(Ticket.id.in_(tkt_ids)))
        # Milestones
        await db.execute(sa_delete(CustomerMilestone).where(CustomerMilestone.customer_id.in_(customer_ids)))
        # Nullify nullable customer FKs
        await db.execute(sa_update(Appointment).where(Appointment.customer_id.in_(customer_ids)).values(customer_id=None))
        await db.execute(sa_update(Lead).where(Lead.customer_id.in_(customer_ids)).values(customer_id=None))
        await db.execute(sa_update(Task).where(Task.customer_id.in_(customer_ids)).values(customer_id=None))
        # Documents
        await db.execute(sa_update(Document).where(Document.customer_id.in_(customer_ids)).values(application_id=None))
        doc_ids = (await db.execute(select(Document.id).where(Document.customer_id.in_(customer_ids)))).scalars().all()
        if doc_ids:
            await db.execute(sa_delete(Document).where(Document.id.in_(doc_ids)))
        # Invoices
        inv_ids = (await db.execute(select(Invoice.id).where(Invoice.customer_id.in_(customer_ids)))).scalars().all()
        if inv_ids:
            await db.execute(sa_update(Invoice).where(Invoice.application_id.isnot(None)).values(application_id=None))
            await db.execute(sa_delete(Invoice).where(Invoice.id.in_(inv_ids)))
        # Applications
        app_ids = (await db.execute(select(Application.id).where(Application.customer_id.in_(customer_ids)))).scalars().all()
        if app_ids:
            await db.execute(sa_delete(Application).where(Application.id.in_(app_ids)))
        # Customer
        await db.execute(sa_delete(Customer).where(Customer.id.in_(customer_ids)))

    # ── Step 2: Nullify / delete data referencing seed users ──────
    if user_ids:
        # Delete appointments (non-nullable consultant_id)
        await db.execute(sa_delete(Appointment).where(Appointment.consultant_id.in_(user_ids)))
        # Delete consultant availability & blocked dates
        await db.execute(sa_delete(ConsultantAvailability).where(ConsultantAvailability.consultant_id.in_(user_ids)))
        await db.execute(sa_delete(ConsultantBlockedDate).where(ConsultantBlockedDate.consultant_id.in_(user_ids)))
        # Delete messages / thread participants for seed users
        thread_ids = (await db.execute(select(ThreadParticipant.thread_id).where(ThreadParticipant.user_id.in_(user_ids)))).scalars().all()
        if thread_ids:
            await db.execute(sa_delete(Message).where(Message.thread_id.in_(thread_ids)))
            await db.execute(sa_delete(ThreadParticipant).where(ThreadParticipant.thread_id.in_(thread_ids)))
            await db.execute(sa_delete(MessageThread).where(MessageThread.id.in_(thread_ids)))
        # Delete lead notes authored by seed users
        await db.execute(sa_delete(LeadNote).where(LeadNote.author_id.in_(user_ids)))
        # Delete notifications for seed users
        await db.execute(sa_delete(Notification).where(Notification.user_id.in_(user_ids)))
        # Delete audit logs
        await db.execute(sa_delete(AuditLog).where(AuditLog.user_id.in_(user_ids)))
        # Nullify nullable FKs
        await db.execute(sa_update(Lead).where(Lead.assigned_consultant_id.in_(user_ids)).values(assigned_consultant_id=None))
        await db.execute(sa_update(Task).where(Task.assigned_to.in_(user_ids)).values(assigned_to=None))
        await db.execute(sa_update(Task).where(Task.created_by.in_(user_ids)).values(created_by=None))
        await db.execute(sa_update(Document).where(Document.uploaded_by.in_(user_ids)).values(uploaded_by=None))
        await db.execute(sa_update(Document).where(Document.reviewed_by.in_(user_ids)).values(reviewed_by=None))

    # ── Step 3: Delete seed employees & related ──────────────────
    all_seed_uids = [u.id for u in seed_users.values()]
    emp_result = await db.execute(select(Employee).where(Employee.user_id.in_(all_seed_uids)))
    emp_ids = [e.id for e in emp_result.scalars().all()]
    if emp_ids:
        await db.execute(sa_delete(team_members).where(team_members.c.employee_id.in_(emp_ids)))
        await db.execute(sa_delete(Team).where(Team.lead_id.in_(emp_ids)))
        await db.execute(sa_update(Department).where(Department.head_id.in_(emp_ids)).values(head_id=None))
        await db.execute(sa_update(Customer).where(Customer.account_manager_id.in_(emp_ids)).values(account_manager_id=None))
        await db.execute(sa_delete(Employee).where(Employee.id.in_(emp_ids)))

    # ── Step 4: Clean up remaining org data ──────────────────────
    await db.execute(sa_update(Employee).where(Employee.department_id.isnot(None)).values(department_id=None))
    await db.execute(sa_update(Employee).where(Employee.designation_id.isnot(None)).values(designation_id=None))
    await db.execute(sa_delete(Designation).where(Designation.title.in_(SEED_DESIGNATION_TITLES)))
    await db.execute(sa_delete(Department).where(Department.name.in_(SEED_DEPT_NAMES)))
    await db.execute(sa_delete(FreeZone).where(FreeZone.name.in_(SEED_FZ_NAMES)))
    await db.execute(sa_delete(Service).where(Service.name.in_(SEED_SVC_NAMES)))
    await db.execute(sa_delete(NotificationTemplate).where(NotificationTemplate.event_type.in_(SEED_TEMPLATE_EVENTS)))

    # ── Step 5: Delete user roles & seed users ───────────────────
    if user_ids:
        await db.execute(sa_delete(user_roles).where(user_roles.c.user_id.in_(user_ids)))
        await db.execute(sa_delete(User).where(User.id.in_(user_ids)))

    await db.commit()
    return {"success": True, "message": "Mock data cleared successfully."}


@router.get("/organizations")
async def list_organizations(db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role("super_admin"))):
    result = await db.execute(
        select(
            Organization.id,
            Organization.name,
            Organization.slug,
            Organization.status,
            Organization.created_at,
            func.count(User.id).label("user_count"),
        )
        .outerjoin(User, User.organization_id == Organization.id)
        .group_by(Organization.id)
        .order_by(Organization.created_at.desc())
    )
    orgs = []
    for row in result.all():
        orgs.append({
            "id": str(row.id),
            "name": row.name,
            "slug": row.slug,
            "status": row.status,
            "user_count": row.user_count,
            "created_at": row.created_at.isoformat() if row.created_at else None,
        })
    return {"organizations": orgs, "total": len(orgs)}


@router.get("/organizations/{org_id}")
async def get_organization_detail(org_id: str, db: AsyncSession = Depends(get_db), current_user: User = Depends(require_role("super_admin"))):
    result = await db.execute(
        select(Organization).where(Organization.id == org_id)
    )
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")
    return {
        "id": str(org.id),
        "name": org.name,
        "slug": org.slug,
        "status": org.status,
        "settings": org.settings,
        "created_at": org.created_at.isoformat() if org.created_at else None,
    }


class AdminCreateOrganization(BaseModel):
    name: str
    slug: str | None = None
    logo_url: str | None = None


@router.post("/organizations", status_code=status.HTTP_201_CREATED)
async def create_organization(
    data: AdminCreateOrganization,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    """Create a new organization (super_admin only)."""
    name = data.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Organization name is required.")

    if data.slug:
        slug = data.slug.strip().lower().replace(" ", "-")
        existing = await db.execute(select(Organization).where(Organization.slug == slug))
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=409, detail="An organization with this slug already exists.")
    else:
        base_slug = re.sub(r"[^a-z0-9-]", "", name.lower().replace(" ", "-"))[:80]
        slug = base_slug
        counter = 1
        while True:
            existing = await db.execute(select(Organization).where(Organization.slug == slug))
            if not existing.scalar_one_or_none():
                break
            slug = f"{base_slug}-{counter}"
            counter += 1

    org = Organization(
        name=name,
        slug=slug,
        logo_url=data.logo_url,
        status="active",
        settings={},
    )
    db.add(org)
    await db.flush()

    # Clone system roles as org-scoped editable copies
    system_roles = await db.execute(select(Role).where(Role.is_system))
    for sr in system_roles.scalars().all():
        clone = Role(
            name=sr.name,
            display_name=sr.display_name,
            description=sr.description,
            permissions=sr.permissions,
            is_system=False,
            organization_id=org.id,
        )
        db.add(clone)

    await db.commit()
    await db.refresh(org)

    return {
        "id": str(org.id),
        "name": org.name,
        "slug": org.slug,
        "logo_url": org.logo_url,
        "status": org.status,
        "created_at": org.created_at.isoformat() if org.created_at else None,
    }


class AdminOrganizationUpdate(BaseModel):
    name: str | None = None
    slug: str | None = None
    logo_url: str | None = None
    settings: dict | None = None
    status: str | None = None


@router.put("/organizations/{org_id}")
async def update_organization(
    org_id: str,
    data: AdminOrganizationUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    """Update organization details (super_admin only)."""
    try:
        org_uuid = UUID(org_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid organization ID.")

    result = await db.execute(select(Organization).where(Organization.id == org_uuid))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")

    if data.name is not None:
        org.name = data.name.strip()
    if data.slug is not None:
        slug = data.slug.strip().lower().replace(" ", "-")
        if slug != org.slug:
            existing = await db.execute(select(Organization).where(Organization.slug == slug, Organization.id != org_uuid))
            if existing.scalar_one_or_none():
                raise HTTPException(status_code=409, detail="An organization with this slug already exists.")
        org.slug = slug
    if data.logo_url is not None:
        org.logo_url = data.logo_url
    if data.settings is not None:
        org.settings = data.settings
    if data.status is not None:
        if data.status not in ("active", "suspended", "disabled"):
            raise HTTPException(status_code=400, detail="Status must be 'active', 'suspended', or 'disabled'.")
        org.status = data.status

    await db.commit()
    await db.refresh(org)

    return {
        "id": str(org.id),
        "name": org.name,
        "slug": org.slug,
        "logo_url": org.logo_url,
        "status": org.status,
        "settings": org.settings,
        "created_at": org.created_at.isoformat() if org.created_at else None,
    }


class AdminCustomerUpdate(BaseModel):
    full_name: str | None = None
    preferred_contact_method: str | None = None
    preferred_contact_time: str | None = None
    account_manager_id: str | None = None


@router.get("/customers")
async def list_admin_customers(
    search: str | None = None,
    status: str | None = None,
    account_manager_id: str | None = None,
    skip: int = 0,
    limit: int = 25,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    query = select(Customer).outerjoin(User, User.id == Customer.user_id)

    conditions = []
    if search:
        like = f"%{search}%"
        conditions.append(
            or_(Customer.full_name.ilike(like), User.email.ilike(like))
        )
    if account_manager_id:
        try:
            am_uuid = UUID(account_manager_id)
            conditions.append(Customer.account_manager_id == am_uuid)
        except ValueError:
            pass
    if status:
        conditions.append(User.status == status)

    if conditions:
        query = query.where(*conditions)

    count_query = select(func.count()).select_from(Customer).outerjoin(User, User.id == Customer.user_id)
    if conditions:
        count_query = count_query.where(*conditions)
    total = (await db.execute(count_query)).scalar()

    query = query.order_by(Customer.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(query)
    customers = result.scalars().all()

    out = []
    for c in customers:
        u = await db.get(User, c.user_id)
        am_name = None
        if c.account_manager_id:
            r = await db.execute(select(Employee.full_name).where(Employee.id == c.account_manager_id))
            am_name = r.scalar_one_or_none()
        uae_r = await db.execute(select(UaeCustomerProfile).where(UaeCustomerProfile.customer_id == c.id))
        uae = uae_r.scalar_one_or_none()
        org_name = None
        if u and u.organization_id:
            org_r = await db.execute(select(Organization.name).where(Organization.id == u.organization_id))
            org_name = org_r.scalar_one_or_none()
        out.append({
            "id": str(c.id),
            "full_name": c.full_name,
            "email": u.email if u else "",
            "phone": u.phone if u else None,
            "user_status": u.status if u else None,
            "nationality": uae.nationality if uae else None,
            "residency_status": uae.residency_status if uae else None,
            "account_manager_id": str(c.account_manager_id) if c.account_manager_id else None,
            "account_manager_name": am_name,
            "organization_name": org_name,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        })
    return {"customers": out, "total": total, "skip": skip, "limit": limit}


@router.get("/customers/{customer_id}")
async def get_admin_customer(
    customer_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    try:
        cid = UUID(customer_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid customer ID.")
    result = await db.execute(select(Customer).where(Customer.id == cid))
    c = result.scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found.")

    u = await db.get(User, c.user_id)
    am_name = None
    if c.account_manager_id:
        r = await db.execute(select(Employee.full_name).where(Employee.id == c.account_manager_id))
        am_name = r.scalar_one_or_none()
    uae_r = await db.execute(select(UaeCustomerProfile).where(UaeCustomerProfile.customer_id == c.id))
    uae = uae_r.scalar_one_or_none()

    org_name = None
    if u and u.organization_id:
        org_r = await db.execute(select(Organization.name).where(Organization.id == u.organization_id))
        org_name = org_r.scalar_one_or_none()

    app_count = (await db.execute(select(func.count()).select_from(Application).where(Application.customer_id == c.id))).scalar()
    ticket_count = (await db.execute(select(func.count()).select_from(Ticket).where(Ticket.customer_id == c.id))).scalar()
    doc_count = (await db.execute(select(func.count()).select_from(Document).where(Document.customer_id == c.id))).scalar()

    return {
        "id": str(c.id),
        "full_name": c.full_name,
        "email": u.email if u else "",
        "phone": u.phone if u else None,
        "user_status": u.status if u else None,
        "preferred_contact_method": c.preferred_contact_method,
        "preferred_contact_time": c.preferred_contact_time,
        "account_manager_id": str(c.account_manager_id) if c.account_manager_id else None,
        "account_manager_name": am_name,
        "organization_name": org_name,
        "organization_id": str(u.organization_id) if u and u.organization_id else None,
        "nationality": uae.nationality if uae else None,
        "country_of_residence": uae.country_of_residence if uae else None,
        "residency_status": uae.residency_status if uae else None,
        "intended_business_activity": uae.intended_business_activity if uae else None,
        "preferred_emirate": uae.preferred_emirate if uae else None,
        "setup_type": uae.setup_type if uae else None,
        "budget_range": uae.budget_range if uae else None,
        "target_timeline": uae.target_timeline if uae else None,
        "number_of_shareholders": uae.number_of_shareholders if uae else None,
        "number_of_employees_planned": uae.number_of_employees_planned if uae else None,
        "visa_required": uae.visa_required if uae else None,
        "office_requirement": uae.office_requirement if uae else None,
        "application_count": app_count,
        "ticket_count": ticket_count,
        "document_count": doc_count,
        "created_at": c.created_at.isoformat() if c.created_at else None,
    }


@router.put("/customers/{customer_id}")
async def update_admin_customer(
    customer_id: str,
    data: AdminCustomerUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("customers:manage")),
):
    try:
        cid = UUID(customer_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid customer ID.")
    result = await db.execute(select(Customer).where(Customer.id == cid))
    c = result.scalar_one_or_none()
    if not c:
        raise HTTPException(status_code=404, detail="Customer not found.")

    if data.full_name is not None:
        c.full_name = data.full_name
    if data.preferred_contact_method is not None:
        c.preferred_contact_method = data.preferred_contact_method
    if data.preferred_contact_time is not None:
        c.preferred_contact_time = data.preferred_contact_time
    if data.account_manager_id is not None:
        if data.account_manager_id == "" or data.account_manager_id == "null":
            c.account_manager_id = None
        else:
            try:
                am_uuid = UUID(data.account_manager_id)
                r = await db.execute(select(Employee).where(Employee.id == am_uuid))
                if not r.scalar_one_or_none():
                    raise HTTPException(status_code=404, detail="Account manager not found.")
                c.account_manager_id = am_uuid
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid account_manager_id.")

    await db.commit()
    return {"message": "Customer updated successfully"}


def _admin_module_out(mod: Module, enabled: bool = False) -> dict:
    manifest = registry.get(mod.key) if hasattr(registry, 'get') else None
    if not manifest and hasattr(registry, 'modules'):
        manifest = registry.modules.get(mod.key)
    return {
        "id": str(mod.id),
        "key": mod.key,
        "name": mod.name,
        "description": mod.description,
        "icon": mod.icon,
        "enabled": enabled,
        "category": getattr(manifest, 'category', 'operations') if manifest else 'operations',
        "depends_on": getattr(manifest, 'depends_on', []) if manifest else [],
    }


@router.get("/organizations/{org_id}/members")
async def list_admin_org_members(
    org_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    try:
        oid = UUID(org_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid organization ID.")
    org = await db.get(Organization, oid)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")
    result = await db.execute(
        select(User).options(selectinload(User.roles))
        .where(User.organization_id == oid)
        .order_by(User.created_at.desc())
    )
    members = result.scalars().all()
    return [
        {
            "id": str(u.id),
            "email": u.email,
            "full_name": u.full_name,
            "role": u.primary_role,
            "roles": u.role_names,
            "status": u.status,
            "email_verified": u.email_verified,
        }
        for u in members
    ]


@router.get("/organizations/{org_id}/modules")
async def list_admin_org_modules(
    org_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    try:
        oid = UUID(org_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid organization ID.")
    org = await db.get(Organization, oid)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")

    all_modules = await db.execute(select(Module).where(Module.is_active))
    all_modules = all_modules.scalars().all()

    enabled_result = await db.execute(
        select(OrganizationModule).where(OrganizationModule.organization_id == oid)
    )
    enabled_map = {om.module_id: om for om in enabled_result.scalars().all()}

    return [
        _admin_module_out(mod, enabled=enabled_map.get(mod.id) is not None and enabled_map[mod.id].enabled)
        for mod in all_modules
    ]


class AdminModuleToggle(BaseModel):
    module_id: str
    enabled: bool


@router.put("/organizations/{org_id}/modules")
async def toggle_admin_org_module(
    org_id: str,
    data: AdminModuleToggle,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    try:
        oid = UUID(org_id)
        mod_uuid = UUID(data.module_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid ID.")
    org = await db.get(Organization, oid)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")

    result = await db.execute(
        select(OrganizationModule).where(
            OrganizationModule.organization_id == oid,
            OrganizationModule.module_id == mod_uuid,
        )
    )
    om = result.scalar_one_or_none()
    if not om:
        raise HTTPException(status_code=404, detail="Module not assigned to organization.")

    if data.enabled:
        mod = await db.get(Module, mod_uuid)
        if mod:
            manifest = registry.get(mod.key) if hasattr(registry, 'get') else None
            if not manifest and hasattr(registry, 'modules'):
                manifest = registry.modules.get(mod.key)
            if manifest and getattr(manifest, 'depends_on', []):
                enabled_result = await db.execute(
                    select(Module.key).join(OrganizationModule, OrganizationModule.module_id == Module.id).where(
                        OrganizationModule.organization_id == oid,
                        OrganizationModule.enabled,
                    )
                )
                enabled_key_set = set(r[0] for r in enabled_result.all())
                for dep in manifest.depends_on:
                    if dep not in enabled_key_set:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Cannot enable '{mod.key}': required module '{dep}' is not enabled.",
                        )

    om.enabled = data.enabled
    await db.commit()
    return {"message": f"Module {'enabled' if data.enabled else 'disabled'} successfully."}


@router.get("/organizations/{org_id}/usage")
async def get_admin_org_usage(
    org_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    try:
        oid = UUID(org_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid organization ID.")
    org = await db.get(Organization, oid)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")

    member_count = (await db.execute(select(func.count()).select_from(User).where(User.organization_id == oid))).scalar()
    employee_count = (await db.execute(select(func.count()).select_from(Employee).where(Employee.organization_id == oid))).scalar()
    module_count = (await db.execute(
        select(func.count()).select_from(OrganizationModule).where(
            OrganizationModule.organization_id == oid, OrganizationModule.enabled
        )
    )).scalar()
    last_activity = None
    last_user = (await db.execute(
        select(User.created_at).where(User.organization_id == oid).order_by(User.created_at.desc()).limit(1)
    )).scalar_one_or_none()
    if last_user:
        last_activity = last_user.isoformat()

    return {
        "member_count": member_count,
        "employee_count": employee_count,
        "enabled_module_count": module_count,
        "last_activity": last_activity,
    }


@router.post("/organizations/{org_id}/suspend")
async def suspend_organization(
    org_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    try:
        oid = UUID(org_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid organization ID.")
    result = await db.execute(select(Organization).where(Organization.id == oid))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")
    if org.status == "suspended":
        raise HTTPException(status_code=400, detail="Organization is already suspended.")
    old_status = org.status
    org.status = "suspended"
    await db.commit()
    
    # Audit log
    db.add(AuditLog(
        user_id=current_user.id,
        action="suspend",
        entity_type="organization",
        entity_id=org.id,
        old_values=old_status,
        new_values="suspended",
        ip_address=request.client.host if request.client else None,
    ))
    await db.commit()
    
    return {"message": "Organization suspended", "status": org.status}


@router.post("/organizations/{org_id}/reactivate")
async def reactivate_organization(
    org_id: str,
    request: Request,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    try:
        oid = UUID(org_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid organization ID.")
    result = await db.execute(select(Organization).where(Organization.id == oid))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")
    if org.status != "suspended":
        raise HTTPException(status_code=400, detail="Organization is not currently suspended.")
    old_status = org.status
    org.status = "active"
    await db.commit()
    
    # Audit log
    db.add(AuditLog(
        user_id=current_user.id,
        action="reactivate",
        entity_type="organization",
        entity_id=org.id,
        old_values=old_status,
        new_values="active",
        ip_address=request.client.host if request.client else None,
    ))
    await db.commit()
    
    return {"message": "Organization reactivated", "status": org.status}


# ── Audit Logs ──────────────────────────────────────


class AuditLogOut(BaseModel):
    id: str
    user_id: str | None
    action: str
    entity_type: str
    entity_id: str | None
    old_values: str | None
    new_values: str | None
    ip_address: str | None
    user_agent: str | None
    created_at: str

    class Config:
        from_attributes = True


@router.get("/audit-logs", response_model=list[AuditLogOut])
async def list_audit_logs(
    entity_type: str | None = None,
    entity_id: str | None = None,
    user_id: str | None = None,
    action: str | None = None,
    limit: int = 100,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    """List audit logs with optional filters. Super-admin only."""
    from app.models.audit import AuditLog

    query = select(AuditLog).order_by(AuditLog.created_at.desc()).limit(limit).offset(offset)

    if entity_type:
        query = query.where(AuditLog.entity_type == entity_type)
    if entity_id:
        query = query.where(AuditLog.entity_id == entity_id)
    if user_id:
        query = query.where(AuditLog.user_id == user_id)
    if action:
        query = query.where(AuditLog.action == action)

    result = await db.execute(query)
    logs = result.scalars().all()

    return [
        AuditLogOut(
            id=str(log.id),
            user_id=str(log.user_id) if log.user_id else None,
            action=log.action,
            entity_type=log.entity_type,
            entity_id=str(log.entity_id) if log.entity_id else None,
            old_values=log.old_values,
            new_values=log.new_values,
            ip_address=log.ip_address,
            user_agent=log.user_agent,
            created_at=log.created_at.isoformat() if log.created_at else None,
        )
        for log in logs
    ]


@router.get("/audit-logs/{log_id}", response_model=AuditLogOut)
async def get_audit_log(
    log_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    """Get a single audit log by ID. Super-admin only."""
    from app.models.audit import AuditLog

    try:
        uid = UUID(log_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid log ID.")

    result = await db.execute(select(AuditLog).where(AuditLog.id == uid))
    log = result.scalar_one_or_none()
    if not log:
        raise HTTPException(status_code=404, detail="Audit log not found.")

    return AuditLogOut(
        id=str(log.id),
        user_id=str(log.user_id) if log.user_id else None,
        action=log.action,
        entity_type=log.entity_type,
        entity_id=str(log.entity_id) if log.entity_id else None,
        old_values=log.old_values,
        new_values=log.new_values,
        ip_address=log.ip_address,
        user_agent=log.user_agent,
        created_at=log.created_at.isoformat() if log.created_at else None,
    )

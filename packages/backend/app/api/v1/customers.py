from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID
from datetime import datetime

from app.core.database import get_db
from app.core.security import get_current_user, require_role, require_permission
from app.models.user import User
from app.models.customer import Customer
from app.models.employee import Employee
from app.models.journey import CustomerMilestone, MILESTONES, compute_progress
from app.models.lead import Lead
from app.models.application import Application
from app.modules.uae_formation.models.customer_profile import UaeCustomerProfile

router = APIRouter()


class CustomerResponse(BaseModel):
    id: str
    full_name: str
    email: str
    phone: Optional[str]
    nationality: Optional[str]
    residency_status: Optional[str]
    account_manager_id: Optional[str] = None
    account_manager_name: Optional[str] = None
    created_at: str

    class Config:
        from_attributes = True


@router.get("/")
async def list_customers(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(select(Customer).offset(skip).limit(limit))
    customers = result.scalars().all()
    out = []
    for c in customers:
        user_r = await db.execute(select(User).where(User.id == c.user_id))
        u = user_r.scalar_one_or_none()
        am_name = None
        if c.account_manager_id:
            r = await db.execute(select(Employee.full_name).where(Employee.id == c.account_manager_id))
            am_name = r.scalar_one_or_none()
        uae_r = await db.execute(select(UaeCustomerProfile).where(UaeCustomerProfile.customer_id == c.id))
        uae = uae_r.scalar_one_or_none()
        out.append({
            "id": str(c.id),
            "full_name": c.full_name,
            "email": u.email if u else "",
            "phone": u.phone if u else None,
            "nationality": uae.nationality if uae else None,
            "residency_status": uae.residency_status if uae else None,
            "account_manager_id": str(c.account_manager_id) if c.account_manager_id else None,
            "account_manager_name": am_name,
            "created_at": c.created_at.isoformat() if c.created_at else None,
        })
    return out


@router.get("/{customer_id}")
async def get_customer(
    customer_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()

    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer not found",
        )

    # Check access permission
    if current_user.role == "customer" and str(customer.user_id) != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied",
        )

    user_r = await db.execute(select(User).where(User.id == customer.user_id))
    u = user_r.scalar_one_or_none()
    am_name = None
    if customer.account_manager_id:
        r = await db.execute(select(Employee.full_name).where(Employee.id == customer.account_manager_id))
        am_name = r.scalar_one_or_none()
    uae_r = await db.execute(select(UaeCustomerProfile).where(UaeCustomerProfile.customer_id == customer.id))
    uae = uae_r.scalar_one_or_none()

    return {
        "id": str(customer.id),
        "full_name": customer.full_name,
        "email": u.email if u else "",
        "phone": u.phone if u else None,
        "nationality": uae.nationality if uae else None,
        "residency_status": uae.residency_status if uae else None,
        "account_manager_id": str(customer.account_manager_id) if customer.account_manager_id else None,
        "account_manager_name": am_name,
        "created_at": customer.created_at.isoformat() if customer.created_at else None,
    }


class AssignAccountManagerRequest(BaseModel):
    account_manager_id: Optional[UUID] = None


@router.put("/{customer_id}/account-manager")
async def assign_account_manager(
    customer_id: UUID,
    data: AssignAccountManagerRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("customers:manage")),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(404, detail="Customer not found")

    if data.account_manager_id:
        r = await db.execute(select(Employee).where(Employee.id == data.account_manager_id))
        if not r.scalar_one_or_none():
            raise HTTPException(404, detail="Account manager employee not found")

    customer.account_manager_id = data.account_manager_id
    await db.commit()
    return {"message": "Account manager assigned successfully"}


# ── Customer Progression / Journey ────────────────


@router.get("/{customer_id}/progression")
async def get_customer_progression(
    customer_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(404, detail="Customer not found")
    if current_user.primary_role == "customer" and str(customer.user_id) != str(current_user.id):
        raise HTTPException(403, detail="Access denied")

    # Get milestone records from DB
    ms_result = await db.execute(
        select(CustomerMilestone).where(CustomerMilestone.customer_id == customer_id)
    )
    db_milestones = ms_result.scalars().all()

    # If no milestones exist, auto-create them from the standard list
    if not db_milestones:
        existing_keys = set()
    else:
        existing_keys = {m.milestone_key for m in db_milestones}

    # Seed missing milestones
    new_milestones = []
    for m_def in MILESTONES:
        if m_def["key"] not in existing_keys:
            new_milestones.append(CustomerMilestone(
                customer_id=customer_id,
                milestone_key=m_def["key"],
                is_completed=False,
            ))
    if new_milestones:
        db.add_all(new_milestones)
        await db.flush()
        db_milestones = (await db.execute(
            select(CustomerMilestone).where(CustomerMilestone.customer_id == customer_id)
        )).scalars().all()

    # Auto-complete milestones based on actual data
    lead = await db.execute(select(Lead).where(Lead.customer_id == customer_id))
    lead = lead.scalar_one_or_none()
    app = await db.execute(select(Application).where(Application.customer_id == customer_id))
    app = app.scalar_one_or_none()

    auto_complete = {}
    if lead:
        auto_complete["inquiry"] = True
        if lead.stage not in ("new_lead",):
            auto_complete["consultation"] = True
        if lead.stage in ("qualified", "proposal_sent", "negotiation", "won"):
            auto_complete["documents"] = True
        if lead.stage in ("proposal_sent", "negotiation", "won"):
            auto_complete["application"] = True
        if lead.stage in ("won",):
            auto_complete["payment"] = True
            auto_complete["processing"] = True
    if app:
        auto_complete["inquiry"] = True
        auto_complete["consultation"] = True
        auto_complete["documents"] = True
        auto_complete["application"] = True
        if app.current_stage in ("processing", "approved", "completed"):
            auto_complete["payment"] = True
            auto_complete["processing"] = True
        if app.current_stage in ("approved", "completed"):
            auto_complete["license"] = True
        if app.current_stage == "completed":
            auto_complete["visa"] = True

    updated = []
    for m in db_milestones:
        if auto_complete.get(m.milestone_key) and not m.is_completed:
            m.is_completed = True
            m.completed_at = datetime.utcnow()
        updated.append(m)

    progress = compute_progress(updated)

    milestones_out = []
    for m_def in MILESTONES:
        db_m = next((m for m in updated if m.milestone_key == m_def["key"]), None)
        milestones_out.append({
            "key": m_def["key"],
            "label": m_def["label"],
            "order": m_def["order"],
            "weight": m_def["weight"],
            "is_completed": db_m.is_completed if db_m else False,
            "completed_at": db_m.completed_at.isoformat() if db_m and db_m.completed_at else None,
        })

    await db.commit()

    return {
        "overall_percentage": progress["overall_percentage"],
        "current_milestone_key": progress["current_milestone_key"],
        "current_milestone_label": progress["current_milestone_label"],
        "milestones": milestones_out,
    }


class MilestoneUpdate(BaseModel):
    milestone_key: str
    is_completed: bool
    notes: Optional[str] = None


@router.put("/{customer_id}/progression")
async def update_milestone(
    customer_id: UUID,
    data: MilestoneUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("customers:manage")),
):
    result = await db.execute(select(Customer).where(Customer.id == customer_id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(404, detail="Customer not found")

    valid_keys = {m["key"] for m in MILESTONES}
    if data.milestone_key not in valid_keys:
        raise HTTPException(400, detail=f"Invalid milestone. Must be one of: {', '.join(sorted(valid_keys))}")

    ms_result = await db.execute(
        select(CustomerMilestone).where(
            CustomerMilestone.customer_id == customer_id,
            CustomerMilestone.milestone_key == data.milestone_key,
        )
    )
    milestone = ms_result.scalar_one_or_none()
    if not milestone:
        milestone = CustomerMilestone(
            customer_id=customer_id,
            milestone_key=data.milestone_key,
        )
        db.add(milestone)

    milestone.is_completed = data.is_completed
    if data.is_completed and not milestone.completed_at:
        milestone.completed_at = datetime.utcnow()
    elif not data.is_completed:
        milestone.completed_at = None
    if data.notes is not None:
        milestone.notes = data.notes

    await db.commit()
    return {"message": f"Milestone '{data.milestone_key}' updated"}

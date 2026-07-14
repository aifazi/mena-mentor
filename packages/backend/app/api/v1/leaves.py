from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID
from datetime import date, datetime

from app.core.database import get_db
from app.core.security import require_permission, get_current_user
from app.models.user import User
from app.models.employee import Employee
from app.models.leave import LeaveType, LeaveRequest

router = APIRouter()


class LeaveTypeOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    days_per_year: int
    carry_forward_days: int
    requires_approval: bool
    max_consecutive_days: Optional[int] = None
    gender_restriction: Optional[str] = None
    is_active: bool


class LeaveTypeCreate(BaseModel):
    name: str
    description: Optional[str] = None
    days_per_year: int = 30
    carry_forward_days: int = 0
    requires_approval: bool = True
    max_consecutive_days: Optional[int] = None
    gender_restriction: Optional[str] = None


class LeaveRequestOut(BaseModel):
    id: str
    employee_id: str
    employee_name: Optional[str] = None
    leave_type_id: str
    leave_type_name: Optional[str] = None
    start_date: date
    end_date: date
    days: int
    reason: Optional[str] = None
    status: str
    approver_id: Optional[str] = None
    approver_name: Optional[str] = None
    approver_comment: Optional[str] = None
    applied_at: Optional[datetime] = None
    approved_at: Optional[datetime] = None
    rejected_at: Optional[datetime] = None


class LeaveRequestCreate(BaseModel):
    leave_type_id: UUID
    start_date: date
    end_date: date
    reason: Optional[str] = None


class LeaveBalanceOut(BaseModel):
    leave_type_id: str
    leave_type_name: str
    total_days: int
    used_days: int
    pending_days: int
    remaining_days: int


def _leave_type_out(lt: LeaveType) -> LeaveTypeOut:
    return LeaveTypeOut(
        id=str(lt.id),
        name=lt.name,
        description=lt.description,
        days_per_year=lt.days_per_year,
        carry_forward_days=lt.carry_forward_days,
        requires_approval=lt.requires_approval,
        max_consecutive_days=lt.max_consecutive_days,
        gender_restriction=lt.gender_restriction,
        is_active=lt.is_active,
    )


async def _compute_balance(db: AsyncSession, org_id: UUID, employee_id: UUID, lt: LeaveType) -> LeaveBalanceOut:
    year_start = date(datetime.utcnow().year, 1, 1)
    year_end = date(datetime.utcnow().year, 12, 31)

    used = await db.execute(
        select(func.coalesce(func.sum(LeaveRequest.days), 0)).where(
            LeaveRequest.employee_id == employee_id,
            LeaveRequest.leave_type_id == lt.id,
            LeaveRequest.status == "approved",
            LeaveRequest.start_date >= year_start,
            LeaveRequest.end_date <= year_end,
        )
    )
    used_days = used.scalar() or 0

    pending = await db.execute(
        select(func.coalesce(func.sum(LeaveRequest.days), 0)).where(
            LeaveRequest.employee_id == employee_id,
            LeaveRequest.leave_type_id == lt.id,
            LeaveRequest.status == "pending",
        )
    )
    pending_days = pending.scalar() or 0

    return LeaveBalanceOut(
        leave_type_id=str(lt.id),
        leave_type_name=lt.name,
        total_days=lt.days_per_year,
        used_days=used_days,
        pending_days=pending_days,
        remaining_days=max(0, lt.days_per_year - used_days - pending_days),
    )


# ─── Leave Types ─────────────────────────────────


@router.get("/types")
async def list_leave_types(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not current_user.organization_id:
        return []
    result = await db.execute(
        select(LeaveType).where(
            LeaveType.organization_id == current_user.organization_id,
            LeaveType.is_active == True,
        ).order_by(LeaveType.name)
    )
    return [_leave_type_out(lt) for lt in result.scalars().all()]


@router.post("/types", status_code=201)
async def create_leave_type(
    data: LeaveTypeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("leave:configure")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    lt = LeaveType(
        organization_id=current_user.organization_id,
        name=data.name,
        description=data.description,
        days_per_year=data.days_per_year,
        carry_forward_days=data.carry_forward_days,
        requires_approval=data.requires_approval,
        max_consecutive_days=data.max_consecutive_days,
        gender_restriction=data.gender_restriction,
    )
    db.add(lt)
    await db.commit()
    await db.refresh(lt)
    return _leave_type_out(lt)


@router.put("/types/{type_id}")
async def update_leave_type(
    type_id: UUID,
    data: LeaveTypeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("leave:configure")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(LeaveType).where(
            LeaveType.id == type_id,
            LeaveType.organization_id == current_user.organization_id
        )
    )
    lt = result.scalar_one_or_none()
    if not lt:
        raise HTTPException(404, detail="Leave type not found")
    lt.name = data.name
    lt.description = data.description
    lt.days_per_year = data.days_per_year
    lt.carry_forward_days = data.carry_forward_days
    lt.requires_approval = data.requires_approval
    lt.max_consecutive_days = data.max_consecutive_days
    lt.gender_restriction = data.gender_restriction
    await db.commit()
    return _leave_type_out(lt)


# ─── Leave Requests ───────────────────────────────


@router.get("/requests")
async def list_leave_requests(
    status: Optional[str] = None,
    employee_id: Optional[UUID] = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("leave:view")),
):
    if not current_user.organization_id:
        return {"total": 0, "requests": []}
    query = (
        select(LeaveRequest)
        .options(selectinload(LeaveRequest.employee), selectinload(LeaveRequest.approver), selectinload(LeaveRequest.leave_type))
        .where(LeaveRequest.organization_id == current_user.organization_id)
        .order_by(LeaveRequest.applied_at.desc())
    )
    if status:
        query = query.where(LeaveRequest.status == status)
    if employee_id:
        query = query.where(LeaveRequest.employee_id == employee_id)

    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar() or 0
    result = await db.execute(query.offset(skip).limit(limit))
    reqs = result.scalars().all()

    out = []
    for r in reqs:
        out.append(LeaveRequestOut(
            id=str(r.id),
            employee_id=str(r.employee_id),
            employee_name=r.employee.full_name if r.employee else None,
            leave_type_id=str(r.leave_type_id),
            leave_type_name=r.leave_type.name if r.leave_type else None,
            start_date=r.start_date,
            end_date=r.end_date,
            days=r.days,
            reason=r.reason,
            status=r.status,
            approver_id=str(r.approver_id) if r.approver_id else None,
            approver_name=r.approver.full_name if r.approver else None,
            approver_comment=r.approver_comment,
            applied_at=r.applied_at,
            approved_at=r.approved_at,
            rejected_at=r.rejected_at,
        ))
    return {"total": total, "requests": out}


@router.post("/requests", status_code=201)
async def create_leave_request(
    data: LeaveRequestCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("leave:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")

    emp_result = await db.execute(
        select(Employee).where(
            Employee.user_id == current_user.id,
            Employee.organization_id == current_user.organization_id,
        )
    )
    employee = emp_result.scalar_one_or_none()
    if not employee:
        raise HTTPException(400, detail="You must be linked to an employee record to submit leave")

    lt_result = await db.execute(
        select(LeaveType).where(
            LeaveType.id == data.leave_type_id,
            LeaveType.organization_id == current_user.organization_id,
        )
    )
    lt = lt_result.scalar_one_or_none()
    if not lt:
        raise HTTPException(404, detail="Leave type not found")

    delta = (data.end_date - data.start_date).days + 1
    if delta < 1:
        raise HTTPException(400, detail="End date must be after start date")
    if lt.max_consecutive_days and delta > lt.max_consecutive_days:
        raise HTTPException(400, detail=f"Maximum {lt.max_consecutive_days} consecutive days allowed for {lt.name}")

    # Check balance
    balance = await _compute_balance(db, current_user.organization_id, employee.id, lt)
    if delta > balance.remaining_days:
        raise HTTPException(400, detail=f"Insufficient leave balance. {balance.remaining_days} days remaining.")

    lr = LeaveRequest(
        organization_id=current_user.organization_id,
        employee_id=employee.id,
        leave_type_id=data.leave_type_id,
        start_date=data.start_date,
        end_date=data.end_date,
        days=delta,
        reason=data.reason,
        status="pending",
    )
    db.add(lr)
    await db.commit()
    await db.refresh(lr)
    return {"id": str(lr.id), "status": lr.status, "days": lr.days}


@router.put("/requests/{req_id}/approve")
async def approve_leave_request(
    req_id: UUID,
    comment: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("leave:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(LeaveRequest).where(
            LeaveRequest.id == req_id,
            LeaveRequest.organization_id == current_user.organization_id,
        )
    )
    lr = result.scalar_one_or_none()
    if not lr:
        raise HTTPException(404, detail="Leave request not found")
    if lr.status != "pending":
        raise HTTPException(400, detail=f"Leave request is already {lr.status}")

    emp_result = await db.execute(
        select(Employee).where(
            Employee.user_id == current_user.id,
            Employee.organization_id == current_user.organization_id,
        )
    )
    approver = emp_result.scalar_one_or_none()
    if approver:
        lr.approver_id = approver.id

    lr.status = "approved"
    lr.approver_comment = comment
    lr.approved_at = datetime.utcnow()
    await db.commit()
    return {"message": "Leave request approved", "id": str(lr.id)}


@router.put("/requests/{req_id}/reject")
async def reject_leave_request(
    req_id: UUID,
    comment: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("leave:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(LeaveRequest).where(
            LeaveRequest.id == req_id,
            LeaveRequest.organization_id == current_user.organization_id,
        )
    )
    lr = result.scalar_one_or_none()
    if not lr:
        raise HTTPException(404, detail="Leave request not found")
    if lr.status != "pending":
        raise HTTPException(400, detail=f"Leave request is already {lr.status}")

    emp_result = await db.execute(
        select(Employee).where(
            Employee.user_id == current_user.id,
            Employee.organization_id == current_user.organization_id,
        )
    )
    approver = emp_result.scalar_one_or_none()
    if approver:
        lr.approver_id = approver.id

    lr.status = "rejected"
    lr.approver_comment = comment
    lr.rejected_at = datetime.utcnow()
    await db.commit()
    return {"message": "Leave request rejected", "id": str(lr.id)}


@router.put("/requests/{req_id}/cancel")
async def cancel_leave_request(
    req_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("leave:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")

    emp_result = await db.execute(
        select(Employee).where(Employee.user_id == current_user.id)
    )
    employee = emp_result.scalar_one_or_none()

    result = await db.execute(
        select(LeaveRequest).where(
            LeaveRequest.id == req_id,
            LeaveRequest.organization_id == current_user.organization_id,
        )
    )
    lr = result.scalar_one_or_none()
    if not lr:
        raise HTTPException(404, detail="Leave request not found")
    if employee and lr.employee_id != employee.id:
        raise HTTPException(403, detail="You can only cancel your own leave requests")
    if lr.status not in ("pending", "approved"):
        raise HTTPException(400, detail="Leave request cannot be cancelled")

    lr.status = "cancelled"
    lr.cancelled_at = datetime.utcnow()
    await db.commit()
    return {"message": "Leave request cancelled", "id": str(lr.id)}


# ─── Leave Balance ────────────────────────────────


@router.get("/balance")
async def get_leave_balance(
    employee_id: Optional[UUID] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("leave:view")),
):
    if not current_user.organization_id:
        return []

    if employee_id:
        emp_id = employee_id
    else:
        emp_result = await db.execute(
            select(Employee.id).where(
                Employee.user_id == current_user.id,
                Employee.organization_id == current_user.organization_id,
            )
        )
        emp_row = emp_result.scalar_one_or_none()
        if not emp_row:
            return []
        emp_id = emp_row

    lt_result = await db.execute(
        select(LeaveType).where(
            LeaveType.organization_id == current_user.organization_id,
            LeaveType.is_active == True,
        )
    )
    leave_types = lt_result.scalars().all()

    balances = []
    for lt in leave_types:
        bal = await _compute_balance(db, current_user.organization_id, emp_id, lt)
        balances.append(bal)
    return balances

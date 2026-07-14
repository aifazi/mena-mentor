from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID
from datetime import datetime

from app.core.database import get_db
from app.core.security import require_permission, get_current_user
from app.models.user import User
from app.models.employee import Employee
from app.models.request import RequestType, CompanyRequest

router = APIRouter()


class RequestTypeOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    icon: Optional[str] = None
    approval_chain: list
    requires_attachment: bool
    is_active: bool


class RequestTypeCreate(BaseModel):
    name: str
    description: Optional[str] = None
    icon: Optional[str] = None
    approval_chain: List[str] = []
    requires_attachment: bool = False


class CompanyRequestOut(BaseModel):
    id: str
    request_type_id: str
    request_type_name: Optional[str] = None
    employee_id: str
    employee_name: Optional[str] = None
    title: str
    description: Optional[str] = None
    data: dict
    status: str
    current_step: int
    approver_id: Optional[str] = None
    approver_name: Optional[str] = None
    approver_comment: Optional[str] = None
    submitted_at: Optional[datetime] = None
    resolved_at: Optional[datetime] = None
    created_at: Optional[datetime] = None


class CompanyRequestCreate(BaseModel):
    request_type_id: UUID
    title: str
    description: Optional[str] = None
    data: dict = {}


def _rt_out(rt: RequestType) -> RequestTypeOut:
    return RequestTypeOut(
        id=str(rt.id), name=rt.name, description=rt.description,
        icon=rt.icon, approval_chain=rt.approval_chain or [],
        requires_attachment=rt.requires_attachment, is_active=rt.is_active,
    )


# ── Request Types ─────────────────────────────────


@router.get("/types")
async def list_request_types(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not current_user.organization_id:
        return []
    result = await db.execute(
        select(RequestType).where(
            RequestType.organization_id == current_user.organization_id,
            RequestType.is_active == True,
        ).order_by(RequestType.name)
    )
    return [_rt_out(rt) for rt in result.scalars().all()]


@router.post("/types", status_code=201)
async def create_request_type(
    data: RequestTypeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("requests:configure")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    rt = RequestType(
        organization_id=current_user.organization_id, **data.model_dump()
    )
    db.add(rt)
    await db.commit()
    await db.refresh(rt)
    return _rt_out(rt)


@router.put("/types/{type_id}")
async def update_request_type(
    type_id: UUID, data: RequestTypeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("requests:configure")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(RequestType).where(RequestType.id == type_id, RequestType.organization_id == current_user.organization_id)
    )
    rt = result.scalar_one_or_none()
    if not rt:
        raise HTTPException(404, detail="Request type not found")
    for k, v in data.model_dump().items():
        setattr(rt, k, v)
    await db.commit()
    return _rt_out(rt)


# ── Company Requests ──────────────────────────────


@router.get("/list")
async def list_requests(
    status: Optional[str] = None,
    request_type_id: Optional[UUID] = None,
    skip: int = 0, limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("requests:view")),
):
    if not current_user.organization_id:
        return {"total": 0, "requests": []}
    query = (
        select(CompanyRequest)
        .options(selectinload(CompanyRequest.employee), selectinload(CompanyRequest.approver), selectinload(CompanyRequest.request_type))
        .where(CompanyRequest.organization_id == current_user.organization_id)
        .order_by(CompanyRequest.created_at.desc())
    )
    if status:
        query = query.where(CompanyRequest.status == status)
    if request_type_id:
        query = query.where(CompanyRequest.request_type_id == request_type_id)
    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar() or 0
    result = await db.execute(query.offset(skip).limit(limit))
    out = []
    for r in result.scalars().all():
        out.append(CompanyRequestOut(
            id=str(r.id), request_type_id=str(r.request_type_id),
            request_type_name=r.request_type.name if r.request_type else None,
            employee_id=str(r.employee_id),
            employee_name=r.employee.full_name if r.employee else None,
            title=r.title, description=r.description, data=r.data or {},
            status=r.status, current_step=r.current_step,
            approver_id=str(r.approver_id) if r.approver_id else None,
            approver_name=r.approver.full_name if r.approver else None,
            approver_comment=r.approver_comment,
            submitted_at=r.submitted_at, resolved_at=r.resolved_at, created_at=r.created_at,
        ))
    return {"total": total, "requests": out}


@router.post("/list", status_code=201)
async def create_request(
    data: CompanyRequestCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("requests:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    emp_result = await db.execute(
        select(Employee).where(Employee.user_id == current_user.id, Employee.organization_id == current_user.organization_id)
    )
    employee = emp_result.scalar_one_or_none()
    if not employee:
        raise HTTPException(400, detail="You must be linked to an employee record")
    rt_result = await db.execute(
        select(RequestType).where(RequestType.id == data.request_type_id, RequestType.organization_id == current_user.organization_id)
    )
    rt = rt_result.scalar_one_or_none()
    if not rt:
        raise HTTPException(404, detail="Request type not found")

    req = CompanyRequest(
        organization_id=current_user.organization_id,
        request_type_id=data.request_type_id,
        employee_id=employee.id,
        title=data.title, description=data.description, data=data.data,
        status="submitted", submitted_at=datetime.utcnow(),
    )
    db.add(req)
    await db.commit()
    await db.refresh(req)
    return {"id": str(req.id), "status": req.status}


@router.put("/list/{req_id}/approve")
async def approve_request(
    req_id: UUID, comment: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("requests:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(CompanyRequest).options(selectinload(CompanyRequest.request_type))
        .where(CompanyRequest.id == req_id, CompanyRequest.organization_id == current_user.organization_id)
    )
    req = result.scalar_one_or_none()
    if not req:
        raise HTTPException(404, detail="Request not found")
    if req.status != "submitted":
        raise HTTPException(400, detail=f"Request is already {req.status}")

    chain = req.request_type.approval_chain or []
    if chain and req.current_step < len(chain) - 1:
        req.current_step += 1
        req.status = "submitted"
    else:
        req.status = "approved"
        req.resolved_at = datetime.utcnow()

    emp_result = await db.execute(
        select(Employee).where(Employee.user_id == current_user.id, Employee.organization_id == current_user.organization_id)
    )
    approver = emp_result.scalar_one_or_none()
    if approver:
        req.approver_id = approver.id
    req.approver_comment = comment
    await db.commit()
    return {"id": str(req.id), "status": req.status}


@router.put("/list/{req_id}/reject")
async def reject_request(
    req_id: UUID, comment: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("requests:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(CompanyRequest).where(CompanyRequest.id == req_id, CompanyRequest.organization_id == current_user.organization_id)
    )
    req = result.scalar_one_or_none()
    if not req:
        raise HTTPException(404, detail="Request not found")
    if req.status != "submitted":
        raise HTTPException(400, detail=f"Request is already {req.status}")
    req.status = "rejected"
    req.resolved_at = datetime.utcnow()
    emp_result = await db.execute(
        select(Employee).where(Employee.user_id == current_user.id, Employee.organization_id == current_user.organization_id)
    )
    approver = emp_result.scalar_one_or_none()
    if approver:
        req.approver_id = approver.id
    req.approver_comment = comment
    await db.commit()
    return {"id": str(req.id), "status": req.status}

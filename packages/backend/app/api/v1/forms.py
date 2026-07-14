from fastapi import APIRouter, Depends, HTTPException, status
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
from app.models.form import FormDefinition, FormSubmission

router = APIRouter()


class FormDefOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    module_id: Optional[str] = None
    schema: dict
    published: bool
    version: int
    submission_count: int = 0
    created_at: Optional[datetime] = None


class FormDefCreate(BaseModel):
    name: str
    description: Optional[str] = None
    module_id: Optional[UUID] = None
    schema: dict = {}


class FormSubmissionOut(BaseModel):
    id: str
    form_definition_id: str
    form_name: Optional[str] = None
    employee_id: Optional[str] = None
    employee_name: Optional[str] = None
    data: dict
    status: str
    submitted_at: Optional[datetime] = None


class FormSubmissionCreate(BaseModel):
    data: dict = {}


def _fd_out(fd: FormDefinition, submission_count: int = 0) -> FormDefOut:
    return FormDefOut(
        id=str(fd.id), name=fd.name, description=fd.description,
        module_id=str(fd.module_id) if fd.module_id else None,
        schema=fd.schema or {}, published=fd.published, version=fd.version,
        submission_count=submission_count, created_at=fd.created_at,
    )


# ── Form Definitions ──────────────────────────────


@router.get("/definitions")
async def list_form_definitions(
    module_id: Optional[UUID] = None,
    published_only: bool = False,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("forms:view")),
):
    if not current_user.organization_id:
        return []
    query = select(FormDefinition).where(
        FormDefinition.organization_id == current_user.organization_id
    )
    if module_id:
        query = query.where(FormDefinition.module_id == module_id)
    if published_only:
        query = query.where(FormDefinition.published == True)
    query = query.order_by(FormDefinition.name)
    result = await db.execute(query)
    out = []
    for fd in result.scalars().all():
        cnt = await db.execute(
            select(func.count(FormSubmission.id)).where(FormSubmission.form_definition_id == fd.id)
        )
        out.append(_fd_out(fd, submission_count=cnt.scalar() or 0))
    return out


@router.post("/definitions", status_code=201)
async def create_form_definition(
    data: FormDefCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("forms:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    fd = FormDefinition(
        organization_id=current_user.organization_id,
        name=data.name, description=data.description,
        module_id=data.module_id, schema=data.schema,
    )
    db.add(fd)
    await db.commit()
    await db.refresh(fd)
    return _fd_out(fd)


@router.put("/definitions/{def_id}")
async def update_form_definition(
    def_id: UUID, data: FormDefCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("forms:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(FormDefinition).where(
            FormDefinition.id == def_id,
            FormDefinition.organization_id == current_user.organization_id
        )
    )
    fd = result.scalar_one_or_none()
    if not fd:
        raise HTTPException(404, detail="Form definition not found")
    fd.name = data.name
    fd.description = data.description
    fd.module_id = data.module_id
    fd.schema = data.schema
    fd.version += 1
    await db.commit()
    return _fd_out(fd)


@router.put("/definitions/{def_id}/publish")
async def publish_form_definition(
    def_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("forms:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(FormDefinition).where(
            FormDefinition.id == def_id,
            FormDefinition.organization_id == current_user.organization_id
        )
    )
    fd = result.scalar_one_or_none()
    if not fd:
        raise HTTPException(404, detail="Form definition not found")
    fd.published = not fd.published
    await db.commit()
    return {"id": str(fd.id), "published": fd.published}


# ── Form Submissions ──────────────────────────────


@router.get("/submissions")
async def list_form_submissions(
    form_definition_id: Optional[UUID] = None,
    skip: int = 0, limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("forms:view")),
):
    if not current_user.organization_id:
        return {"total": 0, "submissions": []}
    query = (
        select(FormSubmission)
        .options(selectinload(FormSubmission.form_definition), selectinload(FormSubmission.employee))
        .where(FormSubmission.organization_id == current_user.organization_id)
        .order_by(FormSubmission.submitted_at.desc())
    )
    if form_definition_id:
        query = query.where(FormSubmission.form_definition_id == form_definition_id)
    total = (await db.execute(select(func.count()).select_from(query.subquery()))).scalar() or 0
    result = await db.execute(query.offset(skip).limit(limit))
    out = []
    for s in result.scalars().all():
        out.append(FormSubmissionOut(
            id=str(s.id), form_definition_id=str(s.form_definition_id),
            form_name=s.form_definition.name if s.form_definition else None,
            employee_id=str(s.employee_id) if s.employee_id else None,
            employee_name=s.employee.full_name if s.employee else None,
            data=s.data or {}, status=s.status, submitted_at=s.submitted_at,
        ))
    return {"total": total, "submissions": out}


@router.post("/submissions", status_code=201)
async def submit_form(
    form_definition_id: UUID,
    data: FormSubmissionCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("forms:view")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    fd_result = await db.execute(
        select(FormDefinition).where(
            FormDefinition.id == form_definition_id,
            FormDefinition.organization_id == current_user.organization_id,
            FormDefinition.published == True,
        )
    )
    fd = fd_result.scalar_one_or_none()
    if not fd:
        raise HTTPException(404, detail="Form not found or not published")

    emp_result = await db.execute(
        select(Employee.id).where(
            Employee.user_id == current_user.id,
            Employee.organization_id == current_user.organization_id
        )
    )
    emp_id = emp_result.scalar_one_or_none()

    sub = FormSubmission(
        form_definition_id=form_definition_id,
        organization_id=current_user.organization_id,
        employee_id=emp_id,
        data=data.data,
    )
    db.add(sub)
    await db.commit()
    await db.refresh(sub)
    return {"id": str(sub.id), "status": sub.status}

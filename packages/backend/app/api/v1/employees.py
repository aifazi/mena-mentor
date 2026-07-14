from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID
from datetime import date, datetime
import secrets

from app.core.database import get_db
from app.core.security import require_role, require_permission, get_current_user
from app.models.user import User
from app.models.employee import Department, Designation, Employee
from app.models.organization import Organization

router = APIRouter()

# ─── Schemas ───────────────────────────────────────

class DepartmentOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    head_id: Optional[str] = None
    head_name: Optional[str] = None
    employee_count: int = 0
    created_at: datetime

    class Config:
        from_attributes = True

class DepartmentCreate(BaseModel):
    name: str
    description: Optional[str] = None
    head_id: Optional[UUID] = None

class DesignationOut(BaseModel):
    id: str
    title: str
    department_id: str
    department_name: Optional[str] = None
    grade: int
    description: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class DesignationCreate(BaseModel):
    title: str
    department_id: UUID
    grade: int = 0
    description: Optional[str] = None

class EmployeeOut(BaseModel):
    id: str
    employee_code: str
    user_id: Optional[str] = None
    full_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    department_id: Optional[str] = None
    department_name: Optional[str] = None
    designation_id: Optional[str] = None
    designation_title: Optional[str] = None
    reporting_to_id: Optional[str] = None
    reporting_to_name: Optional[str] = None
    employment_type: str
    joining_date: Optional[date] = None
    exit_date: Optional[date] = None
    status: str
    salary: Optional[float] = None
    currency: str
    bank_name: Optional[str] = None
    bank_account: Optional[str] = None
    bank_routing: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    emergency_contact_relation: Optional[str] = None
    nationality: Optional[str] = None
    passport_number: Optional[str] = None
    passport_expiry: Optional[date] = None
    visa_status: Optional[str] = None
    visa_expiry: Optional[date] = None
    visa_type: Optional[str] = None
    contract_document: Optional[str] = None
    passport_copy: Optional[str] = None
    visa_copy: Optional[str] = None
    other_documents: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class EmployeeCreate(BaseModel):
    user_id: Optional[UUID] = None
    full_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    department_id: Optional[UUID] = None
    designation_id: Optional[UUID] = None
    reporting_to_id: Optional[UUID] = None
    employment_type: str = "full_time"
    joining_date: Optional[date] = None
    status: str = "active"
    salary: Optional[float] = None
    currency: str = "AED"
    bank_name: Optional[str] = None
    bank_account: Optional[str] = None
    bank_routing: Optional[str] = None
    emergency_contact_name: Optional[str] = None
    emergency_contact_phone: Optional[str] = None
    emergency_contact_relation: Optional[str] = None
    nationality: Optional[str] = None
    passport_number: Optional[str] = None
    passport_expiry: Optional[date] = None
    visa_status: Optional[str] = None
    visa_expiry: Optional[date] = None
    visa_type: Optional[str] = None


async def _gen_employee_code(db: AsyncSession, org_id: UUID) -> str:
    r = await db.execute(
        select(func.max(Employee.employee_code)).where(Employee.organization_id == org_id)
    )
    max_code = r.scalar()
    if max_code:
        next_num = int(max_code[4:]) + 1
    else:
        next_num = 1
    return f"EMP-{next_num:05d}"


def _emp_out(e: Employee, dept_name: str = None, desig_title: str = None, report_name: str = None) -> dict:
    return {
        "id": str(e.id),
        "employee_code": e.employee_code,
        "user_id": str(e.user_id) if e.user_id else None,
        "full_name": e.full_name,
        "email": e.email,
        "phone": e.phone,
        "department_id": str(e.department_id) if e.department_id else None,
        "department_name": dept_name,
        "designation_id": str(e.designation_id) if e.designation_id else None,
        "designation_title": desig_title,
        "reporting_to_id": str(e.reporting_to_id) if e.reporting_to_id else None,
        "reporting_to_name": report_name,
        "employment_type": e.employment_type,
        "joining_date": e.joining_date.isoformat() if e.joining_date else None,
        "exit_date": e.exit_date.isoformat() if e.exit_date else None,
        "status": e.status,
        "salary": e.salary,
        "currency": e.currency,
        "bank_name": e.bank_name,
        "bank_account": e.bank_account,
        "bank_routing": e.bank_routing,
        "emergency_contact_name": e.emergency_contact_name,
        "emergency_contact_phone": e.emergency_contact_phone,
        "emergency_contact_relation": e.emergency_contact_relation,
        "nationality": e.nationality,
        "passport_number": e.passport_number,
        "passport_expiry": e.passport_expiry.isoformat() if e.passport_expiry else None,
        "visa_status": e.visa_status,
        "visa_expiry": e.visa_expiry.isoformat() if e.visa_expiry else None,
        "visa_type": e.visa_type,
        "contract_document": e.contract_document,
        "passport_copy": e.passport_copy,
        "visa_copy": e.visa_copy,
        "other_documents": e.other_documents,
        "created_at": e.created_at,
        "updated_at": e.updated_at,
    }


async def _enrich_emp(db: AsyncSession, emp: Employee) -> dict:
    dept_name = None
    desig_title = None
    report_name = None
    if emp.department_id:
        r = await db.execute(select(Department.name).where(Department.id == emp.department_id))
        dept_name = r.scalar_one_or_none()
    if emp.designation_id:
        r = await db.execute(select(Designation.title).where(Designation.id == emp.designation_id))
        desig_title = r.scalar_one_or_none()
    if emp.reporting_to_id:
        r = await db.execute(select(Employee.full_name).where(Employee.id == emp.reporting_to_id))
        report_name = r.scalar_one_or_none()
    return _emp_out(emp, dept_name, desig_title, report_name)


# ─── Departments ────────────────────────────────────

@router.get("/departments")
async def list_departments(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:view")),
):
    if not current_user.organization_id:
        return []
    result = await db.execute(
        select(Department).where(Department.organization_id == current_user.organization_id).order_by(Department.name)
    )
    depts = result.scalars().all()
    out = []
    for d in depts:
        cr = await db.execute(select(func.count(Employee.id)).where(Employee.department_id == d.id))
        head_name = None
        if d.head_id:
            hr = await db.execute(select(Employee.full_name).where(Employee.id == d.head_id))
            head_name = hr.scalar_one_or_none()
        out.append({
            "id": str(d.id),
            "name": d.name,
            "description": d.description,
            "head_id": str(d.head_id) if d.head_id else None,
            "head_name": head_name,
            "employee_count": cr.scalar() or 0,
            "created_at": d.created_at,
        })
    return out


@router.post("/departments", status_code=201)
async def create_department(
    data: DepartmentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    existing = await db.execute(
        select(Department).where(
            Department.organization_id == current_user.organization_id,
            Department.name == data.name
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(409, detail="Department with this name already exists in your organization")
    dept = Department(
        name=data.name, description=data.description, head_id=data.head_id,
        organization_id=current_user.organization_id,
    )
    db.add(dept)
    await db.commit()
    await db.refresh(dept)
    return {"id": str(dept.id), "name": dept.name}


@router.put("/departments/{dept_id}")
async def update_department(
    dept_id: UUID,
    data: DepartmentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(Department).where(
            Department.id == dept_id,
            Department.organization_id == current_user.organization_id
        )
    )
    dept = result.scalar_one_or_none()
    if not dept:
        raise HTTPException(404, detail="Department not found")
    dept.name = data.name
    dept.description = data.description
    dept.head_id = data.head_id
    await db.commit()
    return {"message": "Department updated"}


@router.delete("/departments/{dept_id}")
async def delete_department(
    dept_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(Department).where(
            Department.id == dept_id,
            Department.organization_id == current_user.organization_id
        )
    )
    dept = result.scalar_one_or_none()
    if not dept:
        raise HTTPException(404, detail="Department not found")
    emp_count = await db.execute(select(func.count(Employee.id)).where(Employee.department_id == dept_id))
    if emp_count.scalar() > 0:
        raise HTTPException(400, detail="Cannot delete department with active employees")
    await db.delete(dept)
    await db.commit()
    return {"message": "Department deleted"}


# ─── Designations ────────────────────────────────────

@router.get("/designations")
async def list_designations(
    department_id: Optional[UUID] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:view")),
):
    if not current_user.organization_id:
        return []
    query = (
        select(Designation)
        .join(Department, Designation.department_id == Department.id)
        .where(Department.organization_id == current_user.organization_id)
        .order_by(Designation.grade, Designation.title)
    )
    if department_id:
        query = query.where(Designation.department_id == department_id)
    result = await db.execute(query)
    desigs = result.scalars().all()
    out = []
    for d in desigs:
        r = await db.execute(select(Department.name).where(Department.id == d.department_id))
        dept_name = r.scalar_one_or_none()
        out.append({
            "id": str(d.id),
            "title": d.title,
            "department_id": str(d.department_id),
            "department_name": dept_name,
            "grade": d.grade,
            "description": d.description,
            "created_at": d.created_at,
        })
    return out


@router.post("/designations", status_code=201)
async def create_designation(
    data: DesignationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    dept = await db.execute(
        select(Department).where(
            Department.id == data.department_id,
            Department.organization_id == current_user.organization_id
        )
    )
    if not dept.scalar_one_or_none():
        raise HTTPException(404, detail="Department not found")
    desig = Designation(title=data.title, department_id=data.department_id, grade=data.grade, description=data.description)
    db.add(desig)
    await db.commit()
    await db.refresh(desig)
    return {"id": str(desig.id), "title": desig.title}


@router.put("/designations/{desig_id}")
async def update_designation(
    desig_id: UUID,
    data: DesignationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(Designation)
        .join(Department, Designation.department_id == Department.id)
        .where(Designation.id == desig_id, Department.organization_id == current_user.organization_id)
    )
    desig = result.scalar_one_or_none()
    if not desig:
        raise HTTPException(404, detail="Designation not found")
    desig.title = data.title
    desig.department_id = data.department_id
    desig.grade = data.grade
    desig.description = data.description
    await db.commit()
    return {"message": "Designation updated"}


@router.delete("/designations/{desig_id}")
async def delete_designation(
    desig_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(Designation)
        .join(Department, Designation.department_id == Department.id)
        .where(Designation.id == desig_id, Department.organization_id == current_user.organization_id)
    )
    desig = result.scalar_one_or_none()
    if not desig:
        raise HTTPException(404, detail="Designation not found")
    emp_count = await db.execute(select(func.count(Employee.id)).where(Employee.designation_id == desig_id))
    if emp_count.scalar() > 0:
        raise HTTPException(400, detail="Cannot delete designation used by active employees")
    await db.delete(desig)
    await db.commit()
    return {"message": "Designation deleted"}


# ─── Employees ──────────────────────────────────────

@router.get("/employees")
async def list_employees(
    department_id: Optional[UUID] = None,
    status: Optional[str] = None,
    employment_type: Optional[str] = None,
    search: Optional[str] = Query(None),
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:view")),
):
    if not current_user.organization_id:
        return {"total": 0, "employees": []}
    query = select(Employee).where(Employee.organization_id == current_user.organization_id).order_by(Employee.full_name)
    if department_id:
        query = query.where(Employee.department_id == department_id)
    if status:
        query = query.where(Employee.status == status)
    if employment_type:
        query = query.where(Employee.employment_type == employment_type)
    if search:
        pattern = f"%{search}%"
        query = query.where(
            Employee.full_name.ilike(pattern) |
            Employee.email.ilike(pattern) |
            Employee.employee_code.ilike(pattern)
        )

    count_q = select(func.count()).select_from(query.subquery())
    total = (await db.execute(count_q)).scalar() or 0

    result = await db.execute(query.offset(skip).limit(limit))
    emps = result.scalars().all()
    out = []
    for e in emps:
        out.append(await _enrich_emp(db, e))
    return {"total": total, "employees": out}


@router.get("/employees/{emp_id}")
async def get_employee(
    emp_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:view")),
):
    if not current_user.organization_id:
        raise HTTPException(404, detail="Employee not found")
    result = await db.execute(
        select(Employee).where(
            Employee.id == emp_id,
            Employee.organization_id == current_user.organization_id
        )
    )
    emp = result.scalar_one_or_none()
    if not emp:
        raise HTTPException(404, detail="Employee not found")
    return await _enrich_emp(db, emp)


@router.post("/employees", status_code=201)
async def create_employee(
    data: EmployeeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    if data.user_id:
        r = await db.execute(
            select(User).where(
                User.id == data.user_id,
                User.organization_id == current_user.organization_id
            )
        )
        if not r.scalar_one_or_none():
            raise HTTPException(404, detail="User not found in your organization")
        r2 = await db.execute(select(Employee).where(Employee.user_id == data.user_id))
        if r2.scalar_one_or_none():
            raise HTTPException(409, detail="User already linked to an employee record")

    code = await _gen_employee_code(db, current_user.organization_id)
    emp = Employee(
        employee_code=code,
        organization_id=current_user.organization_id,
        user_id=data.user_id,
        full_name=data.full_name,
        email=data.email,
        phone=data.phone,
        department_id=data.department_id,
        designation_id=data.designation_id,
        reporting_to_id=data.reporting_to_id,
        employment_type=data.employment_type,
        joining_date=data.joining_date,
        status=data.status,
        salary=data.salary,
        currency=data.currency,
        bank_name=data.bank_name,
        bank_account=data.bank_account,
        bank_routing=data.bank_routing,
        emergency_contact_name=data.emergency_contact_name,
        emergency_contact_phone=data.emergency_contact_phone,
        emergency_contact_relation=data.emergency_contact_relation,
        nationality=data.nationality,
        passport_number=data.passport_number,
        passport_expiry=data.passport_expiry,
        visa_status=data.visa_status,
        visa_expiry=data.visa_expiry,
        visa_type=data.visa_type,
    )
    db.add(emp)
    await db.commit()
    await db.refresh(emp)
    return await _enrich_emp(db, emp)


@router.put("/employees/{emp_id}")
async def update_employee(
    emp_id: UUID,
    data: EmployeeCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(Employee).where(
            Employee.id == emp_id,
            Employee.organization_id == current_user.organization_id
        )
    )
    emp = result.scalar_one_or_none()
    if not emp:
        raise HTTPException(404, detail="Employee not found")

    for field in ("user_id", "full_name", "email", "phone", "department_id", "designation_id",
                  "reporting_to_id", "employment_type", "joining_date", "status", "salary",
                  "currency", "bank_name", "bank_account", "bank_routing",
                  "emergency_contact_name", "emergency_contact_phone", "emergency_contact_relation",
                  "nationality", "passport_number", "passport_expiry", "visa_status",
                  "visa_expiry", "visa_type"):
        val = getattr(data, field, None)
        if val is not None:
            setattr(emp, field, val)

    await db.commit()
    await db.refresh(emp)
    return await _enrich_emp(db, emp)


@router.delete("/employees/{emp_id}")
async def delete_employee(
    emp_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")
    result = await db.execute(
        select(Employee).where(
            Employee.id == emp_id,
            Employee.organization_id == current_user.organization_id
        )
    )
    emp = result.scalar_one_or_none()
    if not emp:
        raise HTTPException(404, detail="Employee not found")
    await db.delete(emp)
    await db.commit()
    return {"message": "Employee deleted"}


class EmployeeInviteRequest(BaseModel):
    email: str
    full_name: str
    department_id: Optional[UUID] = None
    designation_id: Optional[UUID] = None
    employment_type: str = "full_time"
    joining_date: Optional[date] = None


@router.post("/employees/invite", status_code=201)
async def invite_employee(
    data: EmployeeInviteRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("employees:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(400, detail="No organization associated")

    existing = await db.execute(
        select(User).options(selectinload(User.roles)).where(User.email == data.email)
    )
    user = existing.scalar_one_or_none()

    if user:
        if user.organization_id and user.organization_id != current_user.organization_id:
            raise HTTPException(409, detail="User already belongs to another organization")
        user.organization_id = current_user.organization_id
        # Assign employee role
        role_result = await db.execute(select(Role).where(Role.name == "employee"))
        emp_role = role_result.scalar_one_or_none()
        if emp_role and emp_role not in user.roles:
            user.roles.append(emp_role)
    else:
        raw_password = secrets.token_urlsafe(12)
        role_result = await db.execute(select(Role).where(Role.name == "employee"))
        emp_role = role_result.scalar_one_or_none()
        user = User(
            email=data.email,
            password_hash=get_password_hash(raw_password),
            full_name=data.full_name,
            role="employee",
            organization_id=current_user.organization_id,
            email_verified=True,
        )
        user.roles = [emp_role] if emp_role else []
        db.add(user)

    await db.flush()

    existing_emp = await db.execute(
        select(Employee).where(Employee.user_id == user.id)
    )
    if existing_emp.scalar_one_or_none():
        raise HTTPException(409, detail="User is already linked to an employee record")

    code = await _gen_employee_code(db, current_user.organization_id)
    emp = Employee(
        employee_code=code,
        organization_id=current_user.organization_id,
        user_id=user.id,
        full_name=data.full_name,
        email=data.email,
        department_id=data.department_id,
        designation_id=data.designation_id,
        employment_type=data.employment_type,
        joining_date=data.joining_date,
        status="active",
    )
    db.add(emp)
    await db.commit()
    await db.refresh(emp)
    return await _enrich_emp(db, emp)

"""Seed initial data for MENA MENTOR."""
import asyncio
import uuid
import re
from datetime import datetime, time, date
from app.core.database import AsyncSessionLocal
from app.core.security import get_password_hash
from app.models import (
    User, FreeZone, Service, ConsultantAvailability,
    NotificationTemplate, Customer, BusinessProfile, Role, user_roles,
    Department, Designation, Employee, Organization, Module, OrganizationModule,
    LeaveType, RequestType, FormDefinition
)
from sqlalchemy import select

ADMIN_ID = uuid.uuid4()
CONSULTANT_ID = uuid.uuid4()
CUSTOMER_ID = uuid.uuid4()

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

SEED_MODULES = (
    ("hr", "HR Management", "Manage employees, departments, and teams", "users"),
    ("leave", "Leave Management", "Submit and manage leave requests", "calendar"),
    ("forms", "Form Builder", "Create and manage custom forms", "file-text"),
    ("requests", "Company Requests", "Submit and approve company requests", "clipboard"),
    ("tickets", "Support Tickets", "Customer support and issue tracking", "headphones"),
    ("documents", "Documents", "Upload, review, and manage documents", "file"),
    ("appointments", "Appointments", "Schedule and manage appointments", "clock"),
)


async def run_seed(db) -> dict:
    """Execute seed logic against a given DB session. Returns summary dict."""
    from sqlalchemy import select
    result = {"users": 0, "departments": 0, "designations": 0, "employees": 0,
              "customers": 0, "free_zones": 0, "services": 0, "availability": 0,
              "templates": 0, "organizations": 0, "modules": 0}
    existing = {u.email: u for u in (await db.execute(select(User))).scalars().all()}

    # Seed default organization
    existing_org = await db.execute(select(Organization).where(Organization.slug == "mena-mentor"))
    default_org = existing_org.scalar_one_or_none()
    if not default_org:
        default_org = Organization(
            id=uuid.uuid4(),
            name="MENA Mentor",
            slug="mena-mentor",
            status="active",
        )
        db.add(default_org)
        await db.flush()
        result["organizations"] = 1

    # Seed modules
    existing_modules = {m.key: m for m in (await db.execute(select(Module))).scalars().all()}
    for key, name, desc, icon in SEED_MODULES:
        if key not in existing_modules:
            mod = Module(
                id=uuid.uuid4(),
                key=key,
                name=name,
                description=desc,
                icon=icon,
            )
            db.add(mod)
            existing_modules[key] = mod
            result["modules"] += 1
    await db.flush()

    # Enable modules for default org
    for mod in existing_modules.values():
        existing_om = await db.execute(
            select(OrganizationModule).where(
                OrganizationModule.organization_id == default_org.id,
                OrganizationModule.module_id == mod.id,
            )
        )
        if not existing_om.first():
            db.add(OrganizationModule(
                id=uuid.uuid4(),
                organization_id=default_org.id,
                module_id=mod.id,
                enabled=True,
            ))

    # Seed default request types
    existing_rt = {(rt.name, rt.organization_id): rt for rt in (await db.execute(select(RequestType))).scalars().all()}
    for name, icon, desc, chain in [
        ("Travel Request", "plane", "Request for business travel", ["manager", "hr"]),
        ("Expense Reimbursement", "credit-card", "Claim business expenses", ["manager", "finance"]),
        ("Equipment Request", "monitor", "Request office equipment", ["manager", "it"]),
        ("Time Off", "calendar", "Request time off outside of standard leave", ["manager"]),
        ("Training Request", "book-open", "Request professional training", ["manager", "hr"]),
    ]:
        if (name, default_org.id) not in existing_rt:
            db.add(RequestType(
                id=uuid.uuid4(), organization_id=default_org.id,
                name=name, icon=icon, description=desc, approval_chain=chain,
            ))

    # Seed default form definitions - leave application sample
    existing_fd = {(fd.name, fd.organization_id): fd for fd in (await db.execute(select(FormDefinition))).scalars().all()}
    if ("Leave Application", default_org.id) not in existing_fd:
        db.add(FormDefinition(
            id=uuid.uuid4(), organization_id=default_org.id,
            name="Leave Application", description="Standard leave application form",
            published=True,
            schema={
                "fields": [
                    {"key": "leave_type", "label": "Leave Type", "type": "select", "required": True, "options": ["Annual", "Sick", "Personal", "Emergency"]},
                    {"key": "start_date", "label": "Start Date", "type": "date", "required": True},
                    {"key": "end_date", "label": "End Date", "type": "date", "required": True},
                    {"key": "reason", "label": "Reason", "type": "textarea", "required": True},
                    {"key": "handover_notes", "label": "Handover Notes", "type": "textarea", "required": False},
                ]
            },
        ))

    # Seed default leave types
    existing_leave_types = {(lt.name, lt.organization_id): lt for lt in (await db.execute(select(LeaveType))).scalars().all()}
    for name, days, carry, desc in [
        ("Annual Leave", 30, 5, "Paid annual leave"),
        ("Sick Leave", 15, 0, "Medical leave with doctor's note"),
        ("Personal Leave", 10, 0, "Personal/emergency leave"),
        ("Maternity Leave", 60, 0, "Maternity leave"),
        ("Paternity Leave", 5, 0, "Paternity leave"),
        ("Hajj Leave", 15, 0, "Leave for Hajj pilgrimage"),
        ("Unpaid Leave", 0, 0, "Leave without pay"),
    ]:
        if (name, default_org.id) not in existing_leave_types:
            db.add(LeaveType(
                id=uuid.uuid4(),
                organization_id=default_org.id,
                name=name,
                days_per_year=days,
                carry_forward_days=carry,
                description=desc,
            ))

    def _get_or_create(email, defaults):
        if email in existing:
            return existing[email], False
        u = User(**defaults)
        u.id = uuid.uuid4()
        u.organization_id = default_org.id
        db.add(u)
        return u, True

    admin, created = _get_or_create("admin@uaebizlaunch.com", {
        "email": "admin@uaebizlaunch.com", "password_hash": get_password_hash("Admin@123456"),
        "full_name": "Platform Admin", "role": "admin", "status": "active",
    })
    if created:
        result["users"] += 1
    ADMIN_ID = admin.id

    consultant, created = _get_or_create("consultant@uaebizlaunch.com", {
        "email": "consultant@uaebizlaunch.com", "password_hash": get_password_hash("Consultant@123456"),
        "full_name": "Ahmed Al Rashidi", "role": "consultant", "status": "active",
    })
    if created:
        result["users"] += 1
    CONSULTANT_ID = consultant.id

    customer_user, created = _get_or_create("customer@example.com", {
        "email": "customer@example.com", "password_hash": get_password_hash("Customer@123456"),
        "full_name": "John Smith", "role": "customer", "status": "active",
    })
    if created:
        result["users"] += 1
    CUSTOMER_ID = customer_user.id
    await db.flush()

    # Link seed users to roles
    role_map = {r.name: r.id for r in (await db.execute(select(Role))).scalars().all()}
    for uid, rname in [(ADMIN_ID, "admin"), (CONSULTANT_ID, "consultant"), (CUSTOMER_ID, "customer")]:
        if rname in role_map:
            already = await db.execute(select(user_roles).where(user_roles.c.user_id == uid, user_roles.c.role_id == role_map[rname]))
            if not already.first():
                await db.execute(user_roles.insert().values(user_id=uid, role_id=role_map[rname]))

    # Backfill existing departments/employees with default org
    await db.execute(
        Department.__table__.update().where(Department.organization_id.is_(None)).values(organization_id=default_org.id)
    )
    await db.execute(
        Employee.__table__.update().where(Employee.organization_id.is_(None)).values(organization_id=default_org.id)
    )
    await db.execute(
        User.__table__.update().where(User.organization_id.is_(None)).values(organization_id=default_org.id)
    )
    await db.commit()

    # Departments & Designations
    existing_depts = {(d.name, d.organization_id): d for d in (await db.execute(select(Department))).scalars().all()}
    existing_emp_codes = {e.employee_code for e in (await db.execute(select(Employee))).scalars().all()}
    if ("Operations", default_org.id) not in existing_depts:
        dept_ops = Department(id=uuid.uuid4(), organization_id=default_org.id, name="Operations", description="Handles day-to-day operations")
        dept_sales = Department(id=uuid.uuid4(), organization_id=default_org.id, name="Sales & Consulting", description="Client-facing sales and consulting")
        dept_finance = Department(id=uuid.uuid4(), organization_id=default_org.id, name="Finance & Accounts", description="Financial management")
        db.add_all([dept_ops, dept_sales, dept_finance])
        await db.flush()
        result["departments"] = 3

        desig_sr = Designation(id=uuid.uuid4(), title="Senior Consultant", department_id=dept_sales.id, grade=3)
        desig_con = Designation(id=uuid.uuid4(), title="Consultant", department_id=dept_sales.id, grade=2)
        db.add_all([desig_sr, desig_con])
        await db.flush()
        result["designations"] = 2

        if "ADM-001" not in existing_emp_codes:
            emp_admin = Employee(id=uuid.uuid4(), employee_code="ADM-001", organization_id=default_org.id, user_id=ADMIN_ID,
                                 full_name="Platform Admin", email="admin@uaebizlaunch.com",
                                 department_id=dept_ops.id, employment_type="full_time", status="active", joining_date=date(2025, 1, 1))
            db.add(emp_admin)
            result["employees"] += 1
        if "CON-001" not in existing_emp_codes:
            emp_consultant = Employee(id=uuid.uuid4(), employee_code="CON-001", organization_id=default_org.id, user_id=CONSULTANT_ID,
                                      full_name="Ahmed Al Rashidi", email="consultant@uaebizlaunch.com",
                                      department_id=dept_sales.id, designation_id=desig_con.id,
                                      employment_type="full_time", status="active", joining_date=date(2025, 6, 1))
            db.add(emp_consultant)
            result["employees"] += 1

    # Customer Profile
    existing_cust = await db.execute(select(Customer).where(Customer.user_id == CUSTOMER_ID))
    if not existing_cust.scalar_one_or_none():
        db.add(Customer(id=uuid.uuid4(), user_id=CUSTOMER_ID, full_name="John Smith",
                         nationality="American", country_of_residence="UAE", residency_status="uae_resident",
                         preferred_contact_method="email"))
        result["customers"] = 1

    # Free Zones
    existing_fz = {fz.name for fz in (await db.execute(select(FreeZone))).scalars().all()}
    fz_list = []
    for name, emirate, reqs in [
        ("Dubai Multi Commodities Centre", "Dubai", "Trade license, office space"),
        ("Abu Dhabi Global Market", "Abu Dhabi", "Registration with ADGM authority"),
        ("Dubai Internet City", "Dubai", "Technology business verification"),
        ("Sharjah Media City", "Sharjah", "Media/creative industry proof"),
        ("Ras Al Khaimah Economic Zone", "Ras Al Khaimah", "Business plan submission"),
    ]:
        if name not in existing_fz:
            fz_list.append(FreeZone(id=uuid.uuid4(), name=name, emirate=emirate, requirements=reqs, is_active=True))
    db.add_all(fz_list)
    result["free_zones"] = len(fz_list)

    # Services
    existing_svc = {s.name for s in (await db.execute(select(Service))).scalars().all()}
    svc_list = []
    for name, cat, desc, price, timeline in [
        ("Mainland Company Formation", "company_formation", "Full LLC setup with DED trade license", 5750.00, "14 days"),
        ("Free Zone Company Formation", "company_formation", "Free zone license with visa allocation", 7500.00, "10 days"),
        ("Trade Name Reservation", "company_formation", "Reserve trade name with DED", 500.00, "2 days"),
        ("PRO Services", "pro", "Government relations and document processing", 2000.00, "7 days"),
        ("Visa Processing", "visa", "Investor/employee visa application", 3500.00, "14 days"),
    ]:
        if name not in existing_svc:
            svc_list.append(Service(id=uuid.uuid4(), name=name, category=cat, description=desc, price=price, estimated_timeline=timeline, is_active=True))
    db.add_all(svc_list)
    result["services"] = len(svc_list)

    # Consultant Availability
    existing_avail = await db.execute(select(ConsultantAvailability).where(ConsultantAvailability.consultant_id == CONSULTANT_ID))
    if not existing_avail.first():
        avail_list = [ConsultantAvailability(id=uuid.uuid4(), consultant_id=CONSULTANT_ID, day_of_week=day, start_time=time(9, 0), end_time=time(17, 0), is_active=True) for day in range(5)]
        db.add_all(avail_list)
        result["availability"] = len(avail_list)

    # Notification Templates
    existing_templates = {t.event_type for t in (await db.execute(select(NotificationTemplate))).scalars().all()}
    tmpl_list = []
    if "user_registered" not in existing_templates:
        tmpl_list.append(NotificationTemplate(id=uuid.uuid4(), event_type="user_registered", channel="email", subject="Welcome to MENA MENTOR", body="Dear user, welcome to our platform!", is_active=True))
    if "application_status_changed" not in existing_templates:
        tmpl_list.append(NotificationTemplate(id=uuid.uuid4(), event_type="application_status_changed", channel="in_app", subject="Application Status Update", body="Your application status has been updated.", is_active=True))
    db.add_all(tmpl_list)
    result["templates"] = len(tmpl_list)

    await db.commit()
    return result


async def seed():
    async with AsyncSessionLocal() as db:
        result = await run_seed(db)
        print("Seed data created successfully!")
        print(f"   Admin:       admin@uaebizlaunch.com / Admin@123456")
        print(f"   Consultant:  consultant@uaebizlaunch.com / Consultant@123456")
        print(f"   Customer:    customer@example.com / Customer@123456")
        print(f"   Free Zones:  {result['free_zones']}")
        print(f"   Services:    {result['services']}")


if __name__ == "__main__":
    asyncio.run(seed())

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete as sa_delete
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID
from datetime import datetime

from app.core.database import get_db
from app.core.security import require_permission, require_role, get_current_user
from app.core.permissions import ALL_PERMISSIONS
from app.models.user import User
from app.models.organization import Organization, Module, OrganizationModule
from app.models.role import Role, user_roles
from app.models.employee import Employee
from app.modules.registry import registry

router = APIRouter()


class OrganizationOut(BaseModel):
    id: str
    name: str
    slug: str
    logo_url: Optional[str] = None
    status: str
    member_count: int = 0
    employee_count: int = 0
    created_at: Optional[str] = None
    updated_at: Optional[str] = None


class OrganizationUpdate(BaseModel):
    name: Optional[str] = None
    logo_url: Optional[str] = None
    settings: Optional[dict] = None


class ModuleOut(BaseModel):
    id: str
    key: str
    name: str
    description: Optional[str] = None
    icon: Optional[str] = None
    enabled: bool = False
    permissions: list[dict] = []
    nav_entries: list[dict] = []
    category: str = "operations"
    depends_on: list[str] = []


class MemberOut(BaseModel):
    id: str
    email: str
    full_name: str
    role: str
    roles: list[str]
    status: str
    email_verified: bool


def _org_out(org: Organization, member_count: int = 0, employee_count: int = 0) -> OrganizationOut:
    return OrganizationOut(
        id=str(org.id),
        name=org.name,
        slug=org.slug,
        logo_url=org.logo_url,
        status=org.status,
        member_count=member_count,
        employee_count=employee_count,
        created_at=org.created_at.isoformat() if org.created_at else None,
        updated_at=org.updated_at.isoformat() if org.updated_at else None,
    )


def _module_out(mod: Module, enabled: bool = False) -> ModuleOut:
    manifest = registry.get(mod.key)
    return ModuleOut(
        id=str(mod.id),
        key=mod.key,
        name=mod.name,
        description=mod.description,
        icon=mod.icon,
        enabled=enabled,
        permissions=[p.model_dump() for p in manifest.permissions] if manifest else [],
        nav_entries=[n.model_dump() for n in manifest.nav_entries] if manifest else [],
        category=manifest.category if manifest else "operations",
        depends_on=manifest.depends_on if manifest else [],
    )


@router.get("/my", response_model=OrganizationOut)
async def get_my_organization(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="You are not associated with any organization.",
        )
    result = await db.execute(
        select(Organization).where(Organization.id == current_user.organization_id)
    )
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Organization not found.",
        )

    member_count = await db.execute(
        select(func.count(User.id)).where(User.organization_id == org.id)
    )
    employee_count = await db.execute(
        select(func.count(Employee.id)).where(Employee.organization_id == org.id)
    )

    return _org_out(
        org,
        member_count=member_count.scalar() or 0,
        employee_count=employee_count.scalar() or 0,
    )


@router.put("/my")
async def update_my_organization(
    data: OrganizationUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=404, detail="No organization associated.")
    result = await db.execute(
        select(Organization).where(Organization.id == current_user.organization_id)
    )
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")

    if data.name is not None:
        org.name = data.name.strip()
    if data.logo_url is not None:
        org.logo_url = data.logo_url
    if data.settings is not None:
        org.settings = data.settings

    await db.commit()
    await db.refresh(org)
    return _org_out(org)


@router.get("/modules")
async def get_organization_modules(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=404, detail="No organization associated.")

    all_modules = await db.execute(select(Module).where(Module.is_active == True))
    all_modules = all_modules.scalars().all()

    enabled_result = await db.execute(
        select(OrganizationModule).where(
            OrganizationModule.organization_id == current_user.organization_id
        )
    )
    enabled_map = {om.module_id: om.enabled for om in enabled_result.scalars().all()}

    return [
        _module_out(mod, enabled=enabled_map.get(mod.id, False))
        for mod in all_modules
    ]


class ModuleToggle(BaseModel):
    module_id: str
    enabled: bool


@router.put("/modules")
async def toggle_organization_module(
    data: ModuleToggle,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("super_admin")),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=404, detail="No organization associated.")

    result = await db.execute(
        select(OrganizationModule).where(
            OrganizationModule.organization_id == current_user.organization_id,
            OrganizationModule.module_id == data.module_id,
        )
    )
    om = result.scalar_one_or_none()
    if not om:
        raise HTTPException(status_code=404, detail="Module not assigned to organization.")

    if data.enabled:
        mod = await db.execute(select(Module).where(Module.id == data.module_id))
        mod = mod.scalar_one_or_none()
        if mod:
            manifest = registry.get(mod.key)
            if manifest and manifest.depends_on:
                enabled_keys = await db.execute(
                    select(Module.key).join(OrganizationModule, OrganizationModule.module_id == Module.id).where(
                        OrganizationModule.organization_id == current_user.organization_id,
                        OrganizationModule.enabled == True,
                    )
                )
                enabled_key_set = set(r[0] for r in enabled_keys.all())
                for dep in manifest.depends_on:
                    if dep not in enabled_key_set:
                        raise HTTPException(
                            status_code=400,
                            detail=f"Cannot enable '{mod.key}': required module '{dep}' is not enabled.",
                        )

    om.enabled = data.enabled
    await db.commit()
    return {"message": f"Module {'enabled' if data.enabled else 'disabled'} successfully."}


@router.get("/members")
async def get_organization_members(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("members:view")),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=404, detail="No organization associated.")

    result = await db.execute(
        select(User)
        .options(selectinload(User.roles))
        .where(User.organization_id == current_user.organization_id)
        .order_by(User.created_at.desc())
    )
    members = result.scalars().all()
    return [
        MemberOut(
            id=str(u.id),
            email=u.email,
            full_name=u.full_name,
            role=u.primary_role,
            roles=u.role_names,
            status=u.status,
            email_verified=u.email_verified,
        )
        for u in members
    ]


@router.get("/members/{member_id}")
async def get_organization_member(
    member_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("members:view")),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=404, detail="No organization associated.")
    result = await db.execute(
        select(User)
        .options(selectinload(User.roles))
        .where(User.id == member_id, User.organization_id == current_user.organization_id)
    )
    member = result.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found.")
    return MemberOut(
        id=str(member.id),
        email=member.email,
        full_name=member.full_name,
        role=member.primary_role,
        roles=member.role_names,
        status=member.status,
        email_verified=member.email_verified,
    )


# ── Role schemas ──────────────────────────────────


class OrgRoleCreate(BaseModel):
    name: str
    display_name: str
    description: Optional[str] = None
    permissions: list[str] = []


class OrgRoleUpdate(BaseModel):
    display_name: Optional[str] = None
    description: Optional[str] = None
    permissions: Optional[list[str]] = None


def _role_out(r: Role) -> dict:
    return {
        "id": str(r.id),
        "name": r.name,
        "display_name": r.display_name,
        "description": r.description,
        "permissions": r.permissions or [],
        "is_system": r.is_system,
        "organization_id": str(r.organization_id) if r.organization_id else None,
        "created_at": r.created_at,
        "updated_at": r.updated_at,
    }


@router.get("/roles")
async def list_org_roles(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=404, detail="No organization associated.")
    result = await db.execute(
        select(Role).where(
            (Role.organization_id == current_user.organization_id) | (Role.is_system == True)
        ).order_by(Role.is_system.desc(), Role.name)
    )
    return [_role_out(r) for r in result.scalars().all()]


class MemberRolesRequest(BaseModel):
    roles: list[str]


@router.put("/members/{member_id}/roles")
async def set_member_roles(
    member_id: UUID,
    data: MemberRolesRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=404, detail="No organization associated.")

    member_result = await db.execute(
        select(User).options(selectinload(User.roles)).where(User.id == member_id, User.organization_id == current_user.organization_id)
    )
    member = member_result.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=404, detail="Member not found in this organization.")

    role_result = await db.execute(
        select(Role).where(
            Role.name.in_(data.roles),
            (Role.organization_id == current_user.organization_id) | (Role.is_system == True),
        )
    )
    found = role_result.scalars().all()
    found_names = {r.name for r in found}
    missing = [n for n in data.roles if n not in found_names]
    if missing:
        raise HTTPException(status_code=400, detail=f"Unknown role(s): {', '.join(missing)}")

    await db.execute(sa_delete(user_roles).where(user_roles.c.user_id == member.id))
    for r in found:
        await db.execute(user_roles.insert().values(user_id=member.id, role_id=r.id))

    from app.models.user import PRIMARY_ROLE_ORDER
    for r in PRIMARY_ROLE_ORDER:
        if r in data.roles:
            member.role = r
            break
    else:
        member.role = data.roles[0] if data.roles else "customer"

    await db.commit()
    return {
        "id": str(member.id),
        "email": member.email,
        "full_name": member.full_name,
        "role": member.primary_role,
        "roles": member.role_names,
    }


@router.post("/roles", status_code=status.HTTP_201_CREATED)
async def create_org_role(
    data: OrgRoleCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=404, detail="No organization associated.")

    name = data.name.strip().lower()
    if not name:
        raise HTTPException(status_code=400, detail="Role name is required.")

    invalid = [p for p in data.permissions if p not in ALL_PERMISSIONS]
    if invalid:
        raise HTTPException(status_code=400, detail=f"Unknown permission(s): {', '.join(invalid)}")

    existing = await db.execute(
        select(Role).where(
            Role.name == name,
            (Role.organization_id == current_user.organization_id) | (Role.is_system == True),
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="A role with this name already exists in this organization.")

    role = Role(
        name=name,
        display_name=data.display_name or name,
        description=data.description,
        permissions=data.permissions,
        is_system=False,
        organization_id=current_user.organization_id,
    )
    db.add(role)
    await db.commit()
    await db.refresh(role)
    return _role_out(role)


@router.put("/roles/{role_id}")
async def update_org_role(
    role_id: UUID,
    data: OrgRoleUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=404, detail="No organization associated.")

    result = await db.execute(
        select(Role).where(Role.id == role_id, Role.organization_id == current_user.organization_id)
    )
    role = result.scalar_one_or_none()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found or not editable.")

    if data.display_name is not None:
        role.display_name = data.display_name
    if data.description is not None:
        role.description = data.description
    if data.permissions is not None:
        invalid = [p for p in data.permissions if p not in ALL_PERMISSIONS]
        if invalid:
            raise HTTPException(status_code=400, detail=f"Unknown permission(s): {', '.join(invalid)}")
        role.permissions = data.permissions

    await db.commit()
    await db.refresh(role)
    return _role_out(role)


@router.delete("/roles/{role_id}")
async def delete_org_role(
    role_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("roles:manage")),
):
    if not current_user.organization_id:
        raise HTTPException(status_code=404, detail="No organization associated.")

    result = await db.execute(
        select(Role).where(Role.id == role_id, Role.organization_id == current_user.organization_id)
    )
    role = result.scalar_one_or_none()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found or not deletable.")

    await db.execute(sa_delete(user_roles).where(user_roles.c.role_id == role.id))
    await db.delete(role)
    await db.commit()
    return {"message": "Role deleted."}

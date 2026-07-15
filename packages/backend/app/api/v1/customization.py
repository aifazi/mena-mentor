from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete as sa_delete, update as sa_update
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from typing import Optional, List, Dict
from uuid import UUID
from datetime import datetime

from app.core.database import get_db
from app.core.security import require_role
from app.models.customization import CustomFieldDefinition, CustomFieldValue, PipelineStage
from app.models.organization import Organization, OrganizationModule, Module

router = APIRouter()

# ── Custom Field Definitions ─────────────────────────


class FieldDefOut(BaseModel):
    id: str
    organization_id: Optional[str] = None
    entity_type: str
    key: str
    label: str
    field_type: str
    options: list = []
    required: bool = False
    visible_to: str = "all"
    order: int = 0
    is_active: bool = True
    created_at: Optional[str] = None

    class Config:
        from_attributes = True


class FieldDefCreate(BaseModel):
    entity_type: str
    key: str
    label: str
    field_type: str
    options: list = []
    required: bool = False
    visible_to: str = "all"
    order: int = 0


class FieldDefUpdate(BaseModel):
    label: Optional[str] = None
    field_type: Optional[str] = None
    options: Optional[list] = None
    required: Optional[bool] = None
    visible_to: Optional[str] = None
    order: Optional[int] = None
    is_active: Optional[bool] = None


FIELD_TYPES = {"text", "number", "boolean", "select", "multi_select", "date"}


def _field_out(f: CustomFieldDefinition) -> dict:
    return {
        "id": str(f.id),
        "organization_id": str(f.organization_id) if f.organization_id else None,
        "entity_type": f.entity_type,
        "key": f.key,
        "label": f.label,
        "field_type": f.field_type,
        "options": f.options or [],
        "required": f.required,
        "visible_to": f.visible_to or "all",
        "order": f.order or 0,
        "is_active": f.is_active,
        "created_at": f.created_at.isoformat() if f.created_at else None,
    }


@router.get("/custom-fields")
async def list_custom_fields(
    entity_type: Optional[str] = None,
    organization_id: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    query = select(CustomFieldDefinition).order_by(CustomFieldDefinition.entity_type, CustomFieldDefinition.order)
    if entity_type:
        query = query.where(CustomFieldDefinition.entity_type == entity_type)
    if organization_id:
        query = query.where(CustomFieldDefinition.organization_id == organization_id)
    else:
        query = query.where(CustomFieldDefinition.organization_id.is_(None))
    result = await db.execute(query)
    return [_field_out(f) for f in result.scalars().all()]


@router.post("/custom-fields", status_code=status.HTTP_201_CREATED)
async def create_custom_field(
    data: FieldDefCreate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    if data.field_type not in FIELD_TYPES:
        raise HTTPException(status_code=400, detail=f"Invalid field_type. Must be one of: {', '.join(sorted(FIELD_TYPES))}")
    existing = await db.execute(
        select(CustomFieldDefinition).where(
            CustomFieldDefinition.organization_id.is_(None),
            CustomFieldDefinition.entity_type == data.entity_type,
            CustomFieldDefinition.key == data.key,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="A field with this key already exists for this entity type.")
    field = CustomFieldDefinition(
        organization_id=None,
        entity_type=data.entity_type,
        key=data.key,
        label=data.label,
        field_type=data.field_type,
        options=data.options or [],
        required=data.required,
        visible_to=data.visible_to or "all",
        order=data.order or 0,
    )
    db.add(field)
    await db.commit()
    await db.refresh(field)
    return _field_out(field)


@router.get("/custom-fields/{field_id}")
async def get_custom_field(
    field_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(select(CustomFieldDefinition).where(CustomFieldDefinition.id == field_id))
    f = result.scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="Custom field not found.")
    return _field_out(f)


@router.put("/custom-fields/{field_id}")
async def update_custom_field(
    field_id: UUID,
    data: FieldDefUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(select(CustomFieldDefinition).where(CustomFieldDefinition.id == field_id))
    f = result.scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="Custom field not found.")
    if data.label is not None:
        f.label = data.label
    if data.field_type is not None:
        if data.field_type not in FIELD_TYPES:
            raise HTTPException(status_code=400, detail=f"Invalid field_type. Must be one of: {', '.join(sorted(FIELD_TYPES))}")
        f.field_type = data.field_type
    if data.options is not None:
        f.options = data.options
    if data.required is not None:
        f.required = data.required
    if data.visible_to is not None:
        f.visible_to = data.visible_to
    if data.order is not None:
        f.order = data.order
    if data.is_active is not None:
        f.is_active = data.is_active
    await db.commit()
    await db.refresh(f)
    return _field_out(f)


@router.delete("/custom-fields/{field_id}")
async def delete_custom_field(
    field_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(select(CustomFieldDefinition).where(CustomFieldDefinition.id == field_id))
    f = result.scalar_one_or_none()
    if not f:
        raise HTTPException(status_code=404, detail="Custom field not found.")
    await db.execute(sa_delete(CustomFieldValue).where(CustomFieldValue.field_definition_id == field_id))
    await db.delete(f)
    await db.commit()
    return {"message": "Custom field deleted."}


# ── Custom Field Values ──────────────────────────────


class FieldValueOut(BaseModel):
    id: str
    entity_type: str
    entity_id: str
    field_definition_id: str
    value: object = None

    class Config:
        from_attributes = True


class FieldValueBatch(BaseModel):
    values: list


@router.get("/custom-fields/{entity_type}/{entity_id}/values")
async def get_entity_field_values(
    entity_type: str,
    entity_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(
        select(CustomFieldValue).where(
            CustomFieldValue.entity_type == entity_type,
            CustomFieldValue.entity_id == entity_id,
        )
    )
    values = result.scalars().all()
    defs = await db.execute(
        select(CustomFieldDefinition).where(
            CustomFieldDefinition.entity_type == entity_type,
            CustomFieldDefinition.is_active == True,
        ).order_by(CustomFieldDefinition.order)
    )
    field_map = {str(d.id): {"key": d.key, "label": d.label, "field_type": d.field_type} for d in defs.scalars().all()}
    return {
        "values": [
            {
                "id": str(v.id),
                "field_definition_id": str(v.field_definition_id),
                "field_key": field_map.get(str(v.field_definition_id), {}).get("key"),
                "field_label": field_map.get(str(v.field_definition_id), {}).get("label"),
                "field_type": field_map.get(str(v.field_definition_id), {}).get("field_type"),
                "value": v.value,
            }
            for v in values
        ],
        "field_definitions": [{"id": did, **d} for did, d in field_map.items()],
    }


@router.put("/custom-fields/{entity_type}/{entity_id}/values")
async def set_entity_field_values(
    entity_type: str,
    entity_id: UUID,
    data: FieldValueBatch,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    for entry in data.values:
        fdid = entry.get("field_definition_id")
        val = entry.get("value")
        if not fdid:
            continue
        result = await db.execute(
            select(CustomFieldValue).where(
                CustomFieldValue.entity_type == entity_type,
                CustomFieldValue.entity_id == entity_id,
                CustomFieldValue.field_definition_id == fdid,
            )
        )
        cv = result.scalar_one_or_none()
        if cv:
            cv.value = val
        else:
            db.add(CustomFieldValue(
                entity_type=entity_type,
                entity_id=entity_id,
                field_definition_id=fdid,
                value=val,
            ))
    await db.commit()
    return {"message": "Field values saved."}


# ── Pipeline Stages ──────────────────────────────────


class StageOut(BaseModel):
    id: str
    organization_id: str
    entity_type: str
    key: str
    label: str
    order: int = 0
    color: Optional[str] = None
    is_terminal: bool = False
    is_default: bool = False
    created_at: Optional[str] = None

    class Config:
        from_attributes = True


class StageCreate(BaseModel):
    organization_id: str
    entity_type: str
    key: str
    label: str
    order: int = 0
    color: Optional[str] = None
    is_terminal: bool = False
    is_default: bool = False


class StageUpdate(BaseModel):
    label: Optional[str] = None
    order: Optional[int] = None
    color: Optional[str] = None
    is_terminal: Optional[bool] = None
    is_default: Optional[bool] = None


def _stage_out(s: PipelineStage) -> dict:
    return {
        "id": str(s.id),
        "organization_id": str(s.organization_id),
        "entity_type": s.entity_type,
        "key": s.key,
        "label": s.label,
        "order": s.order or 0,
        "color": s.color,
        "is_terminal": s.is_terminal,
        "is_default": s.is_default,
        "created_at": s.created_at.isoformat() if s.created_at else None,
    }


@router.get("/pipeline-stages")
async def list_pipeline_stages(
    entity_type: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    query = select(PipelineStage).order_by(PipelineStage.entity_type, PipelineStage.order)
    if entity_type:
        query = query.where(PipelineStage.entity_type == entity_type)
    result = await db.execute(query)
    return [_stage_out(s) for s in result.scalars().all()]


@router.post("/pipeline-stages", status_code=status.HTTP_201_CREATED)
async def create_pipeline_stage(
    data: StageCreate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    existing = await db.execute(
        select(PipelineStage).where(
            PipelineStage.organization_id == data.organization_id,
            PipelineStage.entity_type == data.entity_type,
            PipelineStage.key == data.key,
        )
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=409, detail="A stage with this key already exists.")
    stage = PipelineStage(
        organization_id=data.organization_id,
        entity_type=data.entity_type,
        key=data.key,
        label=data.label,
        order=data.order or 0,
        color=data.color,
        is_terminal=data.is_terminal,
        is_default=data.is_default,
    )
    if stage.is_default:
        await db.execute(
            sa_update(PipelineStage)
            .where(PipelineStage.organization_id == data.organization_id, PipelineStage.entity_type == data.entity_type)
            .values(is_default=False)
        )
    db.add(stage)
    await db.commit()
    await db.refresh(stage)
    return _stage_out(stage)


@router.put("/pipeline-stages/{stage_id}")
async def update_pipeline_stage(
    stage_id: UUID,
    data: StageUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(select(PipelineStage).where(PipelineStage.id == stage_id))
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(status_code=404, detail="Pipeline stage not found.")
    if data.label is not None:
        s.label = data.label
    if data.order is not None:
        s.order = data.order
    if data.color is not None:
        s.color = data.color
    if data.is_terminal is not None:
        s.is_terminal = data.is_terminal
    if data.is_default is not None:
        if data.is_default:
            await db.execute(
                sa_update(PipelineStage)
                .where(PipelineStage.organization_id == s.organization_id, PipelineStage.entity_type == s.entity_type)
                .values(is_default=False)
            )
        s.is_default = data.is_default
    await db.commit()
    await db.refresh(s)
    return _stage_out(s)


@router.delete("/pipeline-stages/{stage_id}")
async def delete_pipeline_stage(
    stage_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    result = await db.execute(select(PipelineStage).where(PipelineStage.id == stage_id))
    s = result.scalar_one_or_none()
    if not s:
        raise HTTPException(status_code=404, detail="Pipeline stage not found.")
    await db.delete(s)
    await db.commit()
    return {"message": "Pipeline stage deleted."}


# ── Branding Settings ────────────────────────────────


BRANDING_KEYS = {"logo_url", "primary_color", "secondary_color", "accent_color", "email_sender_name", "custom_domain", "favicon_url", "company_name"}


class BrandingSettings(BaseModel):
    logo_url: Optional[str] = None
    primary_color: Optional[str] = None
    secondary_color: Optional[str] = None
    accent_color: Optional[str] = None
    email_sender_name: Optional[str] = None
    custom_domain: Optional[str] = None
    favicon_url: Optional[str] = None
    company_name: Optional[str] = None


@router.get("/organizations/{org_id}/branding")
async def get_org_branding(
    org_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    try:
        oid = UUID(org_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid organization ID.")
    org = await db.get(Organization, oid)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")
    branding = org.settings.get("branding", {}) if org.settings else {}
    return {
        "logo_url": branding.get("logo_url"),
        "primary_color": branding.get("primary_color"),
        "secondary_color": branding.get("secondary_color"),
        "accent_color": branding.get("accent_color"),
        "email_sender_name": branding.get("email_sender_name"),
        "custom_domain": branding.get("custom_domain"),
        "favicon_url": branding.get("favicon_url"),
        "company_name": branding.get("company_name"),
    }


@router.put("/organizations/{org_id}/branding")
async def update_org_branding(
    org_id: str,
    data: BrandingSettings,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    try:
        oid = UUID(org_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid organization ID.")
    org = await db.get(Organization, oid)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")
    settings = org.settings or {}
    branding = settings.get("branding", {})
    for key in BRANDING_KEYS:
        val = getattr(data, key, None)
        if val is not None:
            branding[key] = val
    settings["branding"] = branding
    org.settings = settings
    await db.commit()
    return {"message": "Branding settings updated."}


# ── Feature flags (per-org modules config) ───────────


class FeatureFlagOut(BaseModel):
    module_key: str
    module_name: str
    config: dict = {}


@router.get("/organizations/{org_id}/feature-flags")
async def get_org_feature_flags(
    org_id: str,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    try:
        oid = UUID(org_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid organization ID.")
    org = await db.get(Organization, oid)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")
    result = await db.execute(
        select(OrganizationModule).where(
            OrganizationModule.organization_id == oid,
            OrganizationModule.enabled == True,
        ).options(selectinload(OrganizationModule.module))
    )
    modules = result.scalars().all()
    return [
        {
            "module_key": om.module.key,
            "module_name": om.module.name,
            "enabled": om.enabled,
            "config": om.config or {},
        }
        for om in modules
    ]


class FeatureFlagUpdate(BaseModel):
    config: Dict[str, object] = {}


@router.put("/organizations/{org_id}/feature-flags/{module_key}")
async def update_org_feature_flag(
    org_id: str,
    module_key: str,
    data: FeatureFlagUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: "User" = Depends(require_role("admin", "super_admin")),
):
    try:
        oid = UUID(org_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid organization ID.")
    org = await db.get(Organization, oid)
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found.")
    result = await db.execute(
        select(OrganizationModule).join(Module).where(
            OrganizationModule.organization_id == oid,
            Module.key == module_key,
        )
    )
    om = result.scalar_one_or_none()
    if not om:
        raise HTTPException(status_code=404, detail="Module not assigned to organization.")
    om.config = data.config
    await db.commit()
    return {"message": "Feature flags updated."}

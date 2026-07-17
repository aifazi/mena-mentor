from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, field_serializer
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import require_role
from app.models.customization import PipelineStage
from app.models.lead import Lead
from app.models.message import MessageThread, ThreadParticipant
from app.models.user import User

router = APIRouter()


class LeadListResponse(BaseModel):
    id: UUID
    contact_name: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    business_activity: str | None = None
    stage: str
    source: str
    assigned_consultant_id: UUID | None = None
    created_at: datetime

    class Config:
        from_attributes = True

    @field_serializer("id")
    def serialize_id(self, v: UUID) -> str:
        return str(v)

    @field_serializer("assigned_consultant_id")
    def serialize_assigned_consultant_id(self, v: UUID | None) -> str | None:
        return str(v) if v else None

    @field_serializer("created_at")
    def serialize_created_at(self, v: datetime) -> str:
        return v.isoformat()


class LeadDetailResponse(BaseModel):
    id: UUID
    customer_id: UUID | None = None
    source: str
    stage: str
    score: int
    assigned_consultant_id: UUID | None = None
    tags: list[str] | None = None
    lost_reason: str | None = None
    contact_name: str | None = None
    contact_email: str | None = None
    contact_phone: str | None = None
    business_activity: str | None = None
    nationality: str | None = None
    preferred_emirate: str | None = None
    budget_range: str | None = None
    timeline: str | None = None
    number_of_shareholders: int | None = None
    number_of_employees: int | None = None
    visa_required: str | None = None
    office_requirement: str | None = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

    @field_serializer("id")
    def serialize_id(self, v: UUID) -> str:
        return str(v)

    @field_serializer("customer_id")
    def serialize_customer_id(self, v: UUID | None) -> str | None:
        return str(v) if v else None

    @field_serializer("assigned_consultant_id")
    def serialize_assigned_consultant_id(self, v: UUID | None) -> str | None:
        return str(v) if v else None

    @field_serializer("created_at")
    def serialize_created_at(self, v: datetime) -> str:
        return v.isoformat()

    @field_serializer("updated_at")
    def serialize_updated_at(self, v: datetime) -> str:
        return v.isoformat()


class AssignRequest(BaseModel):
    consultant_id: UUID


class StageUpdateRequest(BaseModel):
    stage: str


DEFAULT_LEAD_STAGES = [
    "new_lead", "assigned", "contacted", "qualified",
    "proposal_sent", "negotiation", "won", "lost",
]

async def get_lead_stages(db: AsyncSession, organization_id: UUID | None = None) -> list:
    """Return stages from pipeline_stages or fall back to defaults."""
    cond = (
        PipelineStage.organization_id == organization_id
        if organization_id
        else PipelineStage.organization_id.is_(None)
    )
    query = select(PipelineStage).where(
        PipelineStage.entity_type == "lead",
        cond,
    ).order_by(PipelineStage.order)
    result = await db.execute(query)
    stages = result.scalars().all()
    if stages:
        return [
            {
                "key": s.key, "label": s.label, "color": s.color,
                "is_terminal": s.is_terminal, "is_default": s.is_default,
            }
            for s in stages
        ]
    return [
        {
            "key": s, "label": s.replace("_", " ").title(),
            "color": None, "is_terminal": s in ("won", "lost"),
            "is_default": s == "new_lead",
        }
        for s in DEFAULT_LEAD_STAGES
    ]


@router.get("/", response_model=list[LeadListResponse])
async def list_leads(
    stage: str | None = None,
    assigned_to: UUID | None = None,
    assigned_team_id: UUID | None = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin", "consultant", "senior_consultant")),
):
    query = select(Lead)

    if current_user.organization_id:
        query = query.where(Lead.organization_id == current_user.organization_id)

    if stage:
        query = query.where(Lead.stage == stage)
    if assigned_to:
        query = query.where(Lead.assigned_consultant_id == assigned_to)
    if assigned_team_id:
        query = query.where(Lead.assigned_team_id == assigned_team_id)

    if current_user.role == "consultant":
        query = query.where(Lead.assigned_consultant_id == current_user.id)

    result = await db.execute(query.offset(skip).limit(limit))
    leads = result.scalars().all()
    return leads


@router.get("/pipeline")
async def get_pipeline(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    stages = [
        "new_lead", "assigned", "contacted", "qualified",
        "proposal_sent", "negotiation", "won", "lost",
    ]

    base_query = select(Lead.stage, func.count(Lead.id), func.array_agg(Lead.id))
    if current_user.organization_id:
        base_query = base_query.where(Lead.organization_id == current_user.organization_id)
    result = await db.execute(base_query.group_by(Lead.stage))
    stage_data = {row[0]: {"count": row[1], "lead_ids": row[2] or []} for row in result.all()}

    pipeline = {}
    for stage_name in stages:
        data = stage_data.get(stage_name, {"count": 0, "lead_ids": []})
        leads_out = []
        if data["lead_ids"]:
            leads_result = await db.execute(
                select(Lead).where(Lead.id.in_(data["lead_ids"]))
            )
            for lead in leads_result.scalars().all():
                leads_out.append({"id": str(lead.id), "source": lead.source, "score": lead.score})
        pipeline[stage_name] = {"count": data["count"], "leads": leads_out}

    return pipeline


@router.get("/{lead_id}")
async def get_lead(
    lead_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin", "consultant", "senior_consultant")),
):
    query = select(Lead).where(Lead.id == lead_id)
    if current_user.organization_id:
        query = query.where(Lead.organization_id == current_user.organization_id)
    result = await db.execute(query)
    lead = result.scalar_one_or_none()

    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )

    available_stages = await get_lead_stages(db, lead.organization_id if hasattr(lead, 'organization_id') else None)

    return {
        "id": str(lead.id),
        "customer_id": str(lead.customer_id) if lead.customer_id else None,
        "source": lead.source,
        "stage": lead.stage,
        "score": lead.score,
        "assigned_consultant_id": str(lead.assigned_consultant_id) if lead.assigned_consultant_id else None,
        "tags": lead.tags,
        "lost_reason": lead.lost_reason,
        "contact_name": lead.contact_name,
        "contact_email": lead.contact_email,
        "contact_phone": lead.contact_phone,
        "business_activity": lead.business_activity,
        "nationality": lead.nationality,
        "preferred_emirate": lead.preferred_emirate,
        "budget_range": lead.budget_range,
        "timeline": lead.timeline,
        "number_of_shareholders": lead.number_of_shareholders,
        "number_of_employees": lead.number_of_employees,
        "visa_required": lead.visa_required,
        "office_requirement": lead.office_requirement,
        "created_at": lead.created_at.isoformat() if lead.created_at else None,
        "updated_at": lead.updated_at.isoformat() if lead.updated_at else None,
        "available_stages": available_stages,
    }


@router.put("/{lead_id}/assign")
async def assign_lead(
    lead_id: UUID,
    data: AssignRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    query = select(Lead).where(Lead.id == lead_id)
    if current_user.organization_id:
        query = query.where(Lead.organization_id == current_user.organization_id)
    result = await db.execute(query)
    lead = result.scalar_one_or_none()

    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )

    lead.assigned_consultant_id = data.consultant_id
    lead.stage = "assigned"
    lead.updated_at = datetime.utcnow()

    return {"message": "Lead assigned successfully", "lead_id": str(lead.id)}


@router.put("/{lead_id}/stage")
async def update_lead_stage(
    lead_id: UUID,
    data: StageUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin", "consultant", "senior_consultant")),
):
    query = select(Lead).where(Lead.id == lead_id)
    if current_user.organization_id:
        query = query.where(Lead.organization_id == current_user.organization_id)
    result = await db.execute(query)
    lead = result.scalar_one_or_none()

    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )

    available = await get_lead_stages(db, lead.organization_id)
    valid_keys = [s["key"] for s in available]
    if data.stage not in valid_keys:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid stage. Must be one of: {', '.join(valid_keys)}",
        )

    lead.stage = data.stage
    lead.updated_at = datetime.utcnow()

    return {"message": "Stage updated successfully", "lead_id": str(lead.id), "stage": lead.stage}


@router.get("/{lead_id}/thread")
async def get_or_create_lead_thread(
    lead_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin", "consultant", "senior_consultant")),
):
    query = select(Lead).where(Lead.id == lead_id)
    if current_user.organization_id:
        query = query.where(Lead.organization_id == current_user.organization_id)
    result = await db.execute(query)
    lead = result.scalar_one_or_none()

    if not lead:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Lead not found",
        )

    # Check for existing thread for this lead
    thread_result = await db.execute(
        select(MessageThread)
        .where(MessageThread.lead_id == lead_id)
    )
    thread = thread_result.scalar_one_or_none()

    if thread:
        # Get existing participants
        participants_result = await db.execute(
            select(ThreadParticipant)
            .where(ThreadParticipant.thread_id == thread.id)
        )
        participants = participants_result.scalars().all()
        participant_ids = [str(p.user_id) for p in participants]
        return {
            "thread_id": str(thread.id),
            "created": False,
            "participant_ids": participant_ids,
        }

    # Create new thread
    thread = MessageThread(lead_id=lead_id)
    db.add(thread)
    await db.flush()

    participant_ids_added = []

    # Add lead contact as participant if they have a user account
    if lead.contact_email:
        user_result = await db.execute(
            select(User).where(User.email == lead.contact_email)
        )
        lead_user = user_result.scalar_one_or_none()
        if lead_user:
            tp = ThreadParticipant(thread_id=thread.id, user_id=lead_user.id)
            db.add(tp)
            participant_ids_added.append(str(lead_user.id))

    # Add assigned consultant as participant
    if lead.assigned_consultant_id:
        tp = ThreadParticipant(thread_id=thread.id, user_id=lead.assigned_consultant_id)
        db.add(tp)
        participant_ids_added.append(str(lead.assigned_consultant_id))

    # Add admin users as participants
    admin_result = await db.execute(
        select(User).where(User.role.in_(["admin", "super_admin"]))
    )
    admins = admin_result.scalars().all()
    for admin in admins:
        tp = ThreadParticipant(thread_id=thread.id, user_id=admin.id)
        db.add(tp)
        participant_ids_added.append(str(admin.id))

    await db.flush()

    return {
        "thread_id": str(thread.id),
        "created": True,
        "participant_ids": participant_ids_added,
    }

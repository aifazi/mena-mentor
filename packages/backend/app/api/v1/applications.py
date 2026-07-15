from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID
from datetime import datetime

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.models.user import User
from app.models.application import Application

router = APIRouter()


class ApplicationResponse(BaseModel):
    id: str
    service_type: str
    jurisdiction: Optional[str]
    current_stage: str
    estimated_cost: Optional[float]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ApplicationCreate(BaseModel):
    service_type: str
    jurisdiction: Optional[str] = None


@router.get("/", response_model=List[ApplicationResponse])
async def list_applications(
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Application)
    
    if current_user.organization_id and current_user.primary_role != "customer":
        query = query.where(Application.organization_id == current_user.organization_id)

    if current_user.role == "customer":
        # Customers see only their own applications
        from app.models.customer import Customer
        result = await db.execute(select(Customer).where(Customer.user_id == current_user.id))
        customer = result.scalar_one_or_none()
        if customer:
            query = query.where(Application.customer_id == customer.id)
        else:
            return []
    
    result = await db.execute(query.offset(skip).limit(limit))
    applications = result.scalars().all()
    return applications


@router.post("/", response_model=ApplicationResponse)
async def create_application(
    data: ApplicationCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Get customer profile
    from app.models.customer import Customer
    result = await db.execute(select(Customer).where(Customer.user_id == current_user.id))
    customer = result.scalar_one_or_none()
    
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer profile not found",
        )
    
    application = Application(
        customer_id=customer.id,
        service_type=data.service_type,
        jurisdiction=data.jurisdiction,
        current_stage="lead_qualification",
        organization_id=current_user.organization_id,
    )
    db.add(application)
    await db.flush()
    
    return application


@router.get("/{application_id}", response_model=ApplicationResponse)
async def get_application(
    application_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Application).where(Application.id == application_id)
    if current_user.organization_id and current_user.primary_role != "customer":
        query = query.where(Application.organization_id == current_user.organization_id)
    result = await db.execute(query)
    application = result.scalar_one_or_none()
    
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    
    return application


@router.put("/{application_id}/stage")
async def update_application_stage(
    application_id: UUID,
    stage: str,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "consultant", "senior_consultant")),
):
    query = select(Application).where(Application.id == application_id)
    if current_user.organization_id:
        query = query.where(Application.organization_id == current_user.organization_id)
    result = await db.execute(query)
    application = result.scalar_one_or_none()
    
    if not application:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    
    application.current_stage = stage
    application.updated_at = datetime.utcnow()
    
    return {"message": "Application stage updated", "stage": stage}

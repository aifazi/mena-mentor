from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID

from app.core.database import get_db
from app.core.security import get_current_user, require_role
from app.models.user import User
from app.models.service import Service, FreeZone

router = APIRouter()


class ServiceResponse(BaseModel):
    id: str
    name: str
    category: str
    description: Optional[str]
    price: Optional[float]
    vat_applicable: bool
    estimated_timeline: Optional[str]
    inclusions: Optional[List[str]]
    is_active: bool

    class Config:
        from_attributes = True


class FreeZoneResponse(BaseModel):
    id: str
    name: str
    emirate: str
    requirements: Optional[str]
    setup_fees: Optional[float]
    annual_fees: Optional[float]
    features: Optional[List[str]]

    class Config:
        from_attributes = True


@router.get("/", response_model=List[ServiceResponse])
async def list_services(
    category: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    query = select(Service).where(Service.is_active == True)
    
    if category:
        query = query.where(Service.category == category)
    
    result = await db.execute(query)
    services = result.scalars().all()
    return services


@router.get("/free-zones", response_model=List[FreeZoneResponse])
async def list_free_zones(
    emirate: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
):
    query = select(FreeZone).where(FreeZone.is_active == True)
    
    if emirate:
        query = query.where(FreeZone.emirate == emirate)
    
    result = await db.execute(query)
    free_zones = result.scalars().all()
    return free_zones


@router.get("/{service_id}", response_model=ServiceResponse)
async def get_service(
    service_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Service).where(Service.id == service_id))
    service = result.scalar_one_or_none()
    
    if not service:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Service not found",
        )
    
    return service

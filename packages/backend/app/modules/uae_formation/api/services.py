from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.modules.uae_formation.models import FreeZone, Service

router = APIRouter()


class ServiceResponse(BaseModel):
    id: str
    name: str
    category: str
    description: str | None
    price: float | None
    vat_applicable: bool
    estimated_timeline: str | None
    inclusions: list[str] | None
    is_active: bool

    class Config:
        from_attributes = True


class FreeZoneResponse(BaseModel):
    id: str
    name: str
    emirate: str
    requirements: str | None
    setup_fees: float | None
    annual_fees: float | None
    features: list[str] | None

    class Config:
        from_attributes = True


@router.get("/", response_model=list[ServiceResponse])
async def list_services(
    category: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    query = select(Service).where(Service.is_active)
    if category:
        query = query.where(Service.category == category)
    result = await db.execute(query)
    services = result.scalars().all()
    return services


@router.get("/free-zones", response_model=list[FreeZoneResponse])
async def list_free_zones(
    emirate: str | None = None,
    db: AsyncSession = Depends(get_db),
):
    query = select(FreeZone).where(FreeZone.is_active)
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

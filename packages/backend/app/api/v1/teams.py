from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, delete
from pydantic import BaseModel
from typing import Optional, List
from uuid import UUID
from datetime import datetime

from app.core.database import get_db
from app.core.security import require_permission
from app.models.user import User
from app.models.employee import Employee
from app.models.team import Team, team_members

router = APIRouter()


class TeamOut(BaseModel):
    id: str
    name: str
    description: Optional[str] = None
    lead_id: Optional[str] = None
    lead_name: Optional[str] = None
    member_count: int = 0
    created_at: datetime

    class Config:
        from_attributes = True

class TeamCreate(BaseModel):
    name: str
    description: Optional[str] = None
    lead_id: Optional[UUID] = None
    member_ids: List[UUID] = []

class TeamMemberOut(BaseModel):
    id: str
    employee_code: str
    full_name: str
    email: Optional[str] = None
    phone: Optional[str] = None


@router.get("/teams")
async def list_teams(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("teams:view")),
):
    result = await db.execute(select(Team).order_by(Team.name))
    teams = result.scalars().all()
    out = []
    for t in teams:
        mc = await db.execute(
            select(func.count()).select_from(team_members).where(team_members.c.team_id == t.id)
        )
        lead_name = None
        if t.lead_id:
            r = await db.execute(select(Employee.full_name).where(Employee.id == t.lead_id))
            lead_name = r.scalar_one_or_none()
        out.append({
            "id": str(t.id),
            "name": t.name,
            "description": t.description,
            "lead_id": str(t.lead_id) if t.lead_id else None,
            "lead_name": lead_name,
            "member_count": mc.scalar() or 0,
            "created_at": t.created_at,
        })
    return out


@router.get("/teams/{team_id}")
async def get_team(
    team_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("teams:view")),
):
    result = await db.execute(select(Team).where(Team.id == team_id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(404, detail="Team not found")

    mc = await db.execute(
        select(func.count()).select_from(team_members).where(team_members.c.team_id == team.id)
    )
    lead_name = None
    if team.lead_id:
        r = await db.execute(select(Employee.full_name).where(Employee.id == team.lead_id))
        lead_name = r.scalar_one_or_none()

    # Get members
    member_result = await db.execute(
        select(Employee).join(team_members, Employee.id == team_members.c.employee_id)
        .where(team_members.c.team_id == team.id)
    )
    members = [
        {
            "id": str(m.id),
            "employee_code": m.employee_code,
            "full_name": m.full_name,
            "email": m.email,
            "phone": m.phone,
        }
        for m in member_result.scalars().all()
    ]

    return {
        "id": str(team.id),
        "name": team.name,
        "description": team.description,
        "lead_id": str(team.lead_id) if team.lead_id else None,
        "lead_name": lead_name,
        "member_count": mc.scalar() or 0,
        "members": members,
        "created_at": team.created_at,
        "updated_at": team.updated_at,
    }


@router.post("/teams", status_code=201)
async def create_team(
    data: TeamCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("teams:manage")),
):
    existing = await db.execute(select(Team).where(Team.name == data.name))
    if existing.scalar_one_or_none():
        raise HTTPException(409, detail="Team with this name already exists")

    if data.lead_id:
        r = await db.execute(select(Employee).where(Employee.id == data.lead_id))
        if not r.scalar_one_or_none():
            raise HTTPException(404, detail="Team lead employee not found")

    team = Team(name=data.name, description=data.description, lead_id=data.lead_id)
    db.add(team)
    await db.flush()

    for eid in data.member_ids:
        r = await db.execute(select(Employee).where(Employee.id == eid))
        if r.scalar_one_or_none():
            await db.execute(team_members.insert().values(team_id=team.id, employee_id=eid))

    await db.commit()
    await db.refresh(team)
    return {"id": str(team.id), "name": team.name}


@router.put("/teams/{team_id}")
async def update_team(
    team_id: UUID,
    data: TeamCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("teams:manage")),
):
    result = await db.execute(select(Team).where(Team.id == team_id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(404, detail="Team not found")

    team.name = data.name
    team.description = data.description
    team.lead_id = data.lead_id

    # Replace members
    await db.execute(delete(team_members).where(team_members.c.team_id == team.id))
    for eid in data.member_ids:
        r = await db.execute(select(Employee).where(Employee.id == eid))
        if r.scalar_one_or_none():
            await db.execute(team_members.insert().values(team_id=team.id, employee_id=eid))

    await db.commit()
    return {"message": "Team updated"}


@router.delete("/teams/{team_id}")
async def delete_team(
    team_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("teams:manage")),
):
    result = await db.execute(select(Team).where(Team.id == team_id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(404, detail="Team not found")
    await db.execute(delete(team_members).where(team_members.c.team_id == team.id))
    await db.delete(team)
    await db.commit()
    return {"message": "Team deleted"}

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user, require_permission
from app.models.customer import Customer
from app.models.customization import PipelineStage
from app.models.employee import Employee
from app.models.ticket import Ticket, TicketMessage
from app.models.user import User

router = APIRouter()

TICKET_CATEGORIES = ["support", "billing", "technical", "general"]
TICKET_PRIORITIES = ["low", "medium", "high", "urgent"]
DEFAULT_TICKET_STATUSES = ["open", "in_progress", "waiting_on_customer", "resolved", "closed"]

async def get_ticket_statuses(db: AsyncSession) -> list:
    query = select(PipelineStage).where(
        PipelineStage.entity_type == "ticket",
        PipelineStage.organization_id.is_(None),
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
            "color": None, "is_terminal": s == "closed",
            "is_default": s == "open",
        }
        for s in DEFAULT_TICKET_STATUSES
    ]


async def _gen_ticket_number(db: AsyncSession) -> str:
    r = await db.execute(select(func.max(Ticket.ticket_number)))
    max_num = r.scalar()
    if max_num:
        next_num = int(max_num[4:]) + 1
    else:
        next_num = 1
    return f"TKT-{next_num:04d}"


def _ticket_out(t: Ticket, customer_name: str = None, assignee_name: str = None, msg_count: int = 0) -> dict:
    return {
        "id": str(t.id),
        "ticket_number": t.ticket_number,
        "customer_id": str(t.customer_id),
        "customer_name": customer_name,
        "subject": t.subject,
        "description": t.description,
        "category": t.category,
        "priority": t.priority,
        "status": t.status,
        "assigned_to": str(t.assigned_to) if t.assigned_to else None,
        "assignee_name": assignee_name,
        "message_count": msg_count,
        "created_at": t.created_at.isoformat() if t.created_at else None,
        "updated_at": t.updated_at.isoformat() if t.updated_at else None,
        "closed_at": t.closed_at.isoformat() if t.closed_at else None,
    }


class TicketCreate(BaseModel):
    subject: str
    description: str | None = None
    category: str = "general"
    priority: str = "medium"


class TicketRespond(BaseModel):
    message: str
    is_internal: bool = False


class TicketAssign(BaseModel):
    assigned_to: UUID | None = None


class TicketStatusUpdate(BaseModel):
    status: str


@router.get("/")
async def list_tickets(
    status: str | None = None,
    category: str | None = None,
    priority: str | None = None,
    assigned_to: UUID | None = None,
    customer_id: UUID | None = None,
    search: str | None = Query(None),
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Ticket)
    count_q = select(func.count(Ticket.id))

    # Customers see only their own tickets
    if current_user.primary_role == "customer":
        cust = await db.execute(select(Customer).where(Customer.user_id == current_user.id))
        c = cust.scalar_one_or_none()
        if c:
            query = query.where(Ticket.customer_id == c.id)
            count_q = count_q.where(Ticket.customer_id == c.id)
        else:
            return {"total": 0, "tickets": []}
    elif current_user.organization_id:
        query = query.where(Ticket.organization_id == current_user.organization_id)
        count_q = count_q.where(Ticket.organization_id == current_user.organization_id)

    if status:
        query = query.where(Ticket.status == status)
    if category:
        query = query.where(Ticket.category == category)
    if priority:
        query = query.where(Ticket.priority == priority)
    if assigned_to:
        query = query.where(Ticket.assigned_to == assigned_to)
    if customer_id and current_user.primary_role != "customer":
        query = query.where(Ticket.customer_id == customer_id)
    if search:
        pattern = f"%{search}%"
        query = query.where(
            or_(Ticket.subject.ilike(pattern), Ticket.ticket_number.ilike(pattern))
        )

    total = (await db.execute(count_q)).scalar() or 0
    result = await db.execute(query.order_by(Ticket.created_at.desc()).offset(skip).limit(limit))
    tickets = result.scalars().all()

    out = []
    for t in tickets:
        cn = None
        an = None
        cust_r = await db.execute(select(Customer.full_name).where(Customer.id == t.customer_id))
        cn = cust_r.scalar_one_or_none()
        if t.assigned_to:
            emp_r = await db.execute(select(Employee.full_name).where(Employee.id == t.assigned_to))
            an = emp_r.scalar_one_or_none()
        mc = await db.execute(select(func.count(TicketMessage.id)).where(TicketMessage.ticket_id == t.id))
        out.append(_ticket_out(t, cn, an, mc.scalar() or 0))

    return {"total": total, "tickets": out}


@router.post("/", status_code=201)
async def create_ticket(
    data: TicketCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if data.category not in TICKET_CATEGORIES:
        raise HTTPException(400, detail=f"Invalid category. Must be one of: {', '.join(TICKET_CATEGORIES)}")
    if data.priority not in TICKET_PRIORITIES:
        raise HTTPException(400, detail=f"Invalid priority. Must be one of: {', '.join(TICKET_PRIORITIES)}")

    # Resolve customer_id
    customer_id = None
    if current_user.primary_role == "customer":
        cust = await db.execute(select(Customer).where(Customer.user_id == current_user.id))
        c = cust.scalar_one_or_none()
        if c:
            customer_id = c.id
    if not customer_id:
        raise HTTPException(400, detail="Customer profile not found. Only customers can create tickets.")

    ticket = Ticket(
        ticket_number=await _gen_ticket_number(db),
        customer_id=customer_id,
        subject=data.subject,
        description=data.description,
        category=data.category,
        priority=data.priority,
        organization_id=current_user.organization_id,
    )
    db.add(ticket)
    await db.commit()
    await db.refresh(ticket)
    return _ticket_out(ticket, current_user.full_name)


@router.get("/{ticket_id}")
async def get_ticket(
    ticket_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Ticket).where(Ticket.id == ticket_id)
    if current_user.organization_id and current_user.primary_role != "customer":
        query = query.where(Ticket.organization_id == current_user.organization_id)
    result = await db.execute(query)
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(404, detail="Ticket not found")

    # Customers can only see their own tickets
    if current_user.primary_role == "customer":
        cust = await db.execute(select(Customer).where(Customer.user_id == current_user.id))
        c = cust.scalar_one_or_none()
        if not c or str(c.id) != str(ticket.customer_id):
            raise HTTPException(403, detail="Access denied")

    cn = None
    an = None
    cr = await db.execute(select(Customer.full_name).where(Customer.id == ticket.customer_id))
    cn = cr.scalar_one_or_none()
    if ticket.assigned_to:
        er = await db.execute(select(Employee.full_name).where(Employee.id == ticket.assigned_to))
        an = er.scalar_one_or_none()

    # Get messages
    msgs = await db.execute(
        select(TicketMessage).where(TicketMessage.ticket_id == ticket_id).order_by(TicketMessage.created_at)
    )
    messages = []
    for m in msgs.scalars().all():
        # Hide internal notes from customers
        if current_user.primary_role == "customer" and m.is_internal:
            continue
        author_r = await db.execute(select(User.full_name).where(User.id == m.author_id))
        messages.append({
            "id": str(m.id),
            "author_id": str(m.author_id),
            "author_name": author_r.scalar_one_or_none() or "Unknown",
            "message": m.message,
            "is_internal": m.is_internal,
            "created_at": m.created_at.isoformat() if m.created_at else None,
        })

    available_statuses = await get_ticket_statuses(db)

    return {
        **_ticket_out(ticket, cn, an, len(messages)),
        "messages": messages,
        "available_statuses": available_statuses,
    }


@router.post("/{ticket_id}/respond")
async def respond_ticket(
    ticket_id: UUID,
    data: TicketRespond,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Ticket).where(Ticket.id == ticket_id)
    if current_user.organization_id and current_user.primary_role != "customer":
        query = query.where(Ticket.organization_id == current_user.organization_id)
    result = await db.execute(query)
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(404, detail="Ticket not found")

    if current_user.primary_role == "customer":
        cust = await db.execute(select(Customer).where(Customer.user_id == current_user.id))
        c = cust.scalar_one_or_none()
        if not c or str(c.id) != str(ticket.customer_id):
            raise HTTPException(403, detail="Access denied")
        if data.is_internal:
            raise HTTPException(400, detail="Customers cannot add internal notes")

    msg = TicketMessage(
        ticket_id=ticket.id,
        author_id=current_user.id,
        message=data.message,
        is_internal=data.is_internal,
    )
    db.add(msg)

    # Reopen if customer responds to resolved/closed
    if current_user.primary_role == "customer" and ticket.status in ("resolved", "closed"):
        ticket.status = "open"

    await db.commit()
    return {"message": "Response added"}


@router.put("/{ticket_id}/status")
async def update_ticket_status(
    ticket_id: UUID,
    data: TicketStatusUpdate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("tickets:manage")),
):
    available = await get_ticket_statuses(db)
    valid_keys = [s["key"] for s in available]
    if data.status not in valid_keys:
        raise HTTPException(400, detail=f"Invalid status. Must be one of: {', '.join(valid_keys)}")
    query = select(Ticket).where(Ticket.id == ticket_id)
    if current_user.organization_id:
        query = query.where(Ticket.organization_id == current_user.organization_id)
    result = await db.execute(query)
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(404, detail="Ticket not found")
    ticket.status = data.status
    if data.status == "closed":
        ticket.closed_at = datetime.utcnow()
    await db.commit()
    return {"message": f"Ticket status updated to {data.status}"}


@router.put("/{ticket_id}/assign")
async def assign_ticket(
    ticket_id: UUID,
    data: TicketAssign,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_permission("tickets:assign")),
):
    query = select(Ticket).where(Ticket.id == ticket_id)
    if current_user.organization_id:
        query = query.where(Ticket.organization_id == current_user.organization_id)
    result = await db.execute(query)
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(404, detail="Ticket not found")
    if data.assigned_to:
        r = await db.execute(select(Employee).where(Employee.id == data.assigned_to))
        if not r.scalar_one_or_none():
            raise HTTPException(404, detail="Employee not found")
    ticket.assigned_to = data.assigned_to
    if ticket.status == "open" and data.assigned_to:
        ticket.status = "in_progress"
    await db.commit()
    return {"message": "Ticket assigned"}

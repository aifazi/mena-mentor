from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from typing import Optional
from datetime import datetime, timedelta
import csv
import io

from app.core.database import get_db
from app.core.security import require_role
from app.models.user import User
from app.models.lead import Lead
from app.models.application import Application
from app.models.customer import Customer
from app.models.invoice import Invoice
from app.models.task import Task

router = APIRouter()


@router.get("/lead-report")
async def get_lead_report(
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    query = select(Lead)
    
    if current_user.organization_id:
        query = query.where(Lead.organization_id == current_user.organization_id)

    if start_date:
        query = query.where(Lead.created_at >= start_date)
    if end_date:
        query = query.where(Lead.created_at <= end_date)
    
    result = await db.execute(query)
    leads = result.scalars().all()
    
    # Group by source
    by_source = {}
    for lead in leads:
        source = lead.source
        if source not in by_source:
            by_source[source] = {"count": 0, "converted": 0}
        by_source[source]["count"] += 1
        if lead.stage == "completed":
            by_source[source]["converted"] += 1
    
    # Group by stage
    by_stage = {}
    for lead in leads:
        stage = lead.stage
        if stage not in by_stage:
            by_stage[stage] = 0
        by_stage[stage] += 1
    
    # Calculate conversion rate
    total_leads = len(leads)
    converted_leads = len([l for l in leads if l.stage == "completed"])
    conversion_rate = (converted_leads / total_leads * 100) if total_leads > 0 else 0
    
    return {
        "total_leads": total_leads,
        "converted_leads": converted_leads,
        "conversion_rate": round(conversion_rate, 2),
        "by_source": by_source,
        "by_stage": by_stage,
    }


@router.get("/lead-report/export")
async def export_lead_report(
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    format: str = "csv",
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    query = select(Lead)

    if current_user.organization_id:
        query = query.where(Lead.organization_id == current_user.organization_id)

    if start_date:
        query = query.where(Lead.created_at >= start_date)
    if end_date:
        query = query.where(Lead.created_at <= end_date)
    
    result = await db.execute(query)
    leads = result.scalars().all()
    
    if format == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["ID", "Source", "Stage", "Score", "Created At"])
        
        for lead in leads:
            writer.writerow([
                str(lead.id),
                lead.source,
                lead.stage,
                lead.score,
                lead.created_at.isoformat(),
            ])
        
        output.seek(0)
        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=lead-report.csv"},
        )
    
    return {"leads": [{"id": str(l.id), "source": l.source, "stage": l.stage} for l in leads]}


@router.get("/revenue-report")
async def get_revenue_report(
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    query = select(Invoice).where(Invoice.status == "paid")
    if current_user.organization_id:
        query = query.where(Invoice.organization_id == current_user.organization_id)
    if start_date:
        query = query.where(Invoice.paid_at >= start_date)
    if end_date:
        query = query.where(Invoice.paid_at <= end_date)

    result = await db.execute(query)
    invoices = result.scalars().all()

    total_revenue = sum(float(inv.total) for inv in invoices)

    # By service type (via application)
    by_service_type = {}
    by_consultant = {}
    for inv in invoices:
        # Service type from application
        if inv.application_id:
            app_result = await db.execute(
                select(Application).where(Application.id == inv.application_id)
            )
            app = app_result.scalar_one_or_none()
            if app:
                st = app.service_type or "unknown"
                by_service_type[st] = by_service_type.get(st, 0) + float(inv.total)
                # Consultant from application lead
                if app.lead_id:
                    lead_result = await db.execute(select(Lead).where(Lead.id == app.lead_id))
                    lead = lead_result.scalar_one_or_none()
                    if lead and lead.assigned_to:
                        consultant_id = str(lead.assigned_to)
                        by_consultant[consultant_id] = by_consultant.get(consultant_id, 0) + float(inv.total)

    return {
        "total_revenue": total_revenue,
        "by_service_type": by_service_type,
        "by_consultant": by_consultant,
        "by_emirate": {},
    }


@router.get("/consultant-performance")
async def get_consultant_performance(
    consultant_id: Optional[str] = None,
    start_date: Optional[datetime] = None,
    end_date: Optional[datetime] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(require_role("admin", "super_admin")),
):
    user_query = select(User).where(User.role.in_(["consultant", "senior_consultant"]))
    if consultant_id:
        user_query = user_query.where(User.id == consultant_id)
    result = await db.execute(user_query)
    consultants = result.scalars().all()

    perf_list = []
    for c in consultants:
        # Applications assigned (via leads)
        lead_query = select(Lead).where(Lead.assigned_consultant_id == c.id)
        if current_user.organization_id:
            lead_query = lead_query.where(Lead.organization_id == current_user.organization_id)
        if start_date:
            lead_query = lead_query.where(Lead.created_at >= start_date)
        if end_date:
            lead_query = lead_query.where(Lead.created_at <= end_date)
        result = await db.execute(lead_query)
        leads = result.scalars().all()
        lead_ids = [l.id for l in leads]

        app_count = 0
        if lead_ids:
            result = await db.execute(
                select(func.count(Application.id))
                .where(Application.lead_id.in_(lead_ids))
            )
            app_count = result.scalar() or 0

        # Tasks assigned
        task_query = select(Task).where(Task.assigned_to == c.id)
        if start_date:
            task_query = task_query.where(Task.created_at >= start_date)
        if end_date:
            task_query = task_query.where(Task.created_at <= end_date)
        result = await db.execute(task_query)
        tasks = result.scalars().all()
        completed_tasks = sum(1 for t in tasks if t.status == "completed")

        perf_list.append({
            "consultant_id": str(c.id),
            "consultant_name": c.full_name,
            "leads_assigned": len(leads),
            "applications_created": app_count,
            "tasks_completed": completed_tasks,
            "tasks_total": len(tasks),
        })

    return {"consultants": perf_list}

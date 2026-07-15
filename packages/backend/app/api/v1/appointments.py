from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, field_serializer
from typing import Optional, List
from uuid import UUID
from datetime import datetime, date, time
import logging

import uuid as uuid_lib
from datetime import timedelta

from jose import jwt

from app.core.database import get_db
from app.core.security import get_current_user
from app.core.notifications import send_email, send_sms
from app.core.config import settings
from app.models.user import User
from app.models.customer import Customer
from app.models.appointment import Appointment

logger = logging.getLogger(__name__)
router = APIRouter()


async def _get_customer_and_user(db: AsyncSession, user_id: UUID):
    """Look up Customer + User records for notification sending."""
    result = await db.execute(select(Customer).where(Customer.user_id == user_id))
    customer = result.scalar_one_or_none()
    if not customer:
        return None, None
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    return customer, user


async def _notify_appointment_booked(db: AsyncSession, appointment, customer_id: UUID):
    """Send confirmation email and SMS to customer."""
    customer, user = await _get_customer_and_user(db, customer_id)
    if not user:
        return

    meeting_line = ""
    meeting_html = ""
    sms_extra = ""
    if appointment.meeting_url:
        meeting_line = f"\nMeeting link: {appointment.meeting_url}\n"
        meeting_html = f'<p><strong>Meeting link:</strong> <a href="{appointment.meeting_url}">{appointment.meeting_url}</a></p>'
        sms_extra = f" Join here: {appointment.meeting_url}"

    subject = "Appointment Confirmation - MENA MENTOR"
    body = (
        f"Dear {user.full_name},\n\n"
        f"Your appointment has been confirmed.\n"
        f"Date: {appointment.appointment_date}\n"
        f"Time: {appointment.start_time} - {appointment.end_time}\n"
        f"Type: {appointment.type}{meeting_line}\n"
        f"Best regards,\nMENA MENTOR Team"
    )
    html = f"""
    <h2>Appointment Confirmation</h2>
    <p>Dear {user.full_name},</p>
    <p>Your appointment has been confirmed.</p>
    <ul>
        <li><strong>Date:</strong> {appointment.appointment_date}</li>
        <li><strong>Time:</strong> {appointment.start_time} - {appointment.end_time}</li>
        <li><strong>Type:</strong> {appointment.type}</li>
    </ul>
    {meeting_html}
    <p>Best regards,<br>MENA MENTOR Team</p>
    """

    await send_email(user.email, subject, body, html)
    if user.phone:
        msg = f"Your MENA MENTOR appointment is confirmed for {appointment.appointment_date} at {appointment.start_time}.{sms_extra}"
        await send_sms(user.phone, msg)


async def _notify_appointment_rescheduled(db: AsyncSession, appointment, new_date, new_start_time, new_end_time):
    """Send reschedule notification."""
    customer, user = await _get_customer_and_user(db, appointment.customer_id)
    if not user:
        return

    subject = "Appointment Rescheduled - MENA MENTOR"
    body = (
        f"Dear {user.full_name},\n\n"
        f"Your appointment has been rescheduled.\n"
        f"New Date: {new_date}\n"
        f"New Time: {new_start_time} - {new_end_time}\n\n"
        f"Best regards,\nMENA MENTOR Team"
    )
    html = f"""
    <h2>Appointment Rescheduled</h2>
    <p>Dear {user.full_name},</p>
    <p>Your appointment has been rescheduled.</p>
    <ul>
        <li><strong>New Date:</strong> {new_date}</li>
        <li><strong>New Time:</strong> {new_start_time} - {new_end_time}</li>
    </ul>
    <p>Best regards,<br>MENA MENTOR Team</p>
    """

    await send_email(user.email, subject, body, html)
    if user.phone:
        await send_sms(user.phone, f"Your MENA MENTOR appointment has been rescheduled to {new_date} at {new_start_time}.")


async def _notify_appointment_cancelled(db: AsyncSession, appointment, reason: str = None):
    """Send cancellation notification."""
    customer, user = await _get_customer_and_user(db, appointment.customer_id)
    if not user:
        return

    reason_text = f"\nReason: {reason}" if reason else ""
    subject = "Appointment Cancelled - MENA MENTOR"
    body = (
        f"Dear {user.full_name},\n\n"
        f"Your appointment on {appointment.appointment_date} has been cancelled.{reason_text}\n\n"
        f"Best regards,\nMENA MENTOR Team"
    )
    html = f"""
    <h2>Appointment Cancelled</h2>
    <p>Dear {user.full_name},</p>
    <p>Your appointment on <strong>{appointment.appointment_date}</strong> has been cancelled.</p>
    {"<p><strong>Reason:</strong> " + reason + "</p>" if reason else ""}
    <p>Best regards,<br>MENA MENTOR Team</p>
    """

    await send_email(user.email, subject, body, html)
    if user.phone:
        await send_sms(user.phone, f"Your MENA MENTOR appointment on {appointment.appointment_date} has been cancelled.")


class AppointmentResponse(BaseModel):
    id: UUID
    consultant_id: UUID
    consultant_name: Optional[str] = None
    customer_name: Optional[str] = None
    service_type: Optional[str]
    appointment_date: date
    start_time: time
    end_time: time
    type: Optional[str]
    status: str
    notes: Optional[str] = None
    meeting_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

    @field_serializer("id")
    def serialize_id(self, v: UUID) -> str:
        return str(v)

    @field_serializer("consultant_id")
    def serialize_consultant_id(self, v: UUID) -> str:
        return str(v)

    @field_serializer("created_at")
    def serialize_created_at(self, v: datetime) -> str:
        return v.isoformat()

    @field_serializer("start_time")
    def serialize_start_time(self, v: time) -> str:
        return v.strftime("%H:%M")

    @field_serializer("end_time")
    def serialize_end_time(self, v: time) -> str:
        return v.strftime("%H:%M")

    @field_serializer("meeting_url")
    def serialize_meeting_url(self, v: Optional[str]) -> Optional[str]:
        return v


class AppointmentCreate(BaseModel):
    consultant_id: UUID
    service_type: Optional[str] = None
    appointment_date: date
    start_time: time
    end_time: time
    type: str = "video"  # video, in_person, phone
    notes: Optional[str] = None


@router.get("/", response_model=List[AppointmentResponse])
async def list_appointments(
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    consultant_id: Optional[UUID] = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Appointment)
    
    if current_user.organization_id:
        query = query.where(Appointment.organization_id == current_user.organization_id)

    if start_date:
        query = query.where(Appointment.appointment_date >= start_date)
    if end_date:
        query = query.where(Appointment.appointment_date <= end_date)
    if consultant_id:
        query = query.where(Appointment.consultant_id == consultant_id)
    
    # Consultants see only their appointments
    if current_user.role == "consultant":
        query = query.where(Appointment.consultant_id == current_user.id)
    
    query = query.order_by(Appointment.appointment_date, Appointment.start_time)
    result = await db.execute(query.offset(skip).limit(limit))
    appointments = result.scalars().all()

    enriched = []
    for apt in appointments:
        consultant_result = await db.execute(select(User).where(User.id == apt.consultant_id))
        consultant = consultant_result.scalar_one_or_none()
        consultant_name = consultant.full_name if consultant else None

        customer_name = None
        if apt.customer_id:
            cust_result = await db.execute(select(Customer).where(Customer.id == apt.customer_id))
            cust = cust_result.scalar_one_or_none()
            if cust:
                cust_user_result = await db.execute(select(User).where(User.id == cust.user_id))
                cust_user = cust_user_result.scalar_one_or_none()
                customer_name = cust_user.full_name if cust_user else None

        enriched.append({
            "id": apt.id,
            "consultant_id": apt.consultant_id,
            "consultant_name": consultant_name,
            "customer_name": customer_name,
            "service_type": apt.service_type,
            "appointment_date": apt.appointment_date,
            "start_time": apt.start_time,
            "end_time": apt.end_time,
            "type": apt.type,
            "status": apt.status,
            "notes": apt.notes,
            "meeting_url": apt.meeting_url,
            "created_at": apt.created_at,
        })

    return enriched


@router.get("/conflicts")
async def check_conflicts(
    consultant_id: UUID,
    appointment_date: date,
    start_time: time,
    end_time: time,
    exclude_id: Optional[UUID] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Appointment).where(
        Appointment.consultant_id == consultant_id,
        Appointment.appointment_date == appointment_date,
        Appointment.status.in_(["booked", "pending"]),
    )
    if current_user.organization_id:
        query = query.where(Appointment.organization_id == current_user.organization_id)
    if exclude_id:
        query = query.where(Appointment.id != exclude_id)

    result = await db.execute(query)
    existing = result.scalars().all()

    conflicts = []
    for apt in existing:
        if apt.start_time < end_time and apt.end_time > start_time:
            cust_name = None
            if apt.customer_id:
                cust_result = await db.execute(select(Customer).where(Customer.id == apt.customer_id))
                cust = cust_result.scalar_one_or_none()
                if cust:
                    cust_user_result = await db.execute(select(User).where(User.id == cust.user_id))
                    cust_user = cust_user_result.scalar_one_or_none()
                    cust_name = cust_user.full_name if cust_user else None

            conflicts.append({
                "id": str(apt.id),
                "start_time": apt.start_time.strftime("%H:%M"),
                "end_time": apt.end_time.strftime("%H:%M"),
                "service_type": apt.service_type or "",
                "customer_name": cust_name or "Unknown",
            })

    return {"has_conflict": len(conflicts) > 0, "conflicts": conflicts}


@router.post("/", response_model=AppointmentResponse)
async def create_appointment(
    data: AppointmentCreate,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    customer_id = None
    customer_name = None

    # Non-admin users need a customer record
    if current_user.role not in ("admin", "super_admin"):
        result = await db.execute(select(Customer).where(Customer.user_id == current_user.id))
        customer = result.scalar_one_or_none()
        if not customer:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Customer profile not found",
            )
        customer_id = customer.id

    meeting_url = None
    if data.type == "video":
        room_id = uuid_lib.uuid4().hex[:12]
        room_name = f"MenaMentor-{room_id}"
        jitsi_payload = {
            "context": {
                "user": {
                    "name": current_user.full_name,
                    "email": current_user.email,
                }
            },
            "aud": settings.JITSI_APP_ID,
            "iss": settings.JITSI_APP_ID,
            "sub": "meet.jitsi",
            "room": room_name,
            "exp": datetime.utcnow() + timedelta(hours=2),
        }
        jitsi_token = jwt.encode(
            jitsi_payload,
            settings.JITSI_APP_SECRET,
            algorithm="HS256",
        )
        meeting_url = f"{settings.JITSI_URL}/{room_name}?jwt={jitsi_token}"

    appointment = Appointment(
        customer_id=customer_id,
        consultant_id=data.consultant_id,
        service_type=data.service_type,
        appointment_date=data.appointment_date,
        start_time=data.start_time,
        end_time=data.end_time,
        type=data.type,
        notes=data.notes,
        meeting_url=meeting_url,
        status="booked",
        organization_id=current_user.organization_id,
    )
    db.add(appointment)
    await db.flush()

    consultant_result = await db.execute(select(User).where(User.id == data.consultant_id))
    consultant = consultant_result.scalar_one_or_none()
    consultant_name = consultant.full_name if consultant else None

    # Send notification with meeting link if video
    await _notify_appointment_booked(db, appointment, customer_id if customer_id else current_user.id)

    return {
        "id": appointment.id,
        "consultant_id": appointment.consultant_id,
        "consultant_name": consultant_name,
        "customer_name": customer_name,
        "service_type": appointment.service_type,
        "appointment_date": appointment.appointment_date,
        "start_time": appointment.start_time,
        "end_time": appointment.end_time,
        "type": appointment.type,
        "status": appointment.status,
        "notes": appointment.notes,
        "meeting_url": meeting_url,
        "created_at": appointment.created_at,
    }


@router.put("/{appointment_id}/reschedule")
async def reschedule_appointment(
    appointment_id: UUID,
    new_date: date,
    new_start_time: time,
    new_end_time: time,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Appointment).where(Appointment.id == appointment_id)
    if current_user.organization_id:
        query = query.where(Appointment.organization_id == current_user.organization_id)
    result = await db.execute(query)
    appointment = result.scalar_one_or_none()
    
    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )
    
    appointment.appointment_date = new_date
    appointment.start_time = new_start_time
    appointment.end_time = new_end_time
    appointment.updated_at = datetime.utcnow()

    await _notify_appointment_rescheduled(db, appointment, new_date, new_start_time, new_end_time)

    return {"message": "Appointment rescheduled successfully"}


@router.put("/{appointment_id}/cancel")
async def cancel_appointment(
    appointment_id: UUID,
    reason: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Appointment).where(Appointment.id == appointment_id)
    if current_user.organization_id:
        query = query.where(Appointment.organization_id == current_user.organization_id)
    result = await db.execute(query)
    appointment = result.scalar_one_or_none()
    
    if not appointment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment not found",
        )
    
    appointment.status = "cancelled"
    appointment.cancellation_reason = reason
    appointment.updated_at = datetime.utcnow()

    await _notify_appointment_cancelled(db, appointment, reason)

    return {"message": "Appointment cancelled successfully"}

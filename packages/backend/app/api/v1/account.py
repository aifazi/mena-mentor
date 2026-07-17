import hashlib
import secrets
from datetime import datetime
from uuid import UUID

import pyotp
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.csrf import generate_csrf_token
from app.core.database import get_db
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    get_password_hash,
    set_auth_cookies,
    set_csrf_cookie,
    user_token_data,
    verify_password,
)
from app.core.storage import delete_file, ensure_bucket, get_s3_client
from app.models.application import Application
from app.models.audit import AuditLog
from app.models.customer import Customer
from app.models.lead import Lead
from app.models.mfa_backup_code import MfaBackupCode
from app.models.ticket import Ticket
from app.models.user import RefreshToken, User

router = APIRouter()


# ── Schemas ──────────────────────────────────────

class SetupMFAResponse(BaseModel):
    secret: str
    provisioning_uri: str


class VerifyMFARequest(BaseModel):
    code: str


class DisableMFARequest(BaseModel):
    password: str


class SendVerifyEmailResponse(BaseModel):
    message: str


class VerifyEmailRequest(BaseModel):
    token: str
    email: str


class SessionOut(BaseModel):
    id: str
    created_at: datetime
    device_fingerprint: str | None = None


class MFAChallengeRequest(BaseModel):
    mfa_token: str
    code: str


# ── Profile ──────────────────────────────────────

class ProfileUpdateRequest(BaseModel):
    full_name: str | None = None
    username: str | None = None
    phone: str | None = None


async def _check_unique(db: AsyncSession, field: str, value: str, exclude_id: str) -> None:
    column = getattr(User, field, None)
    if not column:
        return
    result = await db.execute(select(User).where(column == value, User.id != exclude_id))
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A user with this {field} already exists.",
        )


@router.get("/profile")
async def get_profile(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Get current user profile with ticket/application/lead stats."""
    # Ticket stats
    customer_result = await db.execute(
        select(Customer).where(Customer.user_id == current_user.id)
    )
    customer = customer_result.scalar_one_or_none()
    ticket_stats = {"total": 0, "open": 0, "in_progress": 0, "resolved": 0, "closed": 0}
    recent_tickets = []
    if customer:
        tkt_result = await db.execute(
            select(Ticket).where(Ticket.customer_id == customer.id).order_by(Ticket.created_at.desc()).limit(5)
        )
        tickets = tkt_result.scalars().all()
        ticket_stats["total"] = len(tickets)
        for t in tickets:
            ticket_stats[t.status] = ticket_stats.get(t.status, 0) + 1
            recent_tickets.append({
                "id": str(t.id),
                "ticket_number": t.ticket_number,
                "subject": t.subject,
                "status": t.status,
                "priority": t.priority,
                "category": t.category,
                "created_at": t.created_at,
            })

    # Application stats
    app_stats = {"total": 0, "stages": {}}
    if customer:
        app_result = await db.execute(
            select(Application).where(Application.customer_id == customer.id)
        )
        apps = app_result.scalars().all()
        app_stats["total"] = len(apps)
        for a in apps:
            app_stats["stages"][a.current_stage] = app_stats["stages"].get(a.current_stage, 0) + 1

    # Lead stats
    lead_stats = {"total": 0, "stages": {}}
    if customer:
        lead_result = await db.execute(
            select(Lead).where(Lead.customer_id == customer.id)
        )
        leads = lead_result.scalars().all()
        lead_stats["total"] = len(leads)
        for lead in leads:
            lead_stats["stages"][lead.stage] = lead_stats["stages"].get(lead.stage, 0) + 1

    def _val(v):
        return v.isoformat() if isinstance(v, datetime) else v
    profile = {k: _val(getattr(current_user, k)) for k in ("id", "email", "full_name", "username", "phone", "avatar_url", "role", "status", "last_login", "created_at")}
    profile.update({
        "roles": current_user.role_names,
        "permissions": current_user.permissions,
        "mfa_enabled": current_user.mfa_enabled,
        "ticket_stats": ticket_stats,
        "recent_tickets": recent_tickets,
        "application_stats": app_stats,
        "lead_stats": lead_stats,
    })
    return profile


@router.put("/profile")
async def update_profile(
    data: ProfileUpdateRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Update current user profile (username, full_name, phone)."""
    updates = {}
    if data.full_name is not None:
        updates["full_name"] = data.full_name.strip()
    if data.username is not None:
        val = data.username.strip().lower()
        if not val:
            raise HTTPException(status_code=400, detail="Username cannot be empty.")
        await _check_unique(db, "username", val, str(current_user.id))
        updates["username"] = val
    if data.phone is not None:
        val = data.phone.strip()
        if val:
            await _check_unique(db, "phone", val, str(current_user.id))
        updates["phone"] = val
    for k, v in updates.items():
        setattr(current_user, k, v)
    return {"message": "Profile updated", "updated": updates}


# ── Sessions ─────────────────────────────────────

@router.get("/sessions")
async def list_sessions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(RefreshToken)
        .where(RefreshToken.user_id == current_user.id)
        .order_by(RefreshToken.created_at.desc())
    )
    sessions = result.scalars().all()
    return [
        SessionOut(
            id=str(s.id),
            created_at=s.created_at,
            device_fingerprint=s.device_fingerprint,
        )
        for s in sessions
    ]


@router.delete("/sessions/{session_id}")
async def revoke_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(RefreshToken).where(
            RefreshToken.id == session_id,
            RefreshToken.user_id == current_user.id,
        )
    )
    session = result.scalar_one_or_none()
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found.",
        )
    await db.delete(session)
    return {"message": "Session revoked."}


@router.post("/sessions/revoke-all")
async def revoke_all_sessions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(RefreshToken).where(RefreshToken.user_id == current_user.id)
    )
    for s in result.scalars().all():
        await db.delete(s)
    return {"message": "All sessions revoked."}


# ── MFA ──────────────────────────────────────────

@router.post("/mfa/setup", response_model=SetupMFAResponse)
async def setup_mfa(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate MFA secret and provisioning URI."""
    if current_user.mfa_enabled:
        raise HTTPException(status_code=400, detail="MFA is already enabled.")
    secret = pyotp.random_base32()
    uri = pyotp.totp.TOTP(secret).provisioning_uri(
        name=current_user.email, issuer_name="MENA MENTOR"
    )
    # Store encrypted secret temporarily (user must verify before enabling)
    current_user.mfa_secret = secret
    await db.commit()
    return SetupMFAResponse(secret=secret, provisioning_uri=uri)


@router.post("/mfa/verify")
async def verify_mfa(
    data: VerifyMFARequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Verify MFA code and enable MFA."""
    if not current_user.mfa_secret:
        raise HTTPException(status_code=400, detail="MFA setup not initiated.")
    totp = pyotp.TOTP(current_user.mfa_secret)
    if not totp.verify(data.code, valid_window=1):
        raise HTTPException(status_code=400, detail="Invalid MFA code.")
    current_user.mfa_enabled = True
    await db.commit()
    return {"message": "MFA enabled successfully."}


@router.post("/mfa/disable")
async def disable_mfa(
    data: DisableMFARequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Disable MFA with password confirmation."""
    if not verify_password(data.password, current_user.password_hash):
        raise HTTPException(status_code=400, detail="Incorrect password.")
    current_user.mfa_enabled = False
    current_user.mfa_secret = None
    await db.commit()
    return {"message": "MFA disabled."}


# ── Email Verification ───────────────────────────

@router.post("/email/send-verification", response_model=SendVerifyEmailResponse)
async def send_verify_email(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.email_verified:
        return SendVerifyEmailResponse(message="Email already verified.")
    token = secrets.token_urlsafe(32)
    expires = datetime.utcnow() + timedelta(hours=24)
    from app.models.email_verification import EmailVerificationToken
    db.add(EmailVerificationToken(user_id=current_user.id, token=token, expires_at=expires))
    await db.commit()
    # TODO: send email via notifications
    return SendVerifyEmailResponse(message="Verification email sent.")


@router.post("/email/verify")
async def verify_email(
    data: VerifyEmailRequest,
    db: AsyncSession = Depends(get_db),
):
    from app.models.email_verification import EmailVerificationToken
    result = await db.execute(
        select(EmailVerificationToken).where(
            EmailVerificationToken.token == data.token,
            EmailVerificationToken.email == data.email,
            EmailVerificationToken.expires_at > datetime.utcnow(),
        )
    )
    ev = result.scalar_one_or_none()
    if not ev:
        raise HTTPException(status_code=400, detail="Invalid or expired token.")
    user_result = await db.execute(select(User).where(User.id == ev.user_id))
    user = user_result.scalar_one_or_none()
    if user:
        user.email_verified = True
        await db.delete(ev)
        await db.commit()
    return {"message": "Email verified successfully."}


# ── MFA Challenge (Step-up Auth) ─────────────────

@router.post("/mfa/challenge")
async def mfa_challenge(
    data: MFAChallengeRequest,
    db: AsyncSession = Depends(get_db),
):
    """Verify MFA code from mfa_token (step-up auth)."""
    try:
        payload = decode_token(data.mfa_token)
        if payload.get("type") != "mfa":
            raise HTTPException(status_code=400, detail="Invalid token type.")
        user_id = payload.get("sub")
        result = await db.execute(select(User).where(User.id == user_id))
        user = result.scalar_one_or_none()
        if not user or not user.mfa_secret:
            raise HTTPException(status_code=400, detail="MFA not configured.")
        totp = pyotp.TOTP(user.mfa_secret)
        if not totp.verify(data.code, valid_window=1):
            raise HTTPException(status_code=400, detail="Invalid MFA code.")
        # Issue short-lived access token with mfa_verified claim
        access_token = create_access_token(
            data=user_token_data(user),
            expires_delta=timedelta(minutes=15),
        )
        refresh_token = create_refresh_token(data={"sub": str(user.id)})
        resp = JSONResponse(content={"mfa_verified": True})
        set_auth_cookies(resp, access_token, refresh_token)
        set_csrf_cookie(resp, generate_csrf_token())
        return resp
    except JWTError:
        raise HTTPException(status_code=400, detail="Invalid MFA token.")


# ── Avatar ───────────────────────────────────────

@router.post("/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if file.content_type not in ("image/jpeg", "image/png", "image/webp", "image/gif"):
        raise HTTPException(status_code=400, detail="Only JPEG, PNG, WebP, and GIF images are allowed.")
    content = await file.read()
    if len(content) > 2 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="File too large. Maximum size is 2MB.")
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in (file.filename or "") else "jpg"
    key = f"avatars/{current_user.id}/{secrets.token_hex(8)}.{ext}"
    client = get_s3_client()
    ensure_bucket()
    client.put_object(
        Bucket=settings.S3_BUCKET, Key=key, Body=content, ContentType=file.content_type,
    )
    url = f"{settings.S3_ENDPOINT}/{settings.S3_BUCKET}/{key}"
    if current_user.avatar_url:
        old_key = current_user.avatar_url.split("/amazonaws.com/")[-1] if "amazonaws.com" in (current_user.avatar_url or "") else None
        if old_key:
            try:
                delete_file(old_key)
            except Exception:
                pass
    current_user.avatar_url = url
    return {"avatar_url": url}


@router.delete("/avatar")
async def delete_avatar(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.avatar_url:
        old_key = current_user.avatar_url.split("/amazonaws.com/")[-1] if "amazonaws.com" in (current_user.avatar_url or "") else None
        if old_key:
            try:
                delete_file(old_key)
            except Exception:
                pass
        current_user.avatar_url = None
    return {"avatar_url": None}


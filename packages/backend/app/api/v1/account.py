from fastapi import APIRouter, Depends, HTTPException, status, Request, UploadFile, File
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from pydantic import BaseModel
from typing import Optional
from uuid import UUID
from datetime import datetime, timedelta
import secrets
import hashlib

import pyotp

from app.core.database import get_db
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    set_auth_cookies,
    clear_auth_cookies,
    set_csrf_cookie,
    user_token_data,
    require_role,
)
from app.models.user import User, RefreshToken
from app.models.mfa_backup_code import MfaBackupCode
from app.models.audit import AuditLog
from app.models.role import Role, user_roles
from app.models.ticket import Ticket, TicketMessage
from app.models.application import Application
from app.models.customer import Customer
from app.models.lead import Lead
from app.models.task import Task
from app.core.csrf import generate_csrf_token
from app.core.storage import upload_file, delete_file, get_s3_client, ensure_bucket
from app.core.config import settings
from sqlalchemy import select, func, or_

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
    device_fingerprint: Optional[str] = None


class MFAChallengeRequest(BaseModel):
    mfa_token: str
    code: str


# ── Profile ──────────────────────────────────────

class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    username: Optional[str] = None
    phone: Optional[str] = None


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
    """Get current user profile with ticket/application stats."""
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
        for l in leads:
            lead_stats["stages"][l.stage] = lead_stats["stages"].get(l.stage, 0) + 1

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
        updates["phone"] = val if val else None

    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update.")

    for key, val in updates.items():
        setattr(current_user, key, val)
    await db.commit()
    await db.refresh(current_user)
    return {k: getattr(current_user, k) for k in ("id", "email", "full_name", "username", "phone", "avatar_url", "role", "status")}


async def _log_auth_event(
    db: AsyncSession,
    user_id: str,
    action: str,
    detail: str = "",
) -> None:
    db.add(AuditLog(
        user_id=user_id,
        action=action,
        entity_type="auth",
        entity_id=user_id,
        new_values=detail,
    ))
    await db.flush()


def _generate_backup_codes(count: int = 8) -> list[str]:
    return [secrets.token_hex(4).upper() for _ in range(count)]


async def _store_backup_codes(db: AsyncSession, user_id: UUID, codes: list[str]) -> None:
    prehash = [hashlib.sha256(c.encode()).hexdigest() for c in codes]
    for ph in prehash:
        db.add(MfaBackupCode(
            user_id=user_id,
            code_hash=get_password_hash(ph),
        ))
    await db.flush()


# ── MFA ──────────────────────────────────────────

@router.post("/mfa/setup")
async def setup_mfa(current_user: User = Depends(get_current_user)):
    if current_user.mfa_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="MFA is already enabled. Disable it first to reconfigure.",
        )
    secret = pyotp.random_base32()
    issuer = "MENA MENTOR"
    provisioning_uri = pyotp.totp.TOTP(secret).provisioning_uri(
        name=current_user.email,
        issuer_name=issuer,
    )
    current_user.mfa_secret = secret
    return {
        "secret": secret,
        "provisioning_uri": provisioning_uri,
    }


@router.post("/mfa/verify")
async def verify_mfa(
    data: VerifyMFARequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.mfa_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="MFA is already enabled.",
        )
    if not current_user.mfa_secret:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="MFA not set up. Call POST /mfa/setup first.",
        )
    totp = pyotp.TOTP(current_user.mfa_secret)
    if not totp.verify(data.code, valid_window=1):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid verification code.",
        )
    current_user.mfa_enabled = True

    backup_codes = _generate_backup_codes()
    await _store_backup_codes(db, current_user.id, backup_codes)
    await _log_auth_event(db, str(current_user.id), "mfa_enabled", "MFA enabled with backup codes")

    return {
        "message": "MFA enabled successfully",
        "backup_codes": backup_codes,
    }


@router.post("/mfa/disable")
async def disable_mfa(
    data: DisableMFARequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if not current_user.mfa_enabled:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="MFA is not enabled.",
        )
    if not verify_password(data.password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password.",
        )
    current_user.mfa_enabled = False
    current_user.mfa_secret = None

    result = await db.execute(
        select(MfaBackupCode).where(MfaBackupCode.user_id == current_user.id)
    )
    for code in result.scalars().all():
        await db.delete(code)
    await _log_auth_event(db, str(current_user.id), "mfa_disabled", "MFA disabled")
    await db.commit()

    return {"message": "MFA disabled successfully"}


# ── MFA Login Challenge ─────────────────────────

async def _verify_backup_code(db: AsyncSession, user_id: UUID, code: str) -> bool:
    prehash = hashlib.sha256(code.encode()).hexdigest()
    result = await db.execute(
        select(MfaBackupCode).where(
            MfaBackupCode.user_id == user_id,
            MfaBackupCode.used_at == None,
        )
    )
    for row in result.scalars().all():
        if verify_password(prehash, row.code_hash):
            row.used_at = datetime.utcnow()
            await db.flush()
            return True
    return False


@router.post("/mfa/challenge")
async def mfa_challenge(
    data: MFAChallengeRequest,
    db: AsyncSession = Depends(get_db),
):
    payload = decode_token(data.mfa_token)
    if payload.get("type") != "mfa":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid MFA token.",
        )
    user_id = payload.get("sub")
    result = await db.execute(
        select(User).options(selectinload(User.roles)).where(User.id == user_id)
    )
    user = result.scalar_one_or_none()
    if not user or not user.mfa_enabled or not user.mfa_secret:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="MFA not configured for this account.",
        )

    totp = pyotp.TOTP(user.mfa_secret)
    is_valid_totp = totp.verify(data.code, valid_window=1)
    is_valid_backup = False
    if not is_valid_totp:
        is_valid_backup = await _verify_backup_code(db, user.id, data.code)

    if not is_valid_totp and not is_valid_backup:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication code.",
        )

    user.last_login = datetime.utcnow()
    access_token = create_access_token(data=user_token_data(user))
    refresh_token = create_refresh_token(data={"sub": str(user.id)})
    csrf_token_val = generate_csrf_token()
    resp = JSONResponse(content={
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.primary_role,
        "roles": user.role_names,
        "permissions": user.permissions,
        "mfa_enabled": user.mfa_enabled,
        "access_token": access_token,
    })
    set_auth_cookies(resp, access_token, refresh_token)
    set_csrf_cookie(resp, csrf_token_val)
    return resp


@router.get("/mfa/backup-codes")
async def get_backup_codes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(MfaBackupCode).where(
            MfaBackupCode.user_id == current_user.id,
        ).order_by(MfaBackupCode.created_at.desc())
    )
    codes = result.scalars().all()
    total = len(codes)
    used = sum(1 for c in codes if c.used_at is not None)
    remaining = total - used
    return {
        "total": total,
        "used": used,
        "remaining": remaining,
    }


@router.post("/mfa/backup-codes/regenerate")
async def regenerate_backup_codes(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(MfaBackupCode).where(MfaBackupCode.user_id == current_user.id)
    )
    for code in result.scalars().all():
        await db.delete(code)

    backup_codes = _generate_backup_codes()
    await _store_backup_codes(db, current_user.id, backup_codes)
    await _log_auth_event(db, str(current_user.id), "mfa_backup_codes_regenerated", "Backup codes regenerated")

    return {
        "message": "Backup codes regenerated successfully.",
        "backup_codes": backup_codes,
    }


# ── Email Verification ───────────────────────────

@router.post("/email/verify/send")
async def send_verification_email(
    current_user: User = Depends(get_current_user),
):
    if current_user.email_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email is already verified.",
        )
    token = secrets.token_urlsafe(32)
    current_user.email_verification_token = get_password_hash(token)
    verification_url = f"{current_user.email}/verify?token={token}"
    return {"message": "Verification email sent.", "token": token}


@router.post("/email/verify/confirm")
async def confirm_email(
    data: VerifyEmailRequest,
    current_user: User = Depends(get_current_user),
):
    if current_user.email_verified:
        return {"message": "Email already verified."}
    token_hash = current_user.email_verification_token
    if not token_hash or not verify_password(data.token, token_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification token.",
        )
    current_user.email_verified = True
    current_user.email_verification_token = None
    return {"message": "Email verified successfully."}


@router.post("/email/verify/public")
async def confirm_email_public(
    data: VerifyEmailRequest,
    db: AsyncSession = Depends(get_db),
):
    """Verify an email via a token from a notification link (no login required)."""
    result = await db.execute(
        select(User).where(User.email == data.email)
    )
    user = result.scalar_one_or_none()
    if not user or not user.email_verification_token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification token.",
        )
    if not verify_password(data.token, user.email_verification_token):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification token.",
        )
    if user.email_verified:
        return {"message": "Email already verified."}
    user.email_verified = True
    user.email_verification_token = None
    return {"message": "Email verified successfully."}


# ── Session Management ───────────────────────────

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

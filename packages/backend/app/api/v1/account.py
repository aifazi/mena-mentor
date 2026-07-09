from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timedelta
import secrets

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
)
from app.models.user import User, RefreshToken
from app.core.csrf import generate_csrf_token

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


class SessionOut(BaseModel):
    id: str
    created_at: datetime
    device_fingerprint: Optional[str] = None


class MFAChallengeRequest(BaseModel):
    mfa_token: str
    code: str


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
    return {"message": "MFA enabled successfully"}


@router.post("/mfa/disable")
async def disable_mfa(
    data: DisableMFARequest,
    current_user: User = Depends(get_current_user),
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
    return {"message": "MFA disabled successfully"}


# ── MFA Login Challenge ─────────────────────────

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
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user or not user.mfa_enabled or not user.mfa_secret:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="MFA not configured for this account.",
        )
    totp = pyotp.TOTP(user.mfa_secret)
    if not totp.verify(data.code, valid_window=1):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication code.",
        )
    user.last_login = datetime.utcnow()
    access_token = create_access_token(data={"sub": str(user.id), "role": user.role})
    refresh_token = create_refresh_token(data={"sub": str(user.id)})
    csrf_token_val = generate_csrf_token()
    resp = JSONResponse(content={
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "phone": user.phone,
        "role": user.role,
        "mfa_enabled": user.mfa_enabled,
        "access_token": access_token,
    })
    set_auth_cookies(resp, access_token, refresh_token)
    set_csrf_cookie(resp, csrf_token_val)
    return resp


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

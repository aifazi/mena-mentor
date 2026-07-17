import os
import hashlib
import secrets
from datetime import datetime, timedelta

# Disable rate limiting in test mode
IS_TEST = os.environ.get("PYTEST_CURRENT_TEST") is not None or os.environ.get("TESTING") == "1"
FORGOT_PASSWORD_RATE_LIMIT = "10000/minute" if IS_TEST else "3/minute"
RESET_PASSWORD_RATE_LIMIT = "10000/minute" if IS_TEST else "3/minute"
REGISTER_RATE_LIMIT = "10000/minute" if IS_TEST else "5/minute"
LOGIN_RATE_LIMIT = "10000/minute" if IS_TEST else "5/minute"

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, EmailStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import settings
from app.core.csrf import generate_csrf_token
from app.core.database import get_db
from app.core.limiter import limiter
from app.core.notifications import send_email
from app.core.security import (
    clear_auth_cookies,
    create_access_token,
    create_mfa_token,
    create_refresh_token,
    decode_token,
    get_current_user,
    get_password_hash,
    key_manager,
    set_auth_cookies,
    set_csrf_cookie,
    user_token_data,
    verify_password,
)
from app.models.audit import AuditLog
from app.models.organization import Organization
from app.models.password_reset import PasswordResetToken
from app.models.role import Role
from app.models.user import RefreshToken, User

router = APIRouter()


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    username: str | None = None
    phone: str | None = None
    device_fingerprint: str | None = None


class LoginRequest(BaseModel):
    email: str
    password: str
    remember_me: bool = False
    device_fingerprint: str | None = None


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    username: str | None = None
    phone: str | None = None
    avatar_url: str | None = None
    role: str
    roles: list[str] = []
    permissions: list[str] = []
    mfa_enabled: bool = False
    status: str = "active"
    organization_id: str | None = None
    organization_slug: str | None = None
    last_login: str | None = None
    created_at: str | None = None


class RefreshRequest(BaseModel):
    refresh_token: str | None = None


async def _log_auth_event(
    db: AsyncSession,
    user_id: str,
    action: str,
    detail: str = "",
    ip_address: str | None = None,
) -> None:
    db.add(AuditLog(
        user_id=user_id,
        action=action,
        entity_type="auth",
        entity_id=user_id,
        new_values=detail,
        ip_address=ip_address,
    ))
    await db.flush()


def _user_out(user: User) -> UserOut:
    org_slug = None
    if user.organization_id:
        org_slug = getattr(user, '_org_slug', None)
        if not org_slug and hasattr(user, 'organization') and user.organization:
            org_slug = user.organization.slug
    return UserOut(
        id=str(user.id),
        email=user.email,
        full_name=user.full_name,
        username=user.username,
        phone=user.phone,
        role=user.primary_role,
        roles=user.role_names,
        permissions=user.permissions,
        avatar_url=user.avatar_url,
        mfa_enabled=user.mfa_enabled,
        status=user.status,
        organization_id=str(user.organization_id) if user.organization_id else None,
        organization_slug=org_slug,
        last_login=user.last_login.isoformat() if user.last_login else None,
        created_at=user.created_at.isoformat() if user.created_at else None,
    )


def _auth_response(user: User, access_token: str, refresh_token: str, csrf_token: str, refresh_max_age: int | None = None, status_code: int = 200):
    body = _user_out(user).model_dump()
    body["access_token"] = access_token
    resp = JSONResponse(content=body, status_code=status_code)
    set_auth_cookies(resp, access_token, refresh_token, refresh_max_age=refresh_max_age)
    set_csrf_cookie(resp, csrf_token)
    return resp


async def _store_refresh_token(db: AsyncSession, user_id: str, raw_token: str, fingerprint: str | None) -> None:
    payload = decode_token(raw_token)
    expires_at = datetime.fromtimestamp(payload["exp"])
    # SHA-256 pre-hash to stay within bcrypt's 72-byte limit
    prehash = hashlib.sha256(raw_token.encode()).hexdigest()
    rt = RefreshToken(
        user_id=user_id,
        token_hash=get_password_hash(prehash),
        device_fingerprint=fingerprint,
        expires_at=expires_at,
    )
    db.add(rt)
    await db.flush()


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    password: str


class AcceptInviteRequest(BaseModel):
    token: str
    email: str
    password: str


@router.post("/forgot-password")
@limiter.limit(FORGOT_PASSWORD_RATE_LIMIT)
async def forgot_password(request: Request, data: ForgotPasswordRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()

    if user:
        raw_token = secrets.token_urlsafe(48)
        token_hash = hashlib.sha256(raw_token.encode()).hexdigest()
        reset = PasswordResetToken(
            user_id=user.id,
            token_hash=get_password_hash(token_hash),
            expires_at=datetime.utcnow() + timedelta(minutes=30),
        )
        db.add(reset)
        await db.flush()

        reset_link = f"{settings.FRONTEND_URL}/reset-password?token={raw_token}"
        await send_email(
            to=user.email,
            subject="Reset your password",
            body=f"Use this link to reset your password: {reset_link}\n\nThis link expires in 30 minutes.",
            html=(
                "<p>Use the button below to reset your password. This link expires in 30 minutes.</p>"
                f'<p style="text-align:center;margin:32px 0">'
                f'<a href="{reset_link}" '
                f'style="display:inline-block;padding:12px 32px;background-color:#0B6E7C;color:#fff;'
                f'text-decoration:none;border-radius:4px;font-size:16px">Reset Password</a></p>'
                f'<p style="color:#666;font-size:13px">Or copy this link: <br><code>{reset_link}</code></p>'
            ),
            db=db,
        )

    return {"message": "If an account with that email exists, a reset link has been sent."}


@router.post("/reset-password")
@limiter.limit(RESET_PASSWORD_RATE_LIMIT)
async def reset_password(request: Request, data: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    prehash = hashlib.sha256(data.token.encode()).hexdigest()
    result = await db.execute(
        select(PasswordResetToken).where(PasswordResetToken.used_at is None)
    )
    reset = None
    for row in result.scalars().all():
        if verify_password(prehash, row.token_hash):
            reset = row
            break

    if not reset:
        raise HTTPException(status_code=400, detail="Invalid or expired reset token.")

    if reset.expires_at < datetime.utcnow():
        raise HTTPException(status_code=400, detail="This reset link has expired.")

    user_result = await db.execute(select(User).where(User.id == reset.user_id))
    user = user_result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=400, detail="User not found.")

    user.password_hash = get_password_hash(data.password)
    user.failed_login_attempts = 0
    user.locked_until = None
    reset.used_at = datetime.utcnow()

    await db.execute(
        RefreshToken.__table__.delete().where(RefreshToken.user_id == user.id)
    )

    await _log_auth_event(db, str(user.id), "password_reset", "Password reset completed")
    await db.commit()

    return {"message": "Password reset successfully. You can now sign in with your new password."}


@router.post("/accept-invite")
async def accept_invite(data: AcceptInviteRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=400, detail="Invalid invite link.")

    if not user.email_verification_token:
        raise HTTPException(status_code=400, detail="This invite has already been used.")

    prehash = hashlib.sha256(data.token.encode()).hexdigest()
    if not verify_password(prehash, user.email_verification_token):
        raise HTTPException(status_code=400, detail="Invalid invite link.")

    user.password_hash = get_password_hash(data.password)
    user.email_verified = True
    user.email_verification_token = None
    await _log_auth_event(db, str(user.id), "invite_accepted", "Account activated via invite")
    await db.commit()

    return {"message": "Account activated successfully. You can now sign in."}


@router.post("/register", status_code=201)
@limiter.limit(REGISTER_RATE_LIMIT)
async def register(request: Request, data: RegisterRequest, db: AsyncSession = Depends(get_db)):
    existing = await db.execute(select(User).where(User.email == data.email))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists. Please sign in instead.",
        )

    if data.username:
        existing_user = await db.execute(select(User).where(User.username == data.username.strip().lower()))
        if existing_user.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A user with this username already exists.",
            )

    if data.phone:
        existing_phone = await db.execute(select(User).where(User.phone == data.phone.strip()))
        if existing_phone.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A user with this phone number already exists.",
            )

    user = User(
        email=data.email,
        password_hash=get_password_hash(data.password),
        full_name=data.full_name,
        username=data.username.strip().lower() if data.username else None,
        phone=data.phone.strip() if data.phone else None,
        role="customer",
    )
    user.roles = []
    db.add(user)
    await db.flush()

    role_result = await db.execute(select(Role).where(Role.name == "customer"))
    default_role = role_result.scalar_one_or_none()
    if default_role:
        user.roles = [default_role]

    await db.flush()

    access_token = create_access_token(data=user_token_data(user))
    refresh_token = create_refresh_token(data={"sub": str(user.id)})
    await _store_refresh_token(db, str(user.id), refresh_token, data.device_fingerprint)

    return _auth_response(user, access_token, refresh_token, generate_csrf_token(), refresh_max_age=None, status_code=201)


@router.post("/login")
@limiter.limit(LOGIN_RATE_LIMIT)
async def login(request: Request, data: LoginRequest, db: AsyncSession = Depends(get_db)):
    ip = request.client.host if request.client else None
    result = await db.execute(
        select(User).options(selectinload(User.roles), selectinload(User.organization))
        .where((User.email == data.email) | (User.username == data.email))
    )
    user = result.scalar_one_or_none()

    if user:
        if user.locked_until and user.locked_until > datetime.utcnow():
            remaining = int((user.locked_until - datetime.utcnow()).total_seconds())
            await _log_auth_event(db, str(user.id), "login_locked", f"Locked for {remaining}s", ip)
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Account is locked. Try again in {remaining} seconds.",
            )

    if not user or not verify_password(data.password, user.password_hash):
        if user:
            user.failed_login_attempts = (user.failed_login_attempts or 0) + 1
            if user.failed_login_attempts >= 5:
                backoff = 5 * (2 ** (user.failed_login_attempts - 5))
                user.locked_until = datetime.utcnow() + timedelta(minutes=backoff)
            await _log_auth_event(db, str(user.id), "login_failed", f"Attempt {user.failed_login_attempts}", ip)
            await db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Check your email/username and password and try again.",
        )

    user.failed_login_attempts = 0
    user.locked_until = None

    org_slug = request.headers.get("x-org-slug")
    if org_slug:
        org_result = await db.execute(
            select(Organization).where(Organization.slug == org_slug)
        )
        org = org_result.scalar_one_or_none()
        if org and user.organization_id and user.organization_id != org.id:
            if "super_admin" not in user.role_names:
                await _log_auth_event(db, str(user.id), "login_org_mismatch",
                                      f"Tried to log into org '{org_slug}' but belongs to '{user.organization_id}'", ip)
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail="You do not have access to this organization.",
                )

    if user.status != "active":
        await _log_auth_event(db, str(user.id), "login_blocked", "Account inactive", ip)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Please contact support.",
        )

    user.last_login = datetime.utcnow()

    if user.mfa_enabled:
        await _log_auth_event(db, str(user.id), "login_mfa_challenge", "MFA required", ip)
        mfa_token = create_mfa_token(data={"sub": str(user.id)})
        return JSONResponse(
            content={"mfa_required": True, "mfa_token": mfa_token},
            status_code=status.HTTP_200_OK,
        )

    await _log_auth_event(db, str(user.id), "login_success", "", ip)

    if "super_admin" in user.role_names:
        access_token = create_access_token(
            data=user_token_data(user),
            expires_delta=timedelta(minutes=settings.SUPER_ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES),
        )
    else:
        access_token = create_access_token(data=user_token_data(user))
    refresh_delta = timedelta(days=30) if data.remember_me else None
    refresh_max_age = 30 * 86400 if data.remember_me else None
    refresh_token = create_refresh_token(data={"sub": str(user.id)}, expires_delta=refresh_delta)
    await _store_refresh_token(db, str(user.id), refresh_token, data.device_fingerprint)

    return _auth_response(user, access_token, refresh_token, generate_csrf_token(), refresh_max_age=refresh_max_age)


@router.post("/refresh")
async def refresh(request: Request, db: AsyncSession = Depends(get_db)):
    raw = request.cookies.get("refresh_token")
    if not raw:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing",
        )

    payload = decode_token(raw)
    if payload.get("type") != "refresh":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token type",
        )

    result = await db.execute(
        select(User).options(selectinload(User.roles), selectinload(User.organization))
        .where(User.id == payload.get("sub"))
    )
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )

    # Refresh token rotation: validate old token exists, delete it
    prehash = hashlib.sha256(raw.encode()).hexdigest()
    old_token = await db.execute(
        select(RefreshToken).where(
            RefreshToken.user_id == user.id,
        )
    )
    existing = None
    for row in old_token.scalars().all():
        if verify_password(prehash, row.token_hash):
            existing = row
            break
    if not existing:
        # Token reuse detected — revoke all tokens for this user
        await db.execute(
            RefreshToken.__table__.delete().where(RefreshToken.user_id == user.id)
        )
        await db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or reused refresh token. All sessions revoked.",
        )
    await db.delete(existing)

    access_token = create_access_token(data=user_token_data(user))
    remember_me = payload.get("remember_me", False)
    refresh_delta = timedelta(days=30) if remember_me else None
    refresh_max_age = 30 * 86400 if remember_me else None
    new_refresh = create_refresh_token(
        data={"sub": str(user.id), "remember_me": remember_me},
        expires_delta=refresh_delta,
    )
    await _store_refresh_token(db, str(user.id), new_refresh, None)

    return _auth_response(user, access_token, new_refresh, generate_csrf_token(), refresh_max_age=refresh_max_age)


@router.post("/logout")
async def logout(current_user: User = Depends(get_current_user)):
    resp = JSONResponse(content={"message": "Logged out successfully"})
    clear_auth_cookies(resp)
    return resp


@router.get("/csrf")
async def get_csrf():
    token = generate_csrf_token()
    resp = JSONResponse(content={"csrf_token": token})
    set_csrf_cookie(resp, token)
    return resp


@router.get("/me")
async def get_me(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    from sqlalchemy.orm import selectinload
    result = await db.execute(
        select(User).options(selectinload(User.roles), selectinload(User.organization))
        .where(User.id == current_user.id)
    )
    user = result.scalar_one_or_none()
    return _user_out(user).model_dump()

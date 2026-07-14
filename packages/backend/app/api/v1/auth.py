from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime, timedelta

import hashlib
import re

from app.core.database import get_db
from app.core.config import settings
from app.services.cloudflare import cloudflare
from app.core.security import (
    verify_password,
    get_password_hash,
    create_access_token,
    create_refresh_token,
    create_mfa_token,
    decode_token,
    get_current_user,
    set_auth_cookies,
    clear_auth_cookies,
    set_csrf_cookie,
    user_token_data,
)
from app.models.user import User, RefreshToken
from app.models.organization import Organization, OrganizationModule, Module
from app.models.role import Role
from app.core.limiter import limiter
from app.core.csrf import generate_csrf_token

router = APIRouter()


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    username: Optional[str] = None
    phone: Optional[str] = None
    organization_name: Optional[str] = None
    device_fingerprint: Optional[str] = None


class LoginRequest(BaseModel):
    email: str
    password: str
    remember_me: bool = False
    device_fingerprint: Optional[str] = None


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    username: Optional[str] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    role: str
    roles: list[str] = []
    permissions: list[str] = []
    mfa_enabled: bool = False
    status: str = "active"
    organization_id: Optional[str] = None
    organization_slug: Optional[str] = None
    last_login: Optional[str] = None
    created_at: Optional[str] = None


class RefreshRequest(BaseModel):
    refresh_token: Optional[str] = None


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


def _auth_response(user: User, access_token: str, refresh_token: str, csrf_token: str, refresh_max_age: Optional[int] = None, status_code: int = 200):
    body = _user_out(user).model_dump()
    body["access_token"] = access_token
    resp = JSONResponse(content=body, status_code=status_code)
    set_auth_cookies(resp, access_token, refresh_token, refresh_max_age=refresh_max_age)
    set_csrf_cookie(resp, csrf_token)
    return resp


async def _store_refresh_token(db: AsyncSession, user_id: str, raw_token: str, fingerprint: Optional[str]) -> None:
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


@router.post("/register", status_code=201)
async def register(data: RegisterRequest, db: AsyncSession = Depends(get_db)):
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

    organization = None
    role_name = "customer"
    if data.organization_name:
        slug = data.organization_name.strip().lower().replace(" ", "-").replace("_", "-")
        slug = re.sub(r"[^a-z0-9-]", "", slug)[:100]
        if not slug:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid organization name.",
            )
        existing_org = await db.execute(select(Organization).where(Organization.slug == slug))
        if existing_org.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An organization with this name already exists.",
            )
        organization = Organization(
            name=data.organization_name.strip(),
            slug=slug,
        )
        db.add(organization)
        await db.flush()

        # Create Cloudflare DNS record for org subdomain
        cf_result = await cloudflare.create_dns_record(slug)
        if not cf_result.get("success"):
            import logging
            logging.warning(f"Cloudflare DNS creation failed for {slug}: {cf_result.get('errors')}")

        role_name = "org_admin"

    user = User(
        email=data.email,
        password_hash=get_password_hash(data.password),
        full_name=data.full_name,
        username=data.username.strip().lower() if data.username else None,
        phone=data.phone.strip() if data.phone else None,
        role=role_name,
        organization_id=organization.id if organization else None,
    )
    user.roles = []
    if organization:
        user._org_slug = slug
    db.add(user)
    await db.flush()

    # Assign role
    role_result = await db.execute(select(Role).where(Role.name == role_name))
    default_role = role_result.scalar_one_or_none()
    if default_role:
        user.roles = [default_role]

    # Enable default modules for new org
    if organization:
        module_result = await db.execute(select(Module).where(Module.is_public == True))
        public_modules = module_result.scalars().all()
        for mod in public_modules:
            om = OrganizationModule(
                organization_id=organization.id,
                module_id=mod.id,
                enabled=True,
            )
            db.add(om)

    await db.flush()

    access_token = create_access_token(data=user_token_data(user))
    refresh_token = create_refresh_token(data={"sub": str(user.id)})
    await _store_refresh_token(db, str(user.id), refresh_token, data.device_fingerprint)

    return _auth_response(user, access_token, refresh_token, generate_csrf_token(), refresh_max_age=None, status_code=201)


@router.post("/login")
@limiter.limit("5/minute")
async def login(request: Request, data: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(User).options(selectinload(User.roles), selectinload(User.organization))
        .where((User.email == data.email) | (User.username == data.email))
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Check your email/username and password and try again.",
        )

    if user.status != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Please contact support.",
        )

    user.last_login = datetime.utcnow()

    if user.mfa_enabled:
        mfa_token = create_mfa_token(data={"sub": str(user.id)})
        return JSONResponse(
            content={"mfa_required": True, "mfa_token": mfa_token},
            status_code=status.HTTP_200_OK,
        )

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

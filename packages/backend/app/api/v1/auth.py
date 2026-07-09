from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel, EmailStr
from typing import Optional
from datetime import datetime, timedelta

import hashlib

from app.core.database import get_db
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
)
from app.models.user import User, RefreshToken
from app.core.limiter import limiter
from app.core.csrf import generate_csrf_token

router = APIRouter()


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    phone: Optional[str] = None
    device_fingerprint: Optional[str] = None


class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    remember_me: bool = False
    device_fingerprint: Optional[str] = None


class UserOut(BaseModel):
    id: str
    email: str
    full_name: str
    phone: Optional[str] = None
    role: str
    mfa_enabled: bool = False


class RefreshRequest(BaseModel):
    refresh_token: Optional[str] = None


def _user_out(user: User) -> UserOut:
    return UserOut(
        id=str(user.id),
        email=user.email,
        full_name=user.full_name,
        phone=user.phone,
        role=user.role,
        mfa_enabled=user.mfa_enabled,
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

    user = User(
        email=data.email,
        password_hash=get_password_hash(data.password),
        full_name=data.full_name,
        phone=data.phone,
        role="customer",
    )
    db.add(user)
    await db.flush()

    access_token = create_access_token(data={"sub": str(user.id), "role": user.role})
    refresh_token = create_refresh_token(data={"sub": str(user.id)})
    await _store_refresh_token(db, str(user.id), refresh_token, data.device_fingerprint)

    return _auth_response(user, access_token, refresh_token, generate_csrf_token(), refresh_max_age=None, status_code=201)


@router.post("/login")
@limiter.limit("5/minute")
async def login(request: Request, data: LoginRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()

    if not user or not verify_password(data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Check your email and password and try again.",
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

    access_token = create_access_token(data={"sub": str(user.id), "role": user.role})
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

    result = await db.execute(select(User).where(User.id == payload.get("sub")))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )

    access_token = create_access_token(data={"sub": str(user.id), "role": user.role})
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
async def get_me(current_user: User = Depends(get_current_user)):
    return _user_out(current_user).model_dump()

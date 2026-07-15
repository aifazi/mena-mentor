import json
import secrets
import urllib.request
import urllib.parse
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status, Request, Query
from fastapi.responses import RedirectResponse, JSONResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.config import settings
from app.core.security import (
    create_access_token,
    create_refresh_token,
    user_token_data,
    get_password_hash,
)
from app.models.user import User
from app.models.oauth import OAuthIdentity
from app.models.role import Role, user_roles

router = APIRouter()


OAUTH_PROVIDERS = {
    "google": {
        "authorize_url": "https://accounts.google.com/o/oauth2/v2/auth",
        "token_url": "https://oauth2.googleapis.com/token",
        "userinfo_url": "https://www.googleapis.com/oauth2/v2/userinfo",
        "client_id": settings.GOOGLE_CLIENT_ID,
        "client_secret": settings.GOOGLE_CLIENT_SECRET,
        "scope": "openid email profile",
    },
    "microsoft": {
        "authorize_url": "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
        "token_url": "https://login.microsoftonline.com/common/oauth2/v2.0/token",
        "userinfo_url": "https://graph.microsoft.com/v1.0/me",
        "client_id": settings.MICROSOFT_CLIENT_ID,
        "client_secret": settings.MICROSOFT_CLIENT_SECRET,
        "scope": "openid email profile User.Read",
    },
}


@router.get("/oauth/{provider}/login")
async def oauth_login(provider: str):
    """Redirect the user to the OAuth provider's authorization page."""
    config = OAUTH_PROVIDERS.get(provider)
    if not config:
        raise HTTPException(status_code=400, detail=f"Unsupported provider: {provider}")
    if not config["client_id"]:
        raise HTTPException(status_code=501, detail=f"OAuth provider '{provider}' is not configured")

    state = secrets.token_urlsafe(32)
    redirect_uri = f"{settings.OAUTH_REDIRECT_BASE_URL}/api/v1/auth/oauth/{provider}/callback"

    params = {
        "client_id": config["client_id"],
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "scope": config["scope"],
        "state": state,
    }

    authorize_url = f"{config['authorize_url']}?{urllib.parse.urlencode(params)}"
    return RedirectResponse(url=authorize_url)


@router.get("/oauth/{provider}/callback")
async def oauth_callback(
    provider: str,
    code: str = Query(...),
    state: str = Query(""),
    db: AsyncSession = Depends(get_db),
):
    """Handle the OAuth callback from the provider."""
    config = OAUTH_PROVIDERS.get(provider)
    if not config:
        raise HTTPException(status_code=400, detail=f"Unsupported provider: {provider}")

    redirect_uri = f"{settings.OAUTH_REDIRECT_BASE_URL}/api/v1/auth/oauth/{provider}/callback"

    token_data = urllib.parse.urlencode({
        "code": code,
        "client_id": config["client_id"],
        "client_secret": config["client_secret"],
        "redirect_uri": redirect_uri,
        "grant_type": "authorization_code",
    }).encode()

    try:
        req = urllib.request.Request(
            config["token_url"],
            data=token_data,
            headers={"Content-Type": "application/x-www-form-urlencoded"},
        )
        with urllib.request.urlopen(req) as resp:
            token_response = json.loads(resp.read())
    except Exception as e:
        frontend_url = f"{settings.FRONTEND_URL}/login?error=oauth_failed"
        return RedirectResponse(url=frontend_url)

    access_token = token_response.get("access_token")
    if not access_token:
        frontend_url = f"{settings.FRONTEND_URL}/login?error=oauth_failed"
        return RedirectResponse(url=frontend_url)

    try:
        req = urllib.request.Request(
            config["userinfo_url"],
            headers={"Authorization": f"Bearer {access_token}"},
        )
        with urllib.request.urlopen(req) as resp:
            user_info = json.loads(resp.read())
    except Exception as e:
        frontend_url = f"{settings.FRONTEND_URL}/login?error=oauth_failed"
        return RedirectResponse(url=frontend_url)

    provider_user_id = str(user_info.get("id") or user_info.get("sub"))
    provider_email = user_info.get("email", "")
    provider_name = user_info.get("name", provider_email)

    if not provider_user_id:
        frontend_url = f"{settings.FRONTEND_URL}/login?error=oauth_failed"
        return RedirectResponse(url=frontend_url)

    # Find existing OAuth identity or create user
    result = await db.execute(
        select(OAuthIdentity).options(selectinload(OAuthIdentity.user).selectinload(User.roles))
        .where(OAuthIdentity.provider == provider, OAuthIdentity.provider_user_id == provider_user_id)
    )
    existing = result.scalar_one_or_none()

    if existing and existing.user:
        user = existing.user
    else:
        user_result = await db.execute(
            select(User).options(selectinload(User.roles))
            .where(User.email == provider_email)
        )
        user = user_result.scalar_one_or_none()

        if user:
            identity = OAuthIdentity(
                user_id=user.id, provider=provider,
                provider_user_id=provider_user_id, provider_email=provider_email,
            )
            db.add(identity)
        else:
            placeholder = secrets.token_urlsafe(32)
            user = User(
                email=provider_email,
                password_hash=get_password_hash(placeholder),
                full_name=provider_name,
                role="customer",
                status="active",
                email_verified=True,
            )
            db.add(user)
            await db.flush()

            role_result = await db.execute(select(Role).where(Role.name == "customer"))
            customer_role = role_result.scalar_one_or_none()
            if customer_role:
                await db.execute(user_roles.insert().values(user_id=user.id, role_id=customer_role.id))

            identity = OAuthIdentity(
                user_id=user.id, provider=provider,
                provider_user_id=provider_user_id, provider_email=provider_email,
            )
            db.add(identity)

        await db.commit()
        await db.refresh(user)

    # Generate tokens
    jwt_access = create_access_token(data=user_token_data(user))
    jwt_refresh = create_refresh_token(data={"sub": str(user.id)})

    # Redirect to frontend with tokens as query params (immediately consumed by JS)
    frontend_url = (
        f"{settings.FRONTEND_URL}/auth/callback?"
        f"access_token={jwt_access}&refresh_token={jwt_refresh}"
    )
    return RedirectResponse(url=frontend_url)

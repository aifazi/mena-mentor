import re

from fastapi import Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.models.organization import Organization


def _extract_slug(host: str) -> str | None:
    root = settings.ROOT_DOMAIN.lower()
    host = host.lower()
    if host == root or host == f"www.{root}":
        return None
    pattern = re.compile(r"^([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)\." + re.escape(root) + r"(:?\d+)?$")
    match = pattern.match(host)
    if match:
        return match.group(1)
    return None


async def resolve_org_from_host(request: Request, db: AsyncSession = Depends(get_db)) -> Organization | None:
    host = request.headers.get("host", "")
    slug = _extract_slug(host)
    if not slug:
        return None
    result = await db.execute(select(Organization).where(Organization.slug == slug))
    org = result.scalar_one_or_none()
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")
    if org.status != "active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Organization is not active")
    return org


async def get_current_org(request: Request) -> Organization | None:
    host = request.headers.get("host", "")
    slug = _extract_slug(host)
    if not slug:
        return None
    org = getattr(request.state, "_current_org", None)
    return org


class OrgContextMiddleware:
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        headers_dict = {k.decode().lower(): v.decode() for k, v in scope.get("headers", [])}
        host = headers_dict.get("host", "")
        slug = _extract_slug(host)

        async def send_wrapper(message):
            await send(message)

        if slug:
            scope["state"] = {**(scope.get("state") or {}), "org_slug": slug, "is_org_subdomain": True}
        else:
            scope["state"] = {**(scope.get("state") or {}), "org_slug": None, "is_org_subdomain": False}

        await self.app(scope, receive, send_wrapper)

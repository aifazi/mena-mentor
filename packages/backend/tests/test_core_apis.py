import pytest
from httpx import AsyncClient
from uuid import uuid4
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.models.user import User
from app.models.organization import Organization
from app.models.role import Role
from app.models.audit import AuditLog
from app.core.security import get_password_hash


class TestHealth:
    @pytest.mark.asyncio
    async def test_health_check(self, client: AsyncClient):
        resp = await client.get("/health")
        assert resp.status_code == 200
        body = resp.json()
        assert body["status"] in ("healthy", "degraded")
        assert "checks" in body


class TestOrganizations:
    @pytest.mark.asyncio
    async def test_create_organization(self, admin_client: AsyncClient):
        # Preserve Authorization header, just update CSRF
        csrf_token = await _fresh_csrf(admin_client)
        if csrf_token:
            admin_client.headers["X-CSRF-Token"] = csrf_token
        resp = await admin_client.post(
            "/api/v1/admin/organizations",
            json={
                "name": "Test Org",
                "slug": f"test-org-{uuid4().hex[:8]}",
                "email": "org@example.com",
                "phone": "+971501234567",
                "address": "Dubai, UAE",
            },
        )
        assert resp.status_code in (200, 201)
        body = resp.json()
        assert body["name"] == "Test Org"
        assert "id" in body

    @pytest.mark.asyncio
    async def test_list_organizations(self, admin_client: AsyncClient):
        csrf_token = await _fresh_csrf(admin_client)
        admin_client.headers["X-CSRF-Token"] = csrf_token
        resp = await admin_client.get("/api/v1/admin/organizations")
        assert resp.status_code == 200
        body = resp.json()
        assert "organizations" in body

    @pytest.mark.asyncio
    async def test_get_organization(self, admin_client: AsyncClient, db_session: AsyncSession):
        org = Organization(name="Test Org", slug=f"test-{uuid4().hex[:8]}")
        db_session.add(org)
        await db_session.flush()
        csrf_token = await _fresh_csrf(admin_client)
        admin_client.headers["X-CSRF-Token"] = csrf_token
        resp = await admin_client.get(f"/api/v1/admin/organizations/{org.id}")
        assert resp.status_code == 200
        assert resp.json()["name"] == "Test Org"


class TestUsers:
    @pytest.mark.asyncio
    async def test_list_users(self, admin_client: AsyncClient):
        csrf_token = await _fresh_csrf(admin_client)
        admin_client.headers["X-CSRF-Token"] = csrf_token
        resp = await admin_client.get("/api/v1/admin/users")
        assert resp.status_code == 200
        body = resp.json()
        assert "users" in body

    @pytest.mark.asyncio
    async def test_get_user_profile(self, admin_client: AsyncClient, registered_user: dict):
        user_id = registered_user["id"]
        csrf_token = await _fresh_csrf(admin_client)
        admin_client.headers["X-CSRF-Token"] = csrf_token
        resp = await admin_client.get(f"/api/v1/admin/users/{user_id}/profile")
        assert resp.status_code == 200
        body = resp.json()
        assert body["email"] == registered_user["_email"]


class TestAuditLogs:
    @pytest.mark.asyncio
    async def test_list_audit_logs(self, admin_client: AsyncClient):
        csrf_token = await _fresh_csrf(admin_client)
        admin_client.headers["X-CSRF-Token"] = csrf_token
        resp = await admin_client.get("/api/v1/admin/audit-logs")
        assert resp.status_code == 200
        body = resp.json()
        assert isinstance(body, list)


# Helper function
async def _fresh_csrf(client: AsyncClient) -> str:
    resp = await client.get("/api/v1/auth/csrf")
    resp.raise_for_status()
    token = client.cookies.get("csrf_token") or resp.json().get("csrf_token")
    return token if token else ""
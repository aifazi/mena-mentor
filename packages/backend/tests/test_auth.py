import pytest
from httpx import AsyncClient


class TestCsrf:
    @pytest.mark.asyncio
    async def test_get_csrf(self, client: AsyncClient):
        resp = await client.get("/api/v1/auth/csrf")
        assert resp.status_code == 200
        body = resp.json()
        assert "csrf_token" in body
        assert client.cookies.get("csrf_token") is not None


class TestRegister:
    @pytest.mark.asyncio
    async def test_register_success(self, client: AsyncClient):
        csrf = await client.get("/api/v1/auth/csrf")
        headers = {"X-CSRF-Token": client.cookies.get("csrf_token")}

        resp = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "newuser@example.com",
                "password": "StrongPass123!",
                "full_name": "New User",
            },
            headers=headers,
        )
        assert resp.status_code == 201
        body = resp.json()
        assert body["email"] == "newuser@example.com"
        assert body["full_name"] == "New User"
        assert body["role"] == "customer"
        assert "access_token" in body
        assert client.cookies.get("access_token") is not None
        assert client.cookies.get("csrf_token") is not None

    @pytest.mark.asyncio
    async def test_register_duplicate_email(self, client: AsyncClient):
        csrf = await client.get("/api/v1/auth/csrf")
        headers = {"X-CSRF-Token": client.cookies.get("csrf_token")}

        user = {
            "email": "dupe@example.com",
            "password": "StrongPass123!",
            "full_name": "Duplicate",
        }
        resp1 = await client.post("/api/v1/auth/register", json=user, headers=headers)
        assert resp1.status_code == 201

        csrf2 = await client.get("/api/v1/auth/csrf")
        headers["X-CSRF-Token"] = client.cookies.get("csrf_token")
        resp2 = await client.post("/api/v1/auth/register", json=user, headers=headers)
        assert resp2.status_code == 409
        assert "already exists" in resp2.json()["detail"].lower()

    @pytest.mark.asyncio
    async def test_register_missing_fields(self, client: AsyncClient):
        csrf = await client.get("/api/v1/auth/csrf")
        headers = {"X-CSRF-Token": client.cookies.get("csrf_token")}

        resp = await client.post(
            "/api/v1/auth/register",
            json={"email": "incomplete@example.com"},
            headers=headers,
        )
        assert resp.status_code == 422


class TestLogin:
    @pytest.mark.asyncio
    async def test_login_success(self, client: AsyncClient, registered_user: dict):
        csrf = await client.get("/api/v1/auth/csrf")
        headers = {"X-CSRF-Token": client.cookies.get("csrf_token")}

        resp = await client.post(
            "/api/v1/auth/login",
            json={
                "email": registered_user["_email"],
                "password": registered_user["_password"],
            },
            headers=headers,
        )
        assert resp.status_code == 200
        body = resp.json()
        assert "access_token" in body
        assert body["role"] == "customer"

    @pytest.mark.asyncio
    async def test_login_wrong_password(self, client: AsyncClient, registered_user: dict):
        csrf = await client.get("/api/v1/auth/csrf")
        headers = {"X-CSRF-Token": client.cookies.get("csrf_token")}

        resp = await client.post(
            "/api/v1/auth/login",
            json={
                "email": registered_user["_email"],
                "password": "wrongpassword",
            },
            headers=headers,
        )
        assert resp.status_code == 401
        assert "check" in resp.json()["detail"].lower()

    @pytest.mark.asyncio
    async def test_login_nonexistent_user(self, client: AsyncClient):
        csrf = await client.get("/api/v1/auth/csrf")
        headers = {"X-CSRF-Token": client.cookies.get("csrf_token")}

        resp = await client.post(
            "/api/v1/auth/login",
            json={"email": "nobody@example.com", "password": "SomePass123!"},
            headers=headers,
        )
        assert resp.status_code == 401


class TestMe:
    @pytest.mark.asyncio
    async def test_get_me_authenticated(self, client: AsyncClient, registered_user: dict):
        token = registered_user["access_token"]
        client.headers.update({"Authorization": f"Bearer {token}"})
        resp = await client.get("/api/v1/auth/me")
        assert resp.status_code == 200
        body = resp.json()
        assert body["email"] == registered_user["_email"]
        assert body["role"] == "customer"

    @pytest.mark.asyncio
    async def test_get_me_unauthenticated(self, client: AsyncClient):
        resp = await client.get("/api/v1/auth/me")
        assert resp.status_code == 401


class TestRefresh:
    @pytest.mark.asyncio
    async def test_refresh_token(self, client: AsyncClient, registered_user: dict):
        token = registered_user["access_token"]
        client.headers.update({"Authorization": f"Bearer {token}"})

        csrf = await client.get("/api/v1/auth/csrf")
        headers = {"X-CSRF-Token": client.cookies.get("csrf_token")}
        refresh = await client.post("/api/v1/auth/refresh", headers=headers)
        assert refresh.status_code == 200
        body = refresh.json()
        assert "access_token" in body

    @pytest.mark.asyncio
    async def test_refresh_without_cookie(self, client: AsyncClient):
        csrf = await client.get("/api/v1/auth/csrf")
        headers = {"X-CSRF-Token": client.cookies.get("csrf_token")}

        resp = await client.post("/api/v1/auth/refresh", headers=headers)
        assert resp.status_code == 401
        assert "missing" in resp.json()["detail"].lower()


class TestLogout:
    @pytest.mark.asyncio
    async def test_logout(self, client: AsyncClient, registered_user: dict):
        token = registered_user["access_token"]
        client.headers.update({"Authorization": f"Bearer {token}"})
        resp = await client.post("/api/v1/auth/logout")
        assert resp.status_code == 200
        assert resp.json()["message"] == "Logged out successfully"

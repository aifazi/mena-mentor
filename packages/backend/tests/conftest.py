import asyncio
import os
import sys
import uuid

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

os.environ.setdefault("SECRET_KEY", "test-secret-key-32-chars-long-enough!!")
os.environ.setdefault("REDIS_URL", "redis://localhost:6380")


def _db_url() -> str:
    return os.environ.get(
        "DATABASE_URL",
        "postgresql+asyncpg://postgres:postgres@localhost:5433/mena_mentor",
    )


@pytest_asyncio.fixture(scope="session", loop_scope="session")
async def engine():
    url = _db_url()
    e = create_async_engine(url, echo=False, pool_pre_ping=True)

    async with e.begin() as conn:
        await conn.run_sync(lambda c: c.execute(text("CREATE EXTENSION IF NOT EXISTS pgcrypto")))

    import app.models  # noqa: F401 — loads all models into Base.metadata
    from app.core.database import Base

    async with e.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    yield e

    await e.dispose()


@pytest_asyncio.fixture(loop_scope="session")
async def db_session(engine):
    factory = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    async with factory() as session:
        try:
            yield session
        finally:
            await session.rollback()


@pytest_asyncio.fixture(loop_scope="session")
async def client(db_session):
    # Remove SlowAPIMiddleware (uses BaseHTTPMiddleware which creates anyio
    # task groups, causing "Future attached to a different loop" on Windows
    # when asyncpg connections are used inside the middleware chain).
    from slowapi.middleware import SlowAPIMiddleware

    from app.core.database import get_db
    from app.main import app
    _original_mw = list(app.user_middleware)
    app.user_middleware = [
        m for m in app.user_middleware if m.cls is not SlowAPIMiddleware
    ]
    app.middleware_stack = None

    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac

    app.dependency_overrides.clear()
    app.user_middleware = _original_mw
    app.middleware_stack = None


def _unique_email(prefix: str = "test") -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8]}@example.com"


def _csrf_token(client: AsyncClient) -> str | None:
    return client.cookies.get("csrf_token")


async def _fresh_csrf(client: AsyncClient) -> dict:
    resp = await client.get("/api/v1/auth/csrf")
    resp.raise_for_status()
    token = _csrf_token(client) or resp.json().get("csrf_token")
    return {"X-CSRF-Token": token} if token else {}


@pytest_asyncio.fixture(loop_scope="session")
async def registered_user(client: AsyncClient) -> dict:
    headers = await _fresh_csrf(client)
    user_data = {
        "email": _unique_email("test"),
        "password": "TestPass123!",
        "full_name": "Test User",
    }
    resp = await client.post("/api/v1/auth/register", json=user_data, headers=headers)
    assert resp.status_code == 201
    data = resp.json()
    token = _csrf_token(client)
    data["csrf_headers"] = {"X-CSRF-Token": token} if token else {}
    data["_email"] = user_data["email"]
    data["_password"] = user_data["password"]
    return data


@pytest_asyncio.fixture(loop_scope="session")
async def auth_client(client: AsyncClient, registered_user: dict) -> AsyncClient:
    client.headers.update(registered_user["csrf_headers"])
    return client


@pytest_asyncio.fixture(loop_scope="session")
async def admin_user(client: AsyncClient, db_session: AsyncSession) -> dict:
    """Create a super_admin user for testing admin endpoints."""
    from app.core.security import get_password_hash
    from app.models.role import Role
    from app.models.user import User
    
    # Create super_admin role if not exists
    role_result = await db_session.execute(select(Role).where(Role.name == "super_admin").limit(1))
    super_admin_role = role_result.scalar_one_or_none()
    if not super_admin_role:
        super_admin_role = Role(
            name="super_admin", 
            display_name="Super Admin",
            description="Super admin", 
            permissions=[],
            is_system=True
        )
        db_session.add(super_admin_role)
        await db_session.flush()
    
    admin_email = _unique_email("admin")
    admin = User(
        email=admin_email,
        password_hash=get_password_hash("AdminPass123!"),
        full_name="Admin User",
        role="super_admin",
        roles=[super_admin_role],
        mfa_enabled=False,  # Disable MFA for testing
        status="active",
    )
    db_session.add(admin)
    await db_session.commit()
    await db_session.refresh(admin)
    
    # Login and get tokens
    headers = await _fresh_csrf(client)
    resp = await client.post(
        "/api/v1/auth/login",
        json={"email": admin_email, "password": "AdminPass123!"},
        headers=headers,
    )
    assert resp.status_code == 200
    data = resp.json()
    token = _csrf_token(client)
    data["csrf_headers"] = {"X-CSRF-Token": token} if token else {}
    data["_email"] = admin_email
    data["_password"] = "AdminPass123!"
    return data


@pytest_asyncio.fixture(loop_scope="session")
async def admin_client(client: AsyncClient, admin_user: dict) -> AsyncClient:
    client.headers.update(admin_user["csrf_headers"])
    if "access_token" in admin_user:
        client.headers.update({"Authorization": f"Bearer {admin_user['access_token']}"})
    return client

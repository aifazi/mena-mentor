import asyncio
import os
import sys
import uuid

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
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
    from app.core.database import get_db
    from app.main import app

    # Remove SlowAPIMiddleware (uses BaseHTTPMiddleware which creates anyio
    # task groups, causing "Future attached to a different loop" on Windows
    # when asyncpg connections are used inside the middleware chain).
    from slowapi.middleware import SlowAPIMiddleware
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


TEST_USER = {
    "email": f"test-{uuid.uuid4().hex[:8]}@example.com",
    "password": "TestPass123!",
    "full_name": "Test User",
}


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
    resp = await client.post("/api/v1/auth/register", json=TEST_USER, headers=headers)
    assert resp.status_code == 201
    data = resp.json()
    token = _csrf_token(client)
    data["csrf_headers"] = {"X-CSRF-Token": token} if token else {}
    data["_email"] = TEST_USER["email"]
    data["_password"] = TEST_USER["password"]
    return data


@pytest_asyncio.fixture(loop_scope="session")
async def auth_client(client: AsyncClient, registered_user: dict) -> AsyncClient:
    client.headers.update(registered_user["csrf_headers"])
    return client

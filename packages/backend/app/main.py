from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.middleware import SlowAPIMiddleware
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine
import redis.asyncio as redis

from app.api.v1 import (
    account,
    accounting,
    admin,
    applications,
    appointments,
    auth,
    customers,
    customization,
    documents,
    email_log,
    employees,
    forms,
    leads,
    leaves,
    messages,
    newsletter,
    notifications,
    oauth,
    organizations,
    reports,
    services,
    tasks,
    teams,
    tickets,
    wizard,
)
from app.api.v1 import requests as company_requests
from app.core.config import settings
from app.core.limiter import limiter
from app.core.logging import get_logger, setup_logging
from app.core.middleware import CSRFMiddleware, RequestIDMiddleware, RequestSizeLimitMiddleware, SecurityHeadersMiddleware, TimingMiddleware
from app.core.org_context import OrgContextMiddleware


# Initialize structured logging
setup_logging()

logger = get_logger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield


app = FastAPI(
    title="MENA MENTOR API",
    description="API for MENA MENTOR - business formation, compliance, and consultancy services",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs" if settings.ENVIRONMENT != "production" else None,
    redoc_url="/redoc" if settings.ENVIRONMENT != "production" else None,
)

app.state.limiter = limiter
app.add_exception_handler(429, _rate_limit_exceeded_handler)

# Request ID (for tracing)
app.add_middleware(RequestIDMiddleware)

# Request size limit
app.add_middleware(RequestSizeLimitMiddleware)

# Timing header
app.add_middleware(TimingMiddleware)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=settings.CORS_ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=[
        "Authorization",
        "Content-Type",
        "X-CSRF-Token",
        "X-Org-Slug",
        "Accept",
        "Accept-Language",
    ],
    expose_headers=["Set-Cookie", "X-Process-Time"],
)

# Rate Limiting
app.add_middleware(SlowAPIMiddleware)

# CSRF Protection
app.add_middleware(CSRFMiddleware)

# Security Headers
app.add_middleware(SecurityHeadersMiddleware)

# Org Context (subdomain-based multi-tenancy)
app.add_middleware(OrgContextMiddleware)

# API Routes
app.include_router(auth.router, prefix="/api/v1/auth", tags=["Authentication"])
app.include_router(account.router, prefix="/api/v1/auth", tags=["Account"])
app.include_router(customers.router, prefix="/api/v1/customers", tags=["Customers"])
app.include_router(applications.router, prefix="/api/v1/applications", tags=["Applications"])
app.include_router(documents.router, prefix="/api/v1/documents", tags=["Documents"])
app.include_router(appointments.router, prefix="/api/v1/appointments", tags=["Appointments"])
app.include_router(messages.router, prefix="/api/v1/messages", tags=["Messages"])
app.include_router(leads.router, prefix="/api/v1/leads", tags=["Leads"])
app.include_router(tasks.router, prefix="/api/v1/tasks", tags=["Tasks"])
app.include_router(services.router, prefix="/api/v1/services", tags=["Services"])
app.include_router(wizard.router, prefix="/api/v1/wizard", tags=["Wizard"])
app.include_router(notifications.router, prefix="/api/v1/notifications", tags=["Notifications"])
app.include_router(admin.router, prefix="/api/v1/admin", tags=["Admin"])
app.include_router(reports.router, prefix="/api/v1/reports", tags=["Reports"])
app.include_router(email_log.router, prefix="/api/v1/email-logs", tags=["Email Logs"])
app.include_router(newsletter.router, prefix="/api/v1/newsletter", tags=["Newsletter"])
app.include_router(employees.router, prefix="/api/v1/admin", tags=["Employees"])
app.include_router(teams.router, prefix="/api/v1/admin", tags=["Teams"])
app.include_router(tickets.router, prefix="/api/v1/tickets", tags=["Tickets"])
app.include_router(organizations.router, prefix="/api/v1/organizations", tags=["Organizations"])
app.include_router(leaves.router, prefix="/api/v1/leaves", tags=["Leave Management"])
app.include_router(company_requests.router, prefix="/api/v1/requests", tags=["Company Requests"])
app.include_router(forms.router, prefix="/api/v1/forms", tags=["Form Builder"])
app.include_router(oauth.router, prefix="/api/v1/auth", tags=["OAuth"])
app.include_router(customization.router, prefix="/api/v1/admin", tags=["Customization"])
app.include_router(accounting.router, prefix="/api/v1/accounting", tags=["Accounting"])


@app.get("/health")
async def health_check():
    checks = {}
    overall = "healthy"

    # Check database
    try:
        engine = create_async_engine(settings.DATABASE_URL, pool_pre_ping=True)
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        await engine.dispose()
        checks["database"] = "ok"
    except Exception as e:
        checks["database"] = f"error: {e}"
        overall = "degraded"

    # Check Redis
    try:
        redis_client = redis.from_url(settings.REDIS_URL, socket_connect_timeout=2, socket_timeout=2)
        await redis_client.ping()
        await redis_client.close()
        checks["redis"] = "ok"
    except Exception as e:
        checks["redis"] = f"error: {e}"
        overall = "degraded"

    return {"status": overall, "environment": settings.ENVIRONMENT, "checks": checks}

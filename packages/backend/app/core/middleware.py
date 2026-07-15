import secrets
import time
from starlette.types import ASGIApp, Receive, Scope, Send
from starlette.responses import JSONResponse

from app.core.csrf import CSRF_HEADER_NAME
from app.core.config import settings


class SecurityHeadersMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.append((b"x-content-type-options", b"nosniff"))
                headers.append((b"x-frame-options", b"DENY"))
                headers.append((b"x-xss-protection", b"1; mode=block"))
                headers.append((b"strict-transport-security", b"max-age=31536000; includeSubDomains"))
                headers.append((b"content-security-policy", b"default-src 'self'"))
                headers.append((b"referrer-policy", b"strict-origin-when-cross-origin"))
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_wrapper)


class TimingMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        start_time = time.time()

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.append(
                    (b"x-process-time", str(time.time() - start_time).encode())
                )
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_wrapper)


class CSRFMiddleware:
    EXCLUDED_PREFIXES = {
        "/api/v1/auth/login",
        "/api/v1/auth/register",
        "/api/v1/auth/refresh",
        "/api/v1/auth/csrf",
        "/api/v1/auth/forgot-password",
        "/api/v1/auth/reset-password",
        "/api/v1/auth/accept-invite",
        "/api/v1/auth/mfa/",
        "/api/v1/auth/email/",
        "/api/v1/newsletter/subscribe",
        "/api/v1/newsletter/unsubscribe",
        "/api/v1/wizard/",
        "/api/v1/auth/oauth/",
        "/health",
    }

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        method = scope.get("method", "GET")
        if method in ("GET", "HEAD", "OPTIONS", "TRACE"):
            await self.app(scope, receive, send)
            return

        headers_dict = {
            name.lower(): value
            for name, value in scope.get("headers", [])
        }

        auth = headers_dict.get(b"authorization", b"").decode()
        if auth.startswith("Bearer "):
            await self.app(scope, receive, send)
            return

        path = scope.get("path", "").rstrip("/")
        for prefix in self.EXCLUDED_PREFIXES:
            if prefix.endswith("/") and path.startswith(prefix.rstrip("/")):
                await self.app(scope, receive, send)
                return
            if path == prefix:
                await self.app(scope, receive, send)
                return

        cookie_header = headers_dict.get(b"cookie", b"").decode()
        cookies = {}
        for item in cookie_header.split(";"):
            item = item.strip()
            if "=" in item:
                key, value = item.split("=", 1)
                cookies[key.strip()] = value.strip()

        cookie_token = cookies.get(settings.CSRF_COOKIE_NAME)
        header_token = headers_dict.get(
            CSRF_HEADER_NAME.encode().lower(), b""
        ).decode()

        if not cookie_token or not header_token:
            response = JSONResponse(
                status_code=403,
                content={"detail": "CSRF token missing"},
            )
            await response(scope, receive, send)
            return

        if not secrets.compare_digest(cookie_token, header_token):
            response = JSONResponse(
                status_code=403,
                content={"detail": "CSRF token mismatch"},
            )
            await response(scope, receive, send)
            return

        await self.app(scope, receive, send)

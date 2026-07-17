import secrets
import time
import uuid

from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Receive, Scope, Send

from app.core.config import settings
from app.core.csrf import CSRF_HEADER_NAME


class SecurityHeadersMiddleware:
    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        # Generate CSP nonce for this request
        nonce = secrets.token_urlsafe(16)
        scope.setdefault("state", {})["csp_nonce"] = nonce

        csp_policy = (
            "default-src 'self'; "
            "script-src 'self' 'nonce-{nonce}' 'strict-dynamic'; "
            "style-src 'self' 'nonce-{nonce}'; "
            "img-src 'self' data: https:; "
            "font-src 'self' data:; "
            "connect-src 'self' https://*.supabase.co wss://*.supabase.co; "
            "frame-ancestors 'none'; "
            "form-action 'self'; "
            "base-uri 'self'; "
            "object-src 'none'"
        ).format(nonce=nonce)

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.append((b"x-content-type-options", b"nosniff"))
                headers.append((b"x-frame-options", b"DENY"))
                headers.append((b"x-xss-protection", b"1; mode=block"))
                headers.append(
                    (b"strict-transport-security", b"max-age=31536000; includeSubDomains")
                )
                headers.append((b"content-security-policy", csp_policy.encode()))
                headers.append(
                    (b"referrer-policy", b"strict-origin-when-cross-origin")
                )
                headers.append((b"permissions-policy", b"camera=(), microphone=(), geolocation=()"))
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


class RequestIDMiddleware:
    """Adds correlation ID to request state and response headers."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request_id = scope.get("headers", [])
        request_id = next(
            (
                v.decode()
                for k, v in request_id
                if k.decode().lower() == "x-request-id"
            ),
            None,
        )
        if not request_id:
            request_id = uuid.uuid4().hex[:16]

        scope.setdefault("state", {})["request_id"] = request_id

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.append((b"x-request-id", request_id.encode()))
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_wrapper)


class RequestSizeLimitMiddleware:
    """Limits request body size to prevent DoS."""

    def __init__(self, app: ASGIApp, max_size: int = 10 * 1024 * 1024) -> None:  # 10MB
        self.app = app
        self.max_size = max_size

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        received_size = 0

        async def receive_wrapper():
            nonlocal received_size
            message = await receive()
            if message["type"] == "http.request":
                body = message.get("body", b"")
                received_size += len(body)
                if received_size > self.max_size:
                    response = JSONResponse(
                        status_code=413,
                        content={"detail": "Request entity too large"},
                    )
                    await response(scope, receive, send)
                    return
            return message

        await self.app(scope, receive_wrapper, send)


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

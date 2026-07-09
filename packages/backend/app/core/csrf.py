import secrets
from typing import Optional
from fastapi import Request, HTTPException, status

CSRF_HEADER_NAME = "X-CSRF-Token"

def generate_csrf_token() -> str:
    return secrets.token_hex(32)


def validate_csrf(request: Request) -> None:
    if request.method in ("GET", "HEAD", "OPTIONS", "TRACE"):
        return

    path = request.url.path
    if path in ("/api/v1/auth/login", "/api/v1/auth/register", "/api/v1/auth/csrf"):
        return

    cookie_token = request.cookies.get("csrf_token")
    header_token = request.headers.get(CSRF_HEADER_NAME)

    if not cookie_token or not header_token:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF token missing",
        )

    if not secrets.compare_digest(cookie_token, header_token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CSRF token mismatch",
        )

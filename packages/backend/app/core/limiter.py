import os
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.core.config import settings


def _client_ip(request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return get_remote_address(request)


# Disable rate limiting in test environment
IS_TEST = os.environ.get("PYTEST_CURRENT_TEST") is not None or os.environ.get("TESTING") == "1"

storage_uri = "memory://"
if not IS_TEST and settings.REDIS_URL and "localhost" not in settings.REDIS_URL:
    storage_uri = settings.REDIS_URL

# Use very high limits in test mode to avoid false positives
default_limits = ["100/minute"] if not IS_TEST else ["10000/minute"]

limiter = Limiter(
    key_func=_client_ip,
    default_limits=default_limits,
    storage_uri=storage_uri,
)

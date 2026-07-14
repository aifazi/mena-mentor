from slowapi import Limiter
from slowapi.util import get_remote_address
from app.core.config import settings

def _client_ip(request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return get_remote_address(request)

storage_uri = "memory://"
if settings.REDIS_URL and "localhost" not in settings.REDIS_URL:
    storage_uri = settings.REDIS_URL

limiter = Limiter(
    key_func=_client_ip,
    default_limits=["100/minute"],
    storage_uri=storage_uri,
)

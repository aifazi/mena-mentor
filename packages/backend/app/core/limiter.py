from slowapi import Limiter
from slowapi.util import get_remote_address
from app.core.config import settings

def _client_ip(request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return get_remote_address(request)

limiter = Limiter(
    key_func=_client_ip,
    default_limits=["100/minute"],
    storage_uri=settings.REDIS_URL.replace("redis://", "redis://") + "/1",
)

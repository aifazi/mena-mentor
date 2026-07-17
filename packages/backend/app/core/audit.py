from datetime import datetime
from typing import Any
from uuid import UUID

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit import AuditLog
import json


class AuditLogger:
    """Centralized audit logging for security-sensitive operations."""

    def __init__(self, db: AsyncSession, request: Request | None = None):
        self.db = db
        self.request = request

    def _get_ip(self) -> str | None:
        if self.request:
            forwarded = self.request.headers.get("X-Forwarded-For")
            if forwarded:
                return forwarded.split(",")[0].strip()
            return self.request.client.host if self.request.client else None
        return None

    def _get_user_agent(self) -> str | None:
        if self.request:
            return self.request.headers.get("User-Agent")
        return None

    def _json_dumps(self, value: dict[str, Any] | list | None) -> str | None:
        if value is None:
            return None
        return json.dumps(value, default=str)

    async def log(
        self,
        action: str,
        entity_type: str,
        entity_id: UUID | str | None,
        user_id: UUID | str | None = None,
        old_values: dict[str, Any] | None = None,
        new_values: dict[str, Any] | None = None,
        description: str | None = None,
    ) -> AuditLog:
        """Log an audit event."""
        audit = AuditLog(
            user_id=user_id,
            action=action,
            entity_type=entity_type,
            entity_id=entity_id,
            old_values=self._json_dumps(old_values),
            new_values=self._json_dumps(new_values),
            ip_address=self._get_ip(),
            user_agent=self._get_user_agent(),
        )
        self.db.add(audit)
        await self.db.flush()
        return audit

    # Convenience methods for common operations
    async def created(self, entity_type: str, entity_id: UUID | str, user_id: UUID | str, new_values: dict[str, Any] | None = None):
        return await self.log("create", entity_type, entity_id, user_id, new_values=new_values)

    async def updated(self, entity_type: str, entity_id: UUID | str, user_id: UUID | str, old_values: dict[str, Any], new_values: dict[str, Any]):
        return await self.log("update", entity_type, entity_id, user_id, old_values=old_values, new_values=new_values)

    async def deleted(self, entity_type: str, entity_id: UUID | str, user_id: UUID | str, old_values: dict[str, Any] | None = None):
        return await self.log("delete", entity_type, entity_id, user_id, old_values=old_values)

    async def assigned(self, entity_type: str, entity_id: UUID | str, user_id: UUID | str, target_id: UUID | str, description: str = ""):
        return await self.log("assign", entity_type, entity_id, user_id, new_values={"target_id": str(target_id)}, description=description)

    async def revoked(self, entity_type: str, entity_id: UUID | str, user_id: UUID | str, target_id: UUID | str):
        return await self.log("revoke", entity_type, entity_id, user_id, old_values={"target_id": str(target_id)})

    async def status_changed(self, entity_type: str, entity_id: UUID | str, user_id: UUID | str, old_status: str, new_status: str):
        return await self.log("status_change", entity_type, entity_id, user_id, old_values={"status": old_status}, new_values={"status": new_status})

    async def role_changed(self, entity_type: str, entity_id: UUID | str, user_id: UUID | str, old_roles: list[str], new_roles: list[str]):
        return await self.log("role_change", entity_type, entity_id, user_id, old_values={"roles": old_roles}, new_values={"roles": new_roles})


def get_audit_logger(db: AsyncSession, request: Request | None = None) -> AuditLogger:
    """Dependency to get audit logger instance."""
    return AuditLogger(db, request)
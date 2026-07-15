import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, Integer, DateTime, Enum, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base
from app.models.role import Role, user_roles

PRIMARY_ROLE_ORDER = [
    "super_admin",
    "admin",
    "org_admin",
    "senior_consultant",
    "consultant",
    "employee",
    "customer",
    "user",
]


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username = Column(String(50), unique=True, nullable=True, index=True)
    email = Column(String(255), unique=True, nullable=False, index=True)
    email_verified = Column(Boolean, default=False)
    password_hash = Column(String(255), nullable=False)
    phone = Column(String(20), unique=True, nullable=True)
    phone_verified = Column(Boolean, default=False)
    full_name = Column(String(255), nullable=False)
    role = Column(
        String(20),
        nullable=False,
        default="customer",
    )
    email_verification_token = Column(String(255), nullable=True)
    avatar_url = Column(String(500), nullable=True)
    mfa_enabled = Column(Boolean, default=False)
    mfa_secret = Column(String(255), nullable=True)
    status = Column(String(20), default="active")
    failed_login_attempts = Column(Integer, default=0, server_default="0")
    locked_until = Column(DateTime, nullable=True)
    last_login = Column(DateTime, nullable=True)
    organization_id = Column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    customer_profile = relationship("Customer", back_populates="user", uselist=False)
    refresh_tokens = relationship("RefreshToken", back_populates="user", cascade="all, delete-orphan")
    roles = relationship("Role", secondary=user_roles, back_populates="users")
    organization = relationship("Organization", back_populates="users")

    @property
    def role_names(self) -> list:
        """All assigned role names, with the primary `role` first."""
        names = [r.name for r in self.roles]
        if self.role and self.role not in names:
            names.insert(0, self.role)
        return names

    @property
    def primary_role(self) -> str:
        """Highest-precedence role, used for routing/legacy checks."""
        for r in PRIMARY_ROLE_ORDER:
            if r in self.role_names:
                return r
        return self.role or "user"

    @property
    def permissions(self) -> list:
        perms = set()
        for r in self.roles:
            perms.update(r.permissions or [])
        return sorted(perms)



class RefreshToken(Base):
    __tablename__ = "refresh_tokens"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)
    token_hash = Column(String(255), nullable=False)
    device_fingerprint = Column(String(255), nullable=True)
    expires_at = Column(DateTime, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relationships
    user = relationship("User", back_populates="refresh_tokens")

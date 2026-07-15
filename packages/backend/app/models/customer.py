import uuid
from datetime import datetime
from sqlalchemy import Column, String, Boolean, DateTime, Integer, Text, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Customer(Base):
    __tablename__ = "customers"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), unique=True, nullable=False)
    full_name = Column(String(255), nullable=False)
    preferred_contact_method = Column(String(20), nullable=True)  # email, phone, whatsapp
    preferred_contact_time = Column(String(50), nullable=True)
    account_manager_id = Column(UUID(as_uuid=True), ForeignKey("employees.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="customer_profile")
    account_manager = relationship("Employee", foreign_keys=[account_manager_id])
    applications = relationship("Application", back_populates="customer")
    documents = relationship("Document", back_populates="customer")
    uae_profile = relationship("UaeCustomerProfile", back_populates="customer", uselist=False, cascade="all, delete-orphan")

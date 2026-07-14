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
    nationality = Column(String(100), nullable=True)
    country_of_residence = Column(String(100), nullable=True)
    residency_status = Column(String(20), nullable=True)  # uae_resident, outside_uae
    preferred_contact_method = Column(String(20), nullable=True)  # email, phone, whatsapp
    preferred_contact_time = Column(String(50), nullable=True)
    account_manager_id = Column(UUID(as_uuid=True), ForeignKey("employees.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    user = relationship("User", back_populates="customer_profile")
    account_manager = relationship("Employee", foreign_keys=[account_manager_id])
    business_profiles = relationship("BusinessProfile", back_populates="customer", cascade="all, delete-orphan")
    applications = relationship("Application", back_populates="customer")
    documents = relationship("Document", back_populates="customer")


class BusinessProfile(Base):
    __tablename__ = "business_profiles"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id = Column(UUID(as_uuid=True), ForeignKey("customers.id"), nullable=False, index=True)
    intended_business_activity = Column(Text, nullable=True)
    preferred_emirate = Column(String(50), nullable=True)
    setup_type = Column(String(20), nullable=True)  # mainland, free_zone, offshore
    budget_range = Column(String(50), nullable=True)
    target_timeline = Column(String(50), nullable=True)
    number_of_shareholders = Column(Integer, nullable=True)
    number_of_employees_planned = Column(Integer, nullable=True)
    visa_required = Column(Boolean, nullable=True)
    office_requirement = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    customer = relationship("Customer", back_populates="business_profiles")

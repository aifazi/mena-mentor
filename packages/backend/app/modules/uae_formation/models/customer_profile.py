import uuid
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class UaeCustomerProfile(Base):
    __tablename__ = "uae_customer_profiles"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id = Column(UUID(as_uuid=True), ForeignKey("customers.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    nationality = Column(String(100), nullable=True)
    country_of_residence = Column(String(100), nullable=True)
    residency_status = Column(String(20), nullable=True)
    intended_business_activity = Column(Text, nullable=True)
    preferred_emirate = Column(String(50), nullable=True)
    setup_type = Column(String(20), nullable=True)
    budget_range = Column(String(50), nullable=True)
    target_timeline = Column(String(50), nullable=True)
    number_of_shareholders = Column(Integer, nullable=True)
    number_of_employees_planned = Column(Integer, nullable=True)
    visa_required = Column(Boolean, nullable=True)
    office_requirement = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    customer = relationship("Customer", back_populates="uae_profile")

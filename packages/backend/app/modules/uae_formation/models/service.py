import uuid
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Numeric, String, Text
from sqlalchemy.dialects.postgresql import ARRAY, UUID

from app.core.database import Base


class Service(Base):
    __tablename__ = "services"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    category = Column(String(50), nullable=False)  # company_formation, visa, pro, compliance, professional
    description = Column(Text, nullable=True)
    price = Column(Numeric(12, 2), nullable=True)
    vat_applicable = Column(Boolean, default=True)
    estimated_timeline = Column(String(100), nullable=True)
    inclusions = Column(ARRAY(Text), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

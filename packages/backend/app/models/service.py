import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Text, Boolean, Numeric
from sqlalchemy.dialects.postgresql import UUID, ARRAY
from sqlalchemy.orm import relationship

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


class FreeZone(Base):
    __tablename__ = "free_zones"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    emirate = Column(String(50), nullable=False)
    requirements = Column(Text, nullable=True)
    setup_fees = Column(Numeric(12, 2), nullable=True)
    annual_fees = Column(Numeric(12, 2), nullable=True)
    features = Column(ARRAY(Text), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    def __repr__(self):
        return f"<FreeZone {self.name}>"

import uuid
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, Numeric, String, Text
from sqlalchemy.dialects.postgresql import ARRAY, UUID

from app.core.database import Base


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

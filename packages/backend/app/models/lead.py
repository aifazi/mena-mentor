import uuid
from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import ARRAY, UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


class Lead(Base):
    __tablename__ = "leads"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id = Column(UUID(as_uuid=True), ForeignKey("customers.id"), nullable=True, index=True)
    organization_id = Column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=True, index=True)
    source = Column(String(50), nullable=False)  # wizard, referral, google_ads, walk_in, whatsapp, contact_form
    stage = Column(String(30), default="new_lead")
    score = Column(Integer, default=0)
    assigned_consultant_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=True, index=True)
    assigned_team_id = Column(UUID(as_uuid=True), ForeignKey("teams.id"), nullable=True, index=True)
    tags = Column(ARRAY(Text), nullable=True)
    lost_reason = Column(Text, nullable=True)
    contact_name = Column(String(255), nullable=True)
    contact_email = Column(String(255), nullable=True)
    contact_phone = Column(String(50), nullable=True)
    business_activity = Column(String(255), nullable=True)
    nationality = Column(String(100), nullable=True)
    preferred_emirate = Column(String(50), nullable=True)
    budget_range = Column(String(50), nullable=True)
    timeline = Column(String(50), nullable=True)
    number_of_shareholders = Column(Integer, nullable=True)
    number_of_employees = Column(Integer, nullable=True)
    visa_required = Column(String(10), nullable=True)
    office_requirement = Column(String(50), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationships
    customer = relationship("Customer", foreign_keys=[customer_id])
    assigned_consultant = relationship("User", foreign_keys=[assigned_consultant_id])
    assigned_team = relationship("Team", foreign_keys=[assigned_team_id])
    notes = relationship("LeadNote", back_populates="lead", cascade="all, delete-orphan")


class LeadNote(Base):
    __tablename__ = "lead_notes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    lead_id = Column(UUID(as_uuid=True), ForeignKey("leads.id"), nullable=False, index=True)
    author_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, index=True)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    lead = relationship("Lead", back_populates="notes")
    author = relationship("User", foreign_keys=[author_id])

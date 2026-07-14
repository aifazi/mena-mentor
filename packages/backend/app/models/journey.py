import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Text, ForeignKey, Integer, Boolean, Float
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base


# Standard milestone definitions shared by both backend and frontend.
MILESTONES = [
    {"key": "inquiry", "label": "Inquiry Received", "order": 1, "weight": 5},
    {"key": "consultation", "label": "Consultation Booked", "order": 2, "weight": 10},
    {"key": "documents", "label": "Documents Collection", "order": 3, "weight": 20},
    {"key": "application", "label": "Application Submitted", "order": 4, "weight": 20},
    {"key": "payment", "label": "Payment Received", "order": 5, "weight": 15},
    {"key": "processing", "label": "Government Processing", "order": 6, "weight": 15},
    {"key": "license", "label": "License Issued", "order": 7, "weight": 10},
    {"key": "visa", "label": "Visa Processing", "order": 8, "weight": 5},
]


class CustomerMilestone(Base):
    __tablename__ = "customer_milestones"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    customer_id = Column(UUID(as_uuid=True), ForeignKey("customers.id"), nullable=False, index=True)
    milestone_key = Column(String(50), nullable=False)
    is_completed = Column(Boolean, default=False)
    completed_at = Column(DateTime, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    customer = relationship("Customer", foreign_keys=[customer_id])


def compute_progress(milestones: list) -> dict:
    """Compute overall progress percentage from milestone completion states."""
    total_weight = sum(m["weight"] for m in MILESTONES)
    completed_weight = 0
    completed_keys = {m.milestone_key for m in milestones if m.is_completed}
    for m in MILESTONES:
        if m["key"] in completed_keys:
            completed_weight += m["weight"]
    overall = round((completed_weight / total_weight) * 100) if total_weight > 0 else 0
    current_milestone = None
    for m in MILESTONES:
        if m["key"] not in completed_keys:
            current_milestone = m
            break
    return {
        "overall_percentage": overall,
        "completed_weight": completed_weight,
        "total_weight": total_weight,
        "current_milestone_key": current_milestone["key"] if current_milestone else MILESTONES[-1]["key"],
        "current_milestone_label": current_milestone["label"] if current_milestone else MILESTONES[-1]["label"],
    }

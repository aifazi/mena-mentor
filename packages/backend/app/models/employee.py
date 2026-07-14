import uuid
from datetime import datetime, date
from sqlalchemy import Column, String, Boolean, DateTime, Date, Integer, Text, Float, ForeignKey, Enum, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.core.database import Base

EMPLOYMENT_TYPES = ("full_time", "part_time", "contract", "intern", "freelance")
EMPLOYEE_STATUSES = ("active", "resigned", "terminated", "suspended", "on_leave")


class Department(Base):
    __tablename__ = "departments"
    __table_args__ = (
        UniqueConstraint("organization_id", "name", name="uq_department_org_name"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organization_id = Column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=True, index=True)
    name = Column(String(100), nullable=False, index=True)
    description = Column(Text, nullable=True)
    head_id = Column(UUID(as_uuid=True), ForeignKey("employees.id"), nullable=True, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    head = relationship("Employee", foreign_keys=[head_id], post_update=True)
    organization = relationship("Organization", back_populates="departments")


class Designation(Base):
    __tablename__ = "designations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    title = Column(String(100), nullable=False)
    department_id = Column(UUID(as_uuid=True), ForeignKey("departments.id"), nullable=False, index=True)
    grade = Column(Integer, default=0)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    department = relationship("Department", foreign_keys=[department_id])


class Employee(Base):
    __tablename__ = "employees"
    __table_args__ = (
        UniqueConstraint("organization_id", "employee_code", name="uq_employee_org_code"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    organization_id = Column(UUID(as_uuid=True), ForeignKey("organizations.id"), nullable=True, index=True)
    employee_code = Column(String(20), nullable=False, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), unique=True, nullable=True)
    full_name = Column(String(255), nullable=False)
    email = Column(String(255), nullable=True)
    phone = Column(String(50), nullable=True)

    department_id = Column(UUID(as_uuid=True), ForeignKey("departments.id"), nullable=True, index=True)
    designation_id = Column(UUID(as_uuid=True), ForeignKey("designations.id"), nullable=True, index=True)
    reporting_to_id = Column(UUID(as_uuid=True), ForeignKey("employees.id"), nullable=True, index=True)

    employment_type = Column(String(20), default="full_time")
    joining_date = Column(Date, nullable=True)
    exit_date = Column(Date, nullable=True)
    status = Column(String(20), default="active")

    salary = Column(Float, nullable=True)
    currency = Column(String(3), default="AED")
    bank_name = Column(String(255), nullable=True)
    bank_account = Column(String(255), nullable=True)
    bank_routing = Column(String(255), nullable=True)

    emergency_contact_name = Column(String(255), nullable=True)
    emergency_contact_phone = Column(String(50), nullable=True)
    emergency_contact_relation = Column(String(100), nullable=True)

    nationality = Column(String(100), nullable=True)
    passport_number = Column(String(50), nullable=True)
    passport_expiry = Column(Date, nullable=True)
    visa_status = Column(String(50), nullable=True)
    visa_expiry = Column(Date, nullable=True)
    visa_type = Column(String(50), nullable=True)

    contract_document = Column(String(500), nullable=True)
    passport_copy = Column(String(500), nullable=True)
    visa_copy = Column(String(500), nullable=True)
    other_documents = Column(Text, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", foreign_keys=[user_id])
    organization = relationship("Organization", back_populates="employees")
    department = relationship("Department", foreign_keys=[department_id])
    designation = relationship("Designation", foreign_keys=[designation_id])
    reporting_to = relationship("Employee", foreign_keys=[reporting_to_id], remote_side="Employee.id")

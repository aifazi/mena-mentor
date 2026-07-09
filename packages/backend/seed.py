"""Seed initial data for MENA MENTOR."""
import asyncio
import uuid
from datetime import datetime, time, date
from app.core.database import AsyncSessionLocal
from app.core.security import get_password_hash
from app.models import (
    User, FreeZone, Service, ConsultantAvailability,
    NotificationTemplate, Customer, BusinessProfile
)

ADMIN_ID = uuid.uuid4()
CONSULTANT_ID = uuid.uuid4()
CUSTOMER_ID = uuid.uuid4()


async def seed():
    async with AsyncSessionLocal() as db:
        # ── Users ──────────────────────────────────────────────
        admin = User(
            id=ADMIN_ID,
            email="admin@uaebizlaunch.com",
            password_hash=get_password_hash("Admin@123456"),
            full_name="Platform Admin",
            role="admin",
            status="active",
        )
        consultant = User(
            id=CONSULTANT_ID,
            email="consultant@uaebizlaunch.com",
            password_hash=get_password_hash("Consultant@123456"),
            full_name="Ahmed Al Rashidi",
            role="consultant",
            status="active",
        )
        customer_user = User(
            id=CUSTOMER_ID,
            email="customer@example.com",
            password_hash=get_password_hash("Customer@123456"),
            full_name="John Smith",
            role="customer",
            status="active",
        )
        db.add_all([admin, consultant, customer_user])
        await db.flush()

        # ── Customer Profile ───────────────────────────────────
        customer = Customer(
            id=uuid.uuid4(),
            user_id=CUSTOMER_ID,
            full_name="John Smith",
            nationality="American",
            country_of_residence="UAE",
            residency_status="uae_resident",
            preferred_contact_method="email",
        )
        db.add(customer)

        # ── Free Zones ─────────────────────────────────────────
        free_zones = [
            FreeZone(
                id=uuid.uuid4(),
                name="Dubai Multi Commodities Centre",
                emirate="Dubai",
                requirements="Trade license, office space",
                is_active=True,
            ),
            FreeZone(
                id=uuid.uuid4(),
                name="Abu Dhabi Global Market",
                emirate="Abu Dhabi",
                requirements="Registration with ADGM authority",
                is_active=True,
            ),
            FreeZone(
                id=uuid.uuid4(),
                name="Dubai Internet City",
                emirate="Dubai",
                requirements="Technology business verification",
                is_active=True,
            ),
            FreeZone(
                id=uuid.uuid4(),
                name="Sharjah Media City",
                emirate="Sharjah",
                requirements="Media/creative industry proof",
                is_active=True,
            ),
            FreeZone(
                id=uuid.uuid4(),
                name="Ras Al Khaimah Economic Zone",
                emirate="Ras Al Khaimah",
                requirements="Business plan submission",
                is_active=True,
            ),
        ]
        db.add_all(free_zones)

        # ── Services ───────────────────────────────────────────
        services = [
            Service(
                id=uuid.uuid4(),
                name="Mainland Company Formation",
                category="company_formation",
                description="Full LLC setup with DED trade license",
                price=5750.00,
                estimated_timeline="14 days",
                is_active=True,
            ),
            Service(
                id=uuid.uuid4(),
                name="Free Zone Company Formation",
                category="company_formation",
                description="Free zone license with visa allocation",
                price=7500.00,
                estimated_timeline="10 days",
                is_active=True,
            ),
            Service(
                id=uuid.uuid4(),
                name="Trade Name Reservation",
                category="company_formation",
                description="Reserve trade name with DED",
                price=500.00,
                estimated_timeline="2 days",
                is_active=True,
            ),
            Service(
                id=uuid.uuid4(),
                name="PRO Services",
                category="pro",
                description="Government relations and document processing",
                price=2000.00,
                estimated_timeline="7 days",
                is_active=True,
            ),
            Service(
                id=uuid.uuid4(),
                name="Visa Processing",
                category="visa",
                description="Investor/employee visa application",
                price=3500.00,
                estimated_timeline="14 days",
                is_active=True,
            ),
        ]
        db.add_all(services)

        # ── Consultant Availability ────────────────────────────
        availability = []
        for day in range(5):  # Mon-Fri
            availability.append(
                ConsultantAvailability(
                    id=uuid.uuid4(),
                    consultant_id=CONSULTANT_ID,
                    day_of_week=day,
                    start_time=time(9, 0),
                    end_time=time(17, 0),
                    is_active=True,
                )
            )
        db.add_all(availability)

        # ── Notification Templates ─────────────────────────────
        templates = [
            NotificationTemplate(
                id=uuid.uuid4(),
                event_type="user_registered",
                channel="email",
                subject="Welcome to MENA MENTOR",
                body="Dear user, welcome to our platform!",
                is_active=True,
            ),
            NotificationTemplate(
                id=uuid.uuid4(),
                event_type="application_status_changed",
                channel="in_app",
                subject="Application Status Update",
                body="Your application status has been updated.",
                is_active=True,
            ),
        ]
        db.add_all(templates)

        await db.commit()
        print("Seed data created successfully!")
        print(f"   Admin:       admin@uaebizlaunch.com / Admin@123456")
        print(f"   Consultant:  consultant@uaebizlaunch.com / Consultant@123456")
        print(f"   Customer:    customer@example.com / Customer@123456")
        print(f"   Free Zones:  {len(free_zones)}")
        print(f"   Services:    {len(services)}")


if __name__ == "__main__":
    asyncio.run(seed())

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel, EmailStr
from typing import Optional, List

from app.core.database import get_db
from app.models.lead import Lead

router = APIRouter()


class WizardSubmission(BaseModel):
    nationality: str
    current_location: str
    business_activity: str
    number_of_shareholders: int
    number_of_employees_planned: int
    visa_required: str
    office_requirement: str
    preferred_emirate: Optional[str] = None
    budget_range: str
    target_timeline: str
    full_name: str
    email: EmailStr
    phone: str
    preferred_contact_method: str


class WizardRecommendation(BaseModel):
    setup_type: str
    explanation: str
    recommended_free_zones: Optional[List[dict]] = None
    estimated_investment: dict
    required_documents: List[str]
    next_step: str


@router.post("/submit", response_model=WizardRecommendation)
async def submit_wizard(
    data: WizardSubmission,
    db: AsyncSession = Depends(get_db),
):
    lead = Lead(
        source="wizard",
        stage="new_lead",
        contact_name=data.full_name,
        contact_email=data.email,
        contact_phone=data.phone,
        business_activity=data.business_activity,
        nationality=data.nationality,
        preferred_emirate=data.preferred_emirate,
        budget_range=data.budget_range,
        timeline=data.target_timeline,
        number_of_shareholders=data.number_of_shareholders,
        number_of_employees=data.number_of_employees_planned,
        visa_required=data.visa_required,
        office_requirement=data.office_requirement,
    )
    db.add(lead)
    await db.flush()

    recommendation = _generate_recommendation(data)
    return recommendation


def _generate_recommendation(data: WizardSubmission) -> WizardRecommendation:
    if data.business_activity.lower() in ["consulting", "it", "marketing", "trading"]:
        setup_type = "free_zone"
        explanation = "Based on your business activity, a Free Zone setup is recommended for 100% foreign ownership and tax benefits."
        recommended_free_zones = [
            {"name": "Dubai Internet City", "emirate": "Dubai", "setup_fee": "AED 15,000 - 25,000"},
            {"name": "Abu Dhabi Global Market", "emirate": "Abu Dhabi", "setup_fee": "AED 20,000 - 35,000"},
        ]
    else:
        setup_type = "mainland"
        explanation = "A Mainland company is recommended for maximum flexibility and access to the local UAE market."
        recommended_free_zones = None

    base_cost = 15000 if setup_type == "free_zone" else 25000
    visa_cost = 5000 * data.number_of_employees_planned
    office_cost = 10000 if data.office_requirement == "physical" else 3000

    estimated_investment = {
        "setup_cost": f"AED {base_cost:,}",
        "visa_cost": f"AED {visa_cost:,}",
        "office_cost": f"AED {office_cost:,}",
        "total_estimated": f"AED {base_cost + visa_cost + office_cost:,}",
    }

    required_documents = [
        "Passport copy (all pages)",
        "Passport-size photograph (white background)",
        "Emirates ID (if UAE resident)",
        "Proof of address",
        "Business plan (for certain Free Zones)",
    ]

    return WizardRecommendation(
        setup_type=setup_type,
        explanation=explanation,
        recommended_free_zones=recommended_free_zones,
        estimated_investment=estimated_investment,
        required_documents=required_documents,
        next_step="Book a Free Consultation with our expert team to discuss your requirements in detail.",
    )

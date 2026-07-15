from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from datetime import datetime
from pydantic import BaseModel, field_serializer
from typing import Optional, List
from uuid import UUID

from app.core.database import get_db
from app.core.security import get_current_user
from app.core.storage import upload_file, delete_file, generate_presigned_url
from app.models.user import User
from app.models.document import Document
from app.models.customer import Customer

router = APIRouter()


class DocumentResponse(BaseModel):
    id: UUID
    document_type: str
    file_name: str
    status: str
    version: int
    expiry_date: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

    @field_serializer("id")
    def serialize_id(self, v: UUID) -> str:
        return str(v)

    @field_serializer("created_at")
    def serialize_created_at(self, v: datetime) -> str:
        return v.isoformat()


@router.get("/", response_model=List[DocumentResponse])
async def list_documents(
    application_id: Optional[UUID] = None,
    skip: int = 0,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Document)
    
    if current_user.organization_id:
        query = query.where(Document.organization_id == current_user.organization_id)
    
    if application_id:
        query = query.where(Document.application_id == application_id)
    
    result = await db.execute(query.offset(skip).limit(limit))
    documents = result.scalars().all()
    return documents


@router.post("/upload", response_model=DocumentResponse)
async def upload_document(
    application_id: UUID,
    document_type: str,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # Validate file type
    allowed_types = {
        "passport": ["application/pdf", "image/jpeg", "image/png"],
        "emirates_id": ["application/pdf", "image/jpeg", "image/png"],
        "visa_copy": ["application/pdf", "image/jpeg", "image/png"],
        "passport_photo": ["image/jpeg", "image/png"],
        "business_plan": ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
        "trade_name_approval": ["application/pdf"],
        "moa_aoa": ["application/pdf"],
        "supporting": ["application/pdf", "image/jpeg", "image/png", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    }
    
    max_sizes = {
        "passport": 5 * 1024 * 1024,  # 5MB
        "emirates_id": 5 * 1024 * 1024,
        "visa_copy": 5 * 1024 * 1024,
        "passport_photo": 2 * 1024 * 1024,  # 2MB
        "business_plan": 20 * 1024 * 1024,  # 20MB
        "trade_name_approval": 5 * 1024 * 1024,
        "moa_aoa": 20 * 1024 * 1024,
        "supporting": 10 * 1024 * 1024,  # 10MB
    }
    
    if document_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid document type: {document_type}",
        )
    
    if file.content_type not in allowed_types[document_type]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid file type. Allowed: {allowed_types[document_type]}",
        )
    
    # Read file content
    content = await file.read()
    if len(content) > max_sizes[document_type]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"File too large. Maximum size: {max_sizes[document_type] // (1024 * 1024)}MB",
        )
    
    # Look up customer record from user_id
    result = await db.execute(select(Customer).where(Customer.user_id == current_user.id))
    customer = result.scalar_one_or_none()
    if not customer:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Customer profile not found",
        )

    # Upload to S3
    key = f"applications/{application_id}/{document_type}/{file.filename}"
    file_url = await upload_file(file, key)

    # Create document record
    document = Document(
        application_id=application_id,
        customer_id=customer.id,
        document_type=document_type,
        file_name=file.filename,
        file_url=file_url,
        file_size=len(content),
        mime_type=file.content_type,
        status="pending_review",
        uploaded_by=current_user.id,
        organization_id=current_user.organization_id,
    )
    db.add(document)
    await db.flush()

    return document


@router.get("/{document_id}", response_model=DocumentResponse)
async def get_document(
    document_id: UUID,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    query = select(Document).where(Document.id == document_id)
    if current_user.organization_id:
        query = query.where(Document.organization_id == current_user.organization_id)
    result = await db.execute(query)
    document = result.scalar_one_or_none()
    
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )
    
    return document


@router.put("/{document_id}/status")
async def update_document_status(
    document_id: UUID,
    status: str,
    rejection_reason: Optional[str] = None,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from app.core.security import require_role
    
    # Only admin/consultant can approve/reject
    if current_user.role not in ["admin", "consultant", "senior_consultant"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions",
        )
    
    query = select(Document).where(Document.id == document_id)
    if current_user.organization_id:
        query = query.where(Document.organization_id == current_user.organization_id)
    result = await db.execute(query)
    document = result.scalar_one_or_none()
    
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )
    
    document.status = status
    document.rejection_reason = rejection_reason
    document.reviewed_by = current_user.id
    
    return {"message": f"Document status updated to {status}"}

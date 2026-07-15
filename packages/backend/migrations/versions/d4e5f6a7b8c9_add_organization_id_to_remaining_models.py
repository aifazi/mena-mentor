"""add organization_id to tickets, leads, applications, invoices, documents, appointments

Revision ID: d4e5f6a7b8c9
Revises: f942162d65bb
Create Date: 2026-07-15 12:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID


revision: str = 'd4e5f6a7b8c9'
down_revision: Union[str, None] = 'f942162d65bb'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('tickets', sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id'), nullable=True, index=True))
    op.add_column('leads', sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id'), nullable=True, index=True))
    op.add_column('applications', sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id'), nullable=True, index=True))
    op.add_column('invoices', sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id'), nullable=True, index=True))
    op.add_column('documents', sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id'), nullable=True, index=True))
    op.add_column('appointments', sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id'), nullable=True, index=True))


def downgrade() -> None:
    op.drop_column('appointments', 'organization_id')
    op.drop_column('documents', 'organization_id')
    op.drop_column('invoices', 'organization_id')
    op.drop_column('applications', 'organization_id')
    op.drop_column('leads', 'organization_id')
    op.drop_column('tickets', 'organization_id')

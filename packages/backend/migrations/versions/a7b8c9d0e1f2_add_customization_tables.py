"""add custom_field_definitions, custom_field_values, pipeline_stages tables

Revision ID: a7b8c9d0e1f2
Revises: f6a7b8c0d1e2
Create Date: 2026-07-15 16:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB


revision: str = 'a7b8c9d0e1f2'
down_revision: Union[str, None] = 'f6a7b8c0d1e2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('custom_field_definitions',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id', ondelete='CASCADE'), nullable=True, index=True),
        sa.Column('entity_type', sa.String(50), nullable=False, index=True),
        sa.Column('key', sa.String(100), nullable=False),
        sa.Column('label', sa.String(255), nullable=False),
        sa.Column('field_type', sa.String(20), nullable=False),
        sa.Column('options', JSONB, default=list),
        sa.Column('required', sa.Boolean, default=False),
        sa.Column('visible_to', sa.String(20), default='all'),
        sa.Column('order', sa.Integer, default=0),
        sa.Column('is_active', sa.Boolean, default=True),
        sa.Column('created_at', sa.DateTime),
        sa.Column('updated_at', sa.DateTime),
        sa.UniqueConstraint('organization_id', 'entity_type', 'key', name='uq_custom_field_org_entity_key'),
    )

    op.create_table('custom_field_values',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('entity_type', sa.String(50), nullable=False, index=True),
        sa.Column('entity_id', UUID(as_uuid=True), nullable=False, index=True),
        sa.Column('field_definition_id', UUID(as_uuid=True), sa.ForeignKey('custom_field_definitions.id', ondelete='CASCADE'), nullable=False),
        sa.Column('value', JSONB, nullable=True),
        sa.Column('created_at', sa.DateTime),
        sa.Column('updated_at', sa.DateTime),
        sa.UniqueConstraint('entity_type', 'entity_id', 'field_definition_id', name='uq_custom_field_value_entity_field'),
    )

    op.create_table('pipeline_stages',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('entity_type', sa.String(50), nullable=False, index=True),
        sa.Column('key', sa.String(100), nullable=False),
        sa.Column('label', sa.String(255), nullable=False),
        sa.Column('order', sa.Integer, default=0),
        sa.Column('color', sa.String(7), nullable=True),
        sa.Column('is_terminal', sa.Boolean, default=False),
        sa.Column('is_default', sa.Boolean, default=False),
        sa.Column('created_at', sa.DateTime),
        sa.Column('updated_at', sa.DateTime),
        sa.UniqueConstraint('organization_id', 'entity_type', 'key', name='uq_pipeline_stage_org_entity_key'),
    )


def downgrade() -> None:
    op.drop_table('pipeline_stages')
    op.drop_table('custom_field_values')
    op.drop_table('custom_field_definitions')

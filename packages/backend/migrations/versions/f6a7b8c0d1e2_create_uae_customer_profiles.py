"""create uae_customer_profiles table, remove UAE fields from customers/business_profiles

Revision ID: f6a7b8c0d1e2
Revises: e5f6a7b8c0d1
Create Date: 2026-07-15 15:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID


revision: str = 'f6a7b8c0d1e2'
down_revision: Union[str, None] = 'e5f6a7b8c0d1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('uae_customer_profiles',
        sa.Column('id', UUID(as_uuid=True), nullable=False),
        sa.Column('customer_id', UUID(as_uuid=True), nullable=False, index=True),
        sa.Column('nationality', sa.String(length=100), nullable=True),
        sa.Column('country_of_residence', sa.String(length=100), nullable=True),
        sa.Column('residency_status', sa.String(length=20), nullable=True),
        sa.Column('intended_business_activity', sa.Text(), nullable=True),
        sa.Column('preferred_emirate', sa.String(length=50), nullable=True),
        sa.Column('setup_type', sa.String(length=20), nullable=True),
        sa.Column('budget_range', sa.String(length=50), nullable=True),
        sa.Column('target_timeline', sa.String(length=50), nullable=True),
        sa.Column('number_of_shareholders', sa.Integer(), nullable=True),
        sa.Column('number_of_employees_planned', sa.Integer(), nullable=True),
        sa.Column('visa_required', sa.Boolean(), nullable=True),
        sa.Column('office_requirement', sa.String(length=50), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['customer_id'], ['customers.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('customer_id', name='uq_uae_customer_profile_customer'),
    )

    # Migrate data from customers + business_profiles
    conn = op.get_bind()
    rows = conn.execute(sa.text("""
        SELECT c.id, c.nationality, c.country_of_residence, c.residency_status,
               bp.intended_business_activity, bp.preferred_emirate, bp.setup_type,
               bp.budget_range, bp.target_timeline, bp.number_of_shareholders,
               bp.number_of_employees_planned, bp.visa_required, bp.office_requirement
        FROM customers c
        LEFT JOIN business_profiles bp ON bp.customer_id = c.id
    """)).fetchall()
    for row in rows:
        if any(row[1:]):  # Only insert if at least one UAE field is non-null
            conn.execute(sa.text("""
                INSERT INTO uae_customer_profiles
                    (id, customer_id, nationality, country_of_residence, residency_status,
                     intended_business_activity, preferred_emirate, setup_type,
                     budget_range, target_timeline, number_of_shareholders,
                     number_of_employees_planned, visa_required, office_requirement)
                VALUES (gen_random_uuid(), :cid, :nat, :cor, :rs, :iba, :pe, :st, :br, :tt, :nos, :nep, :vr, :or)
            """), {
                "cid": row[0], "nat": row[1], "cor": row[2], "rs": row[3],
                "iba": row[4], "pe": row[5], "st": row[6], "br": row[7],
                "tt": row[8], "nos": row[9], "nep": row[10], "vr": row[11], "or": row[12],
            })

    # Remove UAE columns from customers
    op.drop_column('customers', 'residency_status')
    op.drop_column('customers', 'country_of_residence')
    op.drop_column('customers', 'nationality')

    # Drop business_profiles table entirely (fully UAE-specific)
    op.drop_table('business_profiles')


def downgrade() -> None:
    # Recreate business_profiles
    op.create_table('business_profiles',
        sa.Column('id', UUID(as_uuid=True), nullable=False),
        sa.Column('customer_id', UUID(as_uuid=True), nullable=False, index=True),
        sa.Column('intended_business_activity', sa.Text(), nullable=True),
        sa.Column('preferred_emirate', sa.String(length=50), nullable=True),
        sa.Column('setup_type', sa.String(length=20), nullable=True),
        sa.Column('budget_range', sa.String(length=50), nullable=True),
        sa.Column('target_timeline', sa.String(length=50), nullable=True),
        sa.Column('number_of_shareholders', sa.Integer(), nullable=True),
        sa.Column('number_of_employees_planned', sa.Integer(), nullable=True),
        sa.Column('visa_required', sa.Boolean(), nullable=True),
        sa.Column('office_requirement', sa.String(length=50), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(['customer_id'], ['customers.id'],),
        sa.PrimaryKeyConstraint('id'),
    )

    # Restore columns on customers
    op.add_column('customers', sa.Column('nationality', sa.String(length=100), nullable=True))
    op.add_column('customers', sa.Column('country_of_residence', sa.String(length=100), nullable=True))
    op.add_column('customers', sa.Column('residency_status', sa.String(length=20), nullable=True))

    # Migrate data back
    conn = op.get_bind()
    rows = conn.execute(sa.text("""
        SELECT customer_id, nationality, country_of_residence, residency_status,
               intended_business_activity, preferred_emirate, setup_type,
               budget_range, target_timeline, number_of_shareholders,
               number_of_employees_planned, visa_required, office_requirement
        FROM uae_customer_profiles
    """)).fetchall()
    for row in rows:
        conn.execute(sa.text("""
            UPDATE customers SET nationality = :nat, country_of_residence = :cor, residency_status = :rs
            WHERE id = :cid
        """), {"cid": row[0], "nat": row[1], "cor": row[2], "rs": row[3]})
        conn.execute(sa.text("""
            INSERT INTO business_profiles
                (id, customer_id, intended_business_activity, preferred_emirate, setup_type,
                 budget_range, target_timeline, number_of_shareholders,
                 number_of_employees_planned, visa_required, office_requirement)
            VALUES (gen_random_uuid(), :cid, :iba, :pe, :st, :br, :tt, :nos, :nep, :vr, :or)
        """), {
            "cid": row[0], "iba": row[4], "pe": row[5], "st": row[6],
            "br": row[7], "tt": row[8], "nos": row[9], "nep": row[10], "vr": row[11], "or": row[12],
        })

    op.drop_table('uae_customer_profiles')

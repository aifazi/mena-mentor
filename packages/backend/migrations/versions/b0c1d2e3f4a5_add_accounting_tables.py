"""add accounting tables — chart_of_accounts, journal_entries, fiscal_periods, currencies, vendors, bills, invoice_line_items

Revision ID: b0c1d2e3f4a5
Revises: a7b8c9d0e1f2
Create Date: 2026-07-15 17:00:00.000000
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB


revision: str = 'b0c1d2e3f4a5'
down_revision: Union[str, None] = 'a7b8c9d0e1f2'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Chart of Accounts
    op.create_table('chart_of_accounts',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('parent_id', UUID(as_uuid=True), sa.ForeignKey('chart_of_accounts.id', ondelete='SET NULL'), nullable=True),
        sa.Column('code', sa.String(20), nullable=False),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('type', sa.String(20), nullable=False, index=True),
        sa.Column('is_system', sa.Boolean, default=False),
        sa.Column('is_active', sa.Boolean, default=True),
        sa.Column('description', sa.Text, nullable=True),
        sa.Column('created_at', sa.DateTime),
        sa.Column('updated_at', sa.DateTime),
        sa.UniqueConstraint('organization_id', 'code', name='uq_coa_org_code'),
    )

    # Journal Entries
    op.create_table('journal_entries',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('entry_date', sa.Date, nullable=False),
        sa.Column('reference', sa.String(100), nullable=True, index=True),
        sa.Column('source_type', sa.String(50), nullable=True),
        sa.Column('source_id', UUID(as_uuid=True), nullable=True),
        sa.Column('memo', sa.Text, nullable=True),
        sa.Column('is_posted', sa.Boolean, default=False),
        sa.Column('posted_at', sa.DateTime, nullable=True),
        sa.Column('created_at', sa.DateTime),
        sa.Column('updated_at', sa.DateTime),
    )

    # Journal Entry Lines
    op.create_table('journal_entry_lines',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('journal_entry_id', UUID(as_uuid=True), sa.ForeignKey('journal_entries.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('account_id', UUID(as_uuid=True), sa.ForeignKey('chart_of_accounts.id', ondelete='RESTRICT'), nullable=False, index=True),
        sa.Column('debit', sa.Numeric(14, 2), default=0),
        sa.Column('credit', sa.Numeric(14, 2), default=0),
        sa.Column('dimension_department_id', UUID(as_uuid=True), nullable=True),
        sa.Column('dimension_project_id', UUID(as_uuid=True), nullable=True),
        sa.Column('dimension_customer_id', UUID(as_uuid=True), nullable=True),
        sa.Column('dimension_vendor_id', UUID(as_uuid=True), nullable=True),
        sa.Column('memo', sa.String(255), nullable=True),
    )

    # Fiscal Periods
    op.create_table('fiscal_periods',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('start_date', sa.Date, nullable=False),
        sa.Column('end_date', sa.Date, nullable=False),
        sa.Column('is_closed', sa.Boolean, default=False),
        sa.Column('created_at', sa.DateTime),
        sa.UniqueConstraint('organization_id', 'name', name='uq_fiscal_period_org_name'),
    )

    # Currencies
    op.create_table('currencies',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('code', sa.String(3), unique=True, nullable=False, index=True),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('symbol', sa.String(10), nullable=False),
        sa.Column('is_base', sa.Boolean, default=False),
        sa.Column('created_at', sa.DateTime),
    )

    # Exchange Rates
    op.create_table('exchange_rates',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('from_currency_id', UUID(as_uuid=True), sa.ForeignKey('currencies.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('to_currency_id', UUID(as_uuid=True), sa.ForeignKey('currencies.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('rate', sa.Numeric(14, 6), nullable=False),
        sa.Column('date', sa.Date, nullable=False),
        sa.Column('created_at', sa.DateTime),
    )

    # Vendors
    op.create_table('vendors',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('contact_person', sa.String(255), nullable=True),
        sa.Column('email', sa.String(255), nullable=True),
        sa.Column('phone', sa.String(50), nullable=True),
        sa.Column('address', sa.Text, nullable=True),
        sa.Column('tax_id', sa.String(100), nullable=True),
        sa.Column('payment_terms', sa.String(100), nullable=True),
        sa.Column('is_active', sa.Boolean, default=True),
        sa.Column('created_at', sa.DateTime),
        sa.Column('updated_at', sa.DateTime),
    )

    # Bills
    op.create_table('bills',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('vendor_id', UUID(as_uuid=True), sa.ForeignKey('vendors.id', ondelete='RESTRICT'), nullable=False, index=True),
        sa.Column('bill_number', sa.String(100), nullable=False),
        sa.Column('bill_date', sa.Date, nullable=False),
        sa.Column('due_date', sa.Date, nullable=False),
        sa.Column('subtotal', sa.Numeric(14, 2), nullable=False),
        sa.Column('tax_amount', sa.Numeric(14, 2), default=0),
        sa.Column('total', sa.Numeric(14, 2), nullable=False),
        sa.Column('status', sa.String(20), default='draft'),
        sa.Column('memo', sa.Text, nullable=True),
        sa.Column('created_at', sa.DateTime),
        sa.Column('updated_at', sa.DateTime),
    )

    # Bill Line Items
    op.create_table('bill_line_items',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('bill_id', UUID(as_uuid=True), sa.ForeignKey('bills.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('description', sa.String(500), nullable=False),
        sa.Column('quantity', sa.Numeric(12, 2), default=1),
        sa.Column('unit_price', sa.Numeric(14, 2), nullable=False),
        sa.Column('amount', sa.Numeric(14, 2), nullable=False),
        sa.Column('account_id', UUID(as_uuid=True), sa.ForeignKey('chart_of_accounts.id', ondelete='RESTRICT'), nullable=True),
    )

    # Vendor Payments
    op.create_table('vendor_payments',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('organization_id', UUID(as_uuid=True), sa.ForeignKey('organizations.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('bill_id', UUID(as_uuid=True), sa.ForeignKey('bills.id', ondelete='RESTRICT'), nullable=False, index=True),
        sa.Column('amount', sa.Numeric(14, 2), nullable=False),
        sa.Column('payment_method', sa.String(50), nullable=True),
        sa.Column('reference', sa.String(255), nullable=True),
        sa.Column('paid_at', sa.DateTime, nullable=False),
        sa.Column('created_at', sa.DateTime),
    )

    # Invoice Line Items (extends existing invoices)
    op.create_table('invoice_line_items',
        sa.Column('id', UUID(as_uuid=True), primary_key=True),
        sa.Column('invoice_id', UUID(as_uuid=True), sa.ForeignKey('invoices.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('description', sa.String(500), nullable=False),
        sa.Column('quantity', sa.Numeric(12, 2), default=1),
        sa.Column('unit_price', sa.Numeric(14, 2), nullable=False),
        sa.Column('amount', sa.Numeric(14, 2), nullable=False),
        sa.Column('account_id', UUID(as_uuid=True), sa.ForeignKey('chart_of_accounts.id', ondelete='RESTRICT'), nullable=True),
    )


def downgrade() -> None:
    op.drop_table('invoice_line_items')
    op.drop_table('vendor_payments')
    op.drop_table('bill_line_items')
    op.drop_table('bills')
    op.drop_table('vendors')
    op.drop_table('exchange_rates')
    op.drop_table('currencies')
    op.drop_table('fiscal_periods')
    op.drop_table('journal_entry_lines')
    op.drop_table('journal_entries')
    op.drop_table('chart_of_accounts')

"""add_employees_teams_account_manager

Revision ID: f7d6f2cbb7ed
Revises: b1a2c3d4e5f6
Create Date: 2026-07-10 10:50:47.432021

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f7d6f2cbb7ed'
down_revision: Union[str, None] = 'b1a2c3d4e5f6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create departments (without head_id FK — added later)
    op.create_table('departments',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('head_id', sa.UUID(), nullable=True),
    sa.Column('created_at', sa.DateTime(), nullable=True),
    sa.Column('updated_at', sa.DateTime(), nullable=True),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_departments_name'), 'departments', ['name'], unique=True)

    op.create_table('designations',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('title', sa.String(length=100), nullable=False),
    sa.Column('department_id', sa.UUID(), nullable=False),
    sa.Column('grade', sa.Integer(), nullable=True),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('created_at', sa.DateTime(), nullable=True),
    sa.Column('updated_at', sa.DateTime(), nullable=True),
    sa.ForeignKeyConstraint(['department_id'], ['departments.id'], ),
    sa.PrimaryKeyConstraint('id')
    )

    op.create_table('employees',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('employee_code', sa.String(length=20), nullable=False),
    sa.Column('user_id', sa.UUID(), nullable=True),
    sa.Column('full_name', sa.String(length=255), nullable=False),
    sa.Column('email', sa.String(length=255), nullable=True),
    sa.Column('phone', sa.String(length=50), nullable=True),
    sa.Column('department_id', sa.UUID(), nullable=True),
    sa.Column('designation_id', sa.UUID(), nullable=True),
    sa.Column('reporting_to_id', sa.UUID(), nullable=True),
    sa.Column('employment_type', sa.String(length=20), nullable=True),
    sa.Column('joining_date', sa.Date(), nullable=True),
    sa.Column('exit_date', sa.Date(), nullable=True),
    sa.Column('status', sa.String(length=20), nullable=True),
    sa.Column('salary', sa.Float(), nullable=True),
    sa.Column('currency', sa.String(length=3), nullable=True),
    sa.Column('bank_name', sa.String(length=255), nullable=True),
    sa.Column('bank_account', sa.String(length=255), nullable=True),
    sa.Column('bank_routing', sa.String(length=255), nullable=True),
    sa.Column('emergency_contact_name', sa.String(length=255), nullable=True),
    sa.Column('emergency_contact_phone', sa.String(length=50), nullable=True),
    sa.Column('emergency_contact_relation', sa.String(length=100), nullable=True),
    sa.Column('nationality', sa.String(length=100), nullable=True),
    sa.Column('passport_number', sa.String(length=50), nullable=True),
    sa.Column('passport_expiry', sa.Date(), nullable=True),
    sa.Column('visa_status', sa.String(length=50), nullable=True),
    sa.Column('visa_expiry', sa.Date(), nullable=True),
    sa.Column('visa_type', sa.String(length=50), nullable=True),
    sa.Column('contract_document', sa.String(length=500), nullable=True),
    sa.Column('passport_copy', sa.String(length=500), nullable=True),
    sa.Column('visa_copy', sa.String(length=500), nullable=True),
    sa.Column('other_documents', sa.Text(), nullable=True),
    sa.Column('created_at', sa.DateTime(), nullable=True),
    sa.Column('updated_at', sa.DateTime(), nullable=True),
    sa.ForeignKeyConstraint(['department_id'], ['departments.id'], ),
    sa.ForeignKeyConstraint(['designation_id'], ['designations.id'], ),
    sa.ForeignKeyConstraint(['reporting_to_id'], ['employees.id'], ),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('user_id')
    )
    op.create_index(op.f('ix_employees_employee_code'), 'employees', ['employee_code'], unique=True)

    # Add head_id FK to departments now that employees exists
    op.create_foreign_key('fk_departments_head_id', 'departments', 'employees', ['head_id'], ['id'])

    op.create_table('teams',
    sa.Column('id', sa.UUID(), nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('description', sa.Text(), nullable=True),
    sa.Column('lead_id', sa.UUID(), nullable=True),
    sa.Column('created_at', sa.DateTime(), nullable=True),
    sa.Column('updated_at', sa.DateTime(), nullable=True),
    sa.ForeignKeyConstraint(['lead_id'], ['employees.id'], ),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('name')
    )

    op.create_table('team_members',
    sa.Column('team_id', sa.UUID(), nullable=False),
    sa.Column('employee_id', sa.UUID(), nullable=False),
    sa.ForeignKeyConstraint(['employee_id'], ['employees.id'], ondelete='CASCADE'),
    sa.ForeignKeyConstraint(['team_id'], ['teams.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('team_id', 'employee_id')
    )

    op.add_column('customers', sa.Column('account_manager_id', sa.UUID(), nullable=True))
    op.create_foreign_key('fk_customers_account_manager', 'customers', 'employees', ['account_manager_id'], ['id'])

    op.add_column('leads', sa.Column('assigned_team_id', sa.UUID(), nullable=True))
    op.create_foreign_key('fk_leads_assigned_team', 'leads', 'teams', ['assigned_team_id'], ['id'])

    op.drop_constraint(op.f('roles_name_key'), 'roles', type_='unique')
    op.create_index(op.f('ix_roles_name'), 'roles', ['name'], unique=True)

    op.add_column('tasks', sa.Column('team_id', sa.UUID(), nullable=True))
    op.create_foreign_key('fk_tasks_team', 'tasks', 'teams', ['team_id'], ['id'])


def downgrade() -> None:
    op.drop_constraint('fk_tasks_team', 'tasks', type_='foreignkey')
    op.drop_column('tasks', 'team_id')
    op.drop_index(op.f('ix_roles_name'), table_name='roles')
    op.create_unique_constraint(op.f('roles_name_key'), 'roles', ['name'])
    op.drop_constraint('fk_leads_assigned_team', 'leads', type_='foreignkey')
    op.drop_column('leads', 'assigned_team_id')
    op.drop_constraint('fk_customers_account_manager', 'customers', type_='foreignkey')
    op.drop_column('customers', 'account_manager_id')
    op.drop_table('team_members')
    op.drop_table('teams')
    op.drop_index(op.f('ix_employees_employee_code'), table_name='employees')
    op.drop_table('employees')
    op.drop_table('designations')
    op.drop_constraint('fk_departments_head_id', 'departments', type_='foreignkey')
    op.drop_index(op.f('ix_departments_name'), table_name='departments')
    op.drop_table('departments')

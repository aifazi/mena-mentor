"""add roles and user_roles tables with default roles

Revision ID: b1a2c3d4e5f6
Revises: 80d351354ac2
"""
import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = 'b1a2c3d4e5f6'
down_revision = '80d351354ac2'
branch_labels = None
depends_on = None


SUPER_ADMIN_PERMS = ','.join(
    [
        'dashboard:view', 'users:view', 'users:manage', 'roles:manage',
        'leads:view', 'leads:manage', 'reports:view', 'newsletter:manage',
        'mail:view', 'appointments:view', 'appointments:manage',
        'documents:view', 'documents:manage', 'applications:view',
        'applications:manage', 'customers:view', 'customers:manage',
        'invoices:view', 'invoices:manage', 'tasks:view', 'tasks:manage',
    ]
)

ADMIN_PERMS = ','.join(
    [
        'dashboard:view', 'users:view', 'users:manage', 'roles:manage',
        'leads:view', 'leads:manage', 'reports:view', 'newsletter:manage',
        'mail:view', 'appointments:view', 'appointments:manage',
        'documents:view', 'documents:manage', 'applications:view',
        'applications:manage', 'customers:view', 'customers:manage',
        'invoices:view', 'invoices:manage', 'tasks:view', 'tasks:manage',
    ]
)

SENIOR_PERMS = ','.join(
    [
        'dashboard:view', 'leads:view', 'leads:manage', 'reports:view',
        'appointments:view', 'appointments:manage', 'documents:view',
        'applications:view', 'applications:manage', 'customers:view',
        'tasks:view', 'tasks:manage',
    ]
)

CONSULTANT_PERMS = ','.join(
    [
        'dashboard:view', 'leads:view', 'appointments:view', 'documents:view',
        'applications:view', 'customers:view', 'tasks:view',
    ]
)

CUSTOMER_PERMS = ','.join(
    ['dashboard:view', 'documents:view', 'applications:view', 'appointments:view']
)


def upgrade():
    op.create_table(
        'roles',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('name', sa.String(50), unique=True, nullable=False),
        sa.Column('display_name', sa.String(100), nullable=False),
        sa.Column('description', sa.String(255), nullable=True),
        sa.Column('permissions', postgresql.ARRAY(sa.String), nullable=False),
        sa.Column('is_system', sa.Boolean(), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True),
    )

    op.create_table(
        'user_roles',
        sa.Column(
            'user_id',
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey('users.id', ondelete='CASCADE'),
            primary_key=True,
        ),
        sa.Column(
            'role_id',
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey('roles.id', ondelete='CASCADE'),
            primary_key=True,
        ),
    )

    bind = op.get_bind()
    bind.execute(
        sa.text(
            """
            INSERT INTO roles (id, name, display_name, description, permissions, is_system, created_at, updated_at)
            VALUES
              (gen_random_uuid(), 'super_admin', 'Super Admin', 'Full, unrestricted access to the platform.', :sa, true, now(), now()),
              (gen_random_uuid(), 'admin', 'Admin', 'Operational administration of users, leads and services.', :ad, true, now(), now()),
              (gen_random_uuid(), 'senior_consultant', 'Senior Consultant', 'Leads and manages consultant work.', :sc, true, now(), now()),
              (gen_random_uuid(), 'consultant', 'Consultant', 'Handles assigned leads, appointments and tasks.', :co, true, now(), now()),
              (gen_random_uuid(), 'customer', 'Customer', 'Owns applications, documents and appointments.', :cu, true, now(), now())
            """
        ),
        {
            'sa': SUPER_ADMIN_PERMS.split(','),
            'ad': ADMIN_PERMS.split(','),
            'sc': SENIOR_PERMS.split(','),
            'co': CONSULTANT_PERMS.split(','),
            'cu': CUSTOMER_PERMS.split(','),
        },
    )

    # Backfill: assign each user their current `role`.
    op.execute(
        sa.text(
            """
            INSERT INTO user_roles (user_id, role_id)
            SELECT u.id, r.id
            FROM users u
            JOIN roles r ON r.name = u.role
            ON CONFLICT (user_id, role_id) DO NOTHING;
            """
        )
    )


def downgrade():
    op.execute(sa.text("DROP TABLE IF EXISTS user_roles;"))
    op.execute(sa.text("DROP TABLE IF EXISTS roles;"))

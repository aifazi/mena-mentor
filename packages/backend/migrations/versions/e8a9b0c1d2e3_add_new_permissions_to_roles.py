"""add new permissions (employees, teams) to existing roles

Revision ID: e8a9b0c1d2e3
Revises: f7d6f2cbb7ed
Create Date: 2026-07-10 10:58:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ARRAY


# revision identifiers, used by Alembic.
revision: str = 'e8a9b0c1d2e3'
down_revision: Union[str, None] = 'f7d6f2cbb7ed'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


NEW_PERMISSIONS = [
    "employees:view", "employees:manage",
    "teams:view", "teams:manage", "teams:assign",
]

# For admin: also ensure roles:manage (missing from original seed migration b1a2c3d4e5f6)
ROLE_PERM_MAP = {
    "super_admin": NEW_PERMISSIONS,
    "admin": NEW_PERMISSIONS + ["roles:manage"],
    "senior_consultant": ["employees:view", "teams:view", "teams:assign"],
    "consultant": ["employees:view", "teams:view"],
}


def upgrade() -> None:
    conn = op.get_bind()
    result = conn.execute(
        sa.text("SELECT name, permissions FROM roles")
    )
    for name, perms in result:
        add = ROLE_PERM_MAP.get(name, [])
        if add:
            current = set(perms or [])
            updated = sorted(current | set(add))
            if updated != current:
                conn.execute(
                    sa.text("UPDATE roles SET permissions = :perms, updated_at = NOW() WHERE name = :name"),
                    {"perms": updated, "name": name},
                )


def downgrade() -> None:
    # Remove the new permissions from all roles
    conn = op.get_bind()
    result = conn.execute(
        sa.text("SELECT name, permissions FROM roles")
    )
    for name, perms in result:
        if perms:
            updated = sorted([p for p in perms if p not in NEW_PERMISSIONS])
            if updated != perms:
                conn.execute(
                    sa.text("UPDATE roles SET permissions = :perms, updated_at = NOW() WHERE name = :name"),
                    {"perms": updated, "name": name},
                )

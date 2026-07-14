"""add meeting_url to appointments

Revision ID: 80d351354ac2
Revises: ab6b6f94d442
Create Date: 2026-07-10 06:41:22.341269

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '80d351354ac2'
down_revision: Union[str, None] = 'ab6b6f94d442'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('appointments', sa.Column('meeting_url', sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column('appointments', 'meeting_url')

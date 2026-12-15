"""add availability actor columns to curriculum courses

Revision ID: ff8e9552430e
Revises: 7c1d2e3f4a5b
Create Date: 2026-12-15 20:07:14.662341

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ff8e9552430e'
down_revision: Union[str, Sequence[str], None] = '7c1d2e3f4a5b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE curriculum_courses "
        "ADD COLUMN IF NOT EXISTS availability_updated_by_id UUID"
    )
    op.execute(
        "ALTER TABLE curriculum_courses "
        "ADD COLUMN IF NOT EXISTS availability_role_label VARCHAR(30)"
    )
    op.execute(
        "ALTER TABLE curriculum_courses "
        "ADD COLUMN IF NOT EXISTS availability_updated_reason TEXT"
    )


def downgrade() -> None:
    op.execute(
        "ALTER TABLE curriculum_courses "
        "DROP COLUMN IF EXISTS availability_updated_reason"
    )
    op.execute(
        "ALTER TABLE curriculum_courses "
        "DROP COLUMN IF EXISTS availability_role_label"
    )
    op.execute(
        "ALTER TABLE curriculum_courses "
        "DROP COLUMN IF EXISTS availability_updated_by_id"
    )

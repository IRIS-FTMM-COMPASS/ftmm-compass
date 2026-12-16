"""drop elective vote priority

Revision ID: 04de53cd7fa6
Revises: 40ba6836f7f4
Create Date: 2026-12-16 14:34:33.087099

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '04de53cd7fa6'
down_revision: Union[str, Sequence[str], None] = '40ba6836f7f4'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("ALTER TABLE elective_course_votes DROP COLUMN IF EXISTS priority")


def downgrade() -> None:
    op.execute(
        "ALTER TABLE elective_course_votes "
        "ADD COLUMN IF NOT EXISTS priority SMALLINT NOT NULL DEFAULT 1"
    )

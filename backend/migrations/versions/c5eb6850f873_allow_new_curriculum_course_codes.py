"""allow new curriculum course codes

Revision ID: c5eb6850f873
Revises: ff8e9552430e
Create Date: 2026-12-17 14:19:22.478519

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'c5eb6850f873'
down_revision: Union[str, Sequence[str], None] = 'ff8e9552430e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Allow official 2025/2026 curriculum codes (prefix + 8 digits)."""
    op.execute("ALTER TABLE courses DROP CONSTRAINT IF EXISTS courses_code_format_check")
    op.execute(
        "ALTER TABLE courses ADD CONSTRAINT courses_code_format_check "
        "CHECK (course_code ~ '^[A-Z]+[0-9]{3,8}$')"
    )


def downgrade() -> None:
    """Restore legacy 3-4 digit course code format."""
    op.execute("ALTER TABLE courses DROP CONSTRAINT IF EXISTS courses_code_format_check")
    op.execute(
        "ALTER TABLE courses ADD CONSTRAINT courses_code_format_check "
        "CHECK (course_code ~ '^[A-Z]+[0-9]{3,4}$')"
    )

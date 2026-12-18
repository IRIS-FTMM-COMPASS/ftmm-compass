"""add academic period pre krs

Revision ID: e26ed5bda3fd
Revises: c5eb6850f873
Create Date: 2026-12-17 22:21:40.599445

"""
from typing import Sequence, Union

from alembic import op


# revision identifiers, used by Alembic.
revision: str = 'e26ed5bda3fd'
down_revision: Union[str, Sequence[str], None] = 'c5eb6850f873'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.execute(
        "ALTER TABLE academic_periods "
        "ADD COLUMN IF NOT EXISTS is_pre_krs BOOLEAN NOT NULL DEFAULT false"
    )
    op.execute(
        """
        UPDATE student_profiles sp
        SET current_semester = LEAST(
            14,
            GREATEST(
                1,
                (ap.academic_year_start - sp.admission_year) * 2
                + CASE WHEN LOWER(ap.term) = 'ganjil' THEN 1 ELSE 0 END
            )
        )
        FROM (
            SELECT academic_year_start, term
            FROM academic_periods
            WHERE is_active
            ORDER BY academic_year_start DESC, created_at DESC
            LIMIT 1
        ) ap
        """
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("ALTER TABLE academic_periods DROP COLUMN IF EXISTS is_pre_krs")

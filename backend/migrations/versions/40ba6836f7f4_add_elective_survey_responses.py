"""add elective survey responses

Revision ID: 40ba6836f7f4
Revises: ff8e9552430e
Create Date: 2026-12-16 14:11:18.786350

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '40ba6836f7f4'
down_revision: Union[str, Sequence[str], None] = 'ff8e9552430e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE IF NOT EXISTS elective_survey_responses (
            response_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            polling_period_id UUID NOT NULL
                REFERENCES elective_polling_periods (polling_period_id) ON DELETE CASCADE,
            user_id UUID NOT NULL REFERENCES users (user_id) ON DELETE CASCADE,
            other_course_text TEXT,
            retake_text TEXT,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            CONSTRAINT uq_elective_survey_responses_period_user
                UNIQUE (polling_period_id, user_id)
        )
        """)


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS elective_survey_responses")

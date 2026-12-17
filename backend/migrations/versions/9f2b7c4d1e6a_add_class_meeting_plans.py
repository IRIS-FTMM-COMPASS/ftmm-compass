"""create class meeting plans

Revision ID: 9f2b7c4d1e6a
Revises: 04de53cd7fa6
Create Date: 2026-12-17 00:00:00.000000

"""
from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "9f2b7c4d1e6a"
down_revision: str | Sequence[str] | None = "04de53cd7fa6"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS class_meeting_plans (
            meeting_plan_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            class_section_id UUID NOT NULL REFERENCES class_sections(class_section_id) ON DELETE CASCADE,
            meeting_number SMALLINT NOT NULL CHECK (meeting_number BETWEEN 1 AND 16),
            material VARCHAR(500) NULL,
            instructor_reference_id UUID NULL REFERENCES course_instructor_references(instructor_reference_id) ON DELETE SET NULL,
            updated_by UUID NULL REFERENCES users(user_id) ON DELETE SET NULL,
            updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
            CONSTRAINT uq_class_meeting_plan_number UNIQUE (class_section_id, meeting_number)
        )
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS class_meeting_plans")

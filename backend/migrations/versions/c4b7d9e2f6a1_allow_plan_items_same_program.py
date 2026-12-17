"""allow degree plan items from any curriculum in the same study program

Revision ID: c4b7d9e2f6a1
Revises: 9f2b7c4d1e6a
Create Date: 2026-12-17 00:00:00.000000

"""
from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "c4b7d9e2f6a1"
down_revision: str | Sequence[str] | None = "9f2b7c4d1e6a"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_UPGRADE_SQL = """
CREATE OR REPLACE FUNCTION validate_degree_plan_item()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_plan_curriculum uuid;
    v_course_curriculum uuid;
    v_plan_program uuid;
    v_course_program uuid;
    v_term varchar(20);
BEGIN
    SELECT sca.curriculum_id
    INTO v_plan_curriculum
    FROM degree_plans dp
    JOIN student_curriculum_assignments sca
      ON sca.student_curriculum_assignment_id = dp.student_curriculum_assignment_id
    WHERE dp.degree_plan_id = NEW.degree_plan_id;

    SELECT curriculum_id, term
    INTO v_course_curriculum, v_term
    FROM curriculum_courses
    WHERE curriculum_course_id = NEW.curriculum_course_id;

    IF v_plan_curriculum IS NULL OR v_course_curriculum IS NULL THEN
        RAISE EXCEPTION 'degree plan item must belong to the degree plan curriculum';
    END IF;

    SELECT study_program_id INTO v_plan_program
    FROM curricula WHERE curriculum_id = v_plan_curriculum;

    SELECT study_program_id INTO v_course_program
    FROM curricula WHERE curriculum_id = v_course_curriculum;

    IF v_plan_program IS NULL OR v_course_program IS NULL OR v_plan_program <> v_course_program THEN
        RAISE EXCEPTION 'degree plan item must belong to the degree plan program';
    END IF;

    IF (v_term = 'ganjil' AND NEW.planned_semester % 2 <> 1)
       OR (v_term = 'genap' AND NEW.planned_semester % 2 <> 0) THEN
        RAISE EXCEPTION 'planned semester does not match the curriculum course term parity';
    END IF;

    RETURN NEW;
END;
$$;
"""

_DOWNGRADE_SQL = """
CREATE OR REPLACE FUNCTION validate_degree_plan_item()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_plan_curriculum uuid;
    v_course_curriculum uuid;
    v_term varchar(20);
BEGIN
    SELECT sca.curriculum_id
    INTO v_plan_curriculum
    FROM degree_plans dp
    JOIN student_curriculum_assignments sca
      ON sca.student_curriculum_assignment_id = dp.student_curriculum_assignment_id
    WHERE dp.degree_plan_id = NEW.degree_plan_id;

    SELECT curriculum_id, term
    INTO v_course_curriculum, v_term
    FROM curriculum_courses
    WHERE curriculum_course_id = NEW.curriculum_course_id;

    IF v_plan_curriculum IS NULL OR v_course_curriculum IS NULL OR v_plan_curriculum <> v_course_curriculum THEN
        RAISE EXCEPTION 'degree plan item must belong to the degree plan curriculum';
    END IF;

    IF (v_term = 'ganjil' AND NEW.planned_semester % 2 <> 1)
       OR (v_term = 'genap' AND NEW.planned_semester % 2 <> 0) THEN
        RAISE EXCEPTION 'planned semester does not match the curriculum course term parity';
    END IF;

    RETURN NEW;
END;
$$;
"""


def upgrade() -> None:
    op.execute(_UPGRADE_SQL)


def downgrade() -> None:
    op.execute(_DOWNGRADE_SQL)

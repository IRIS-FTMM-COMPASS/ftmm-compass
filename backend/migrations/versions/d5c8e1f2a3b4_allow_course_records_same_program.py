"""allow course records from any curriculum in the same study program

Revision ID: d5c8e1f2a3b4
Revises: c4b7d9e2f6a1
Create Date: 2026-12-17 00:00:00.000000

"""
from collections.abc import Sequence

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "d5c8e1f2a3b4"
down_revision: str | Sequence[str] | None = "c4b7d9e2f6a1"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_UPGRADE_SQL = """
CREATE OR REPLACE FUNCTION validate_student_course_record()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_assignment_user uuid;
    v_assignment_program uuid;
    v_course_program uuid;
    v_grade_passing boolean;
BEGIN
    SELECT sca.user_id, c.study_program_id
    INTO v_assignment_user, v_assignment_program
    FROM student_curriculum_assignments sca
    JOIN curricula c ON c.curriculum_id = sca.curriculum_id
    WHERE sca.student_curriculum_assignment_id = NEW.student_curriculum_assignment_id;

    IF v_assignment_user IS NULL OR v_assignment_user <> NEW.user_id THEN
        RAISE EXCEPTION 'student course record assignment must belong to the record user';
    END IF;

    SELECT c.study_program_id INTO v_course_program
    FROM curriculum_courses cc
    JOIN curricula c ON c.curriculum_id = cc.curriculum_id
    WHERE cc.curriculum_course_id = NEW.curriculum_course_id;

    IF v_assignment_program IS NULL OR v_course_program IS NULL
       OR v_assignment_program <> v_course_program THEN
        RAISE EXCEPTION 'student course record course must belong to the assignment program';
    END IF;

    IF NEW.record_status IN ('taking', 'transferred') THEN
        IF NEW.final_grade IS NOT NULL THEN
            RAISE EXCEPTION '% records must not have final_grade', NEW.record_status;
        END IF;
    ELSE
        IF NEW.final_grade IS NULL THEN
            RAISE EXCEPTION '% records require final_grade', NEW.record_status;
        END IF;
        SELECT is_passing INTO v_grade_passing FROM grade_scale WHERE grade_label = NEW.final_grade;
        IF NEW.record_status = 'passed' AND NOT v_grade_passing THEN
            RAISE EXCEPTION 'passed record requires a passing grade';
        ELSIF NEW.record_status = 'failed' AND v_grade_passing THEN
            RAISE EXCEPTION 'failed record requires a non-passing grade';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;
"""

_DOWNGRADE_SQL = """
CREATE OR REPLACE FUNCTION validate_student_course_record()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_assignment_user uuid;
    v_assignment_curriculum uuid;
    v_course_curriculum uuid;
    v_grade_passing boolean;
BEGIN
    SELECT user_id, curriculum_id
    INTO v_assignment_user, v_assignment_curriculum
    FROM student_curriculum_assignments
    WHERE student_curriculum_assignment_id = NEW.student_curriculum_assignment_id;

    IF v_assignment_user IS NULL OR v_assignment_user <> NEW.user_id THEN
        RAISE EXCEPTION 'student course record assignment must belong to the record user';
    END IF;

    SELECT curriculum_id INTO v_course_curriculum
    FROM curriculum_courses WHERE curriculum_course_id = NEW.curriculum_course_id;

    IF v_assignment_curriculum <> v_course_curriculum THEN
        RAISE EXCEPTION 'student course record course must belong to the assignment curriculum';
    END IF;

    IF NEW.record_status IN ('taking', 'transferred') THEN
        IF NEW.final_grade IS NOT NULL THEN
            RAISE EXCEPTION '% records must not have final_grade', NEW.record_status;
        END IF;
    ELSE
        IF NEW.final_grade IS NULL THEN
            RAISE EXCEPTION '% records require final_grade', NEW.record_status;
        END IF;
        SELECT is_passing INTO v_grade_passing FROM grade_scale WHERE grade_label = NEW.final_grade;
        IF NEW.record_status = 'passed' AND NOT v_grade_passing THEN
            RAISE EXCEPTION 'passed record requires a passing grade';
        ELSIF NEW.record_status = 'failed' AND v_grade_passing THEN
            RAISE EXCEPTION 'failed record requires a non-passing grade';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;
"""


def upgrade() -> None:
    op.execute(_UPGRADE_SQL)


def downgrade() -> None:
    op.execute(_DOWNGRADE_SQL)

"""drop faculty_staff role, add operational deadlines and PDB schedule

Revision ID: f4b1c2d3e4a5
Revises: e26ed5bda3fd
Create Date: 2026-12-18 00:00:00.000000

"""
from collections.abc import Sequence

from alembic import op

revision: str = "f4b1c2d3e4a5"
down_revision: str | Sequence[str] | None = "e26ed5bda3fd"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


_VALIDATE_STAFF_WITHOUT_FACULTY = """
CREATE OR REPLACE FUNCTION validate_staff_actor_column()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_actor_text text;
    v_actor_id uuid;
    v_role varchar(30);
    v_active boolean;
BEGIN
    v_actor_text := to_jsonb(NEW) ->> TG_ARGV[0];
    IF v_actor_text IS NULL OR v_actor_text = '' THEN
        RETURN NEW;
    END IF;

    v_actor_id := v_actor_text::uuid;
    SELECT role, is_active INTO v_role, v_active FROM users WHERE user_id = v_actor_id;

    IF v_role IS NULL OR NOT v_active OR v_role NOT IN ('lecturer','admin') THEN
        RAISE EXCEPTION '% must reference an active lecturer/admin user', TG_ARGV[0];
    END IF;
    RETURN NEW;
END;
$$;
"""

_VALIDATE_STAFF_WITH_FACULTY = """
CREATE OR REPLACE FUNCTION validate_staff_actor_column()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_actor_text text;
    v_actor_id uuid;
    v_role varchar(30);
    v_active boolean;
BEGIN
    v_actor_text := to_jsonb(NEW) ->> TG_ARGV[0];
    IF v_actor_text IS NULL OR v_actor_text = '' THEN
        RETURN NEW;
    END IF;

    v_actor_id := v_actor_text::uuid;
    SELECT role, is_active INTO v_role, v_active FROM users WHERE user_id = v_actor_id;

    IF v_role IS NULL OR NOT v_active OR v_role NOT IN ('lecturer','faculty_staff','admin') THEN
        RAISE EXCEPTION '% must reference an active lecturer/faculty_staff/admin user', TG_ARGV[0];
    END IF;
    RETURN NEW;
END;
$$;
"""

_VALIDATE_ASSIGNMENT_WITHOUT_FACULTY = """
CREATE OR REPLACE FUNCTION validate_student_curriculum_assignment()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_profile_program uuid;
    v_curriculum_program uuid;
BEGIN
    SELECT study_program_id INTO v_profile_program FROM student_profiles WHERE user_id = NEW.user_id;
    IF v_profile_program IS NULL THEN
        RAISE EXCEPTION 'student profile does not exist for user %', NEW.user_id;
    END IF;

    IF TG_OP = 'UPDATE' AND OLD.is_current AND NOT NEW.is_current THEN
        RETURN NEW;
    END IF;

    SELECT study_program_id INTO v_curriculum_program FROM curricula WHERE curriculum_id = NEW.curriculum_id;
    IF v_curriculum_program IS NULL OR v_profile_program <> v_curriculum_program THEN
        RAISE EXCEPTION 'assigned curriculum must belong to the student profile study program';
    END IF;

    IF NEW.assignment_source = 'student_change' AND NEW.assigned_by_user_id IS DISTINCT FROM NEW.user_id THEN
        RAISE EXCEPTION 'student_change must be initiated by the same user';
    END IF;

    IF NEW.assignment_source = 'admin_override' THEN
        IF NEW.assigned_by_user_id IS NULL OR NOT EXISTS (
            SELECT 1 FROM users u
            WHERE u.user_id = NEW.assigned_by_user_id
              AND u.role IN ('admin')
              AND u.is_active
        ) THEN
            RAISE EXCEPTION 'admin_override requires an active admin actor';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;
"""

_VALIDATE_ASSIGNMENT_WITH_FACULTY = """
CREATE OR REPLACE FUNCTION validate_student_curriculum_assignment()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_profile_program uuid;
    v_curriculum_program uuid;
BEGIN
    SELECT study_program_id INTO v_profile_program FROM student_profiles WHERE user_id = NEW.user_id;
    IF v_profile_program IS NULL THEN
        RAISE EXCEPTION 'student profile does not exist for user %', NEW.user_id;
    END IF;

    IF TG_OP = 'UPDATE' AND OLD.is_current AND NOT NEW.is_current THEN
        RETURN NEW;
    END IF;

    SELECT study_program_id INTO v_curriculum_program FROM curricula WHERE curriculum_id = NEW.curriculum_id;
    IF v_curriculum_program IS NULL OR v_profile_program <> v_curriculum_program THEN
        RAISE EXCEPTION 'assigned curriculum must belong to the student profile study program';
    END IF;

    IF NEW.assignment_source = 'student_change' AND NEW.assigned_by_user_id IS DISTINCT FROM NEW.user_id THEN
        RAISE EXCEPTION 'student_change must be initiated by the same user';
    END IF;

    IF NEW.assignment_source = 'admin_override' THEN
        IF NEW.assigned_by_user_id IS NULL OR NOT EXISTS (
            SELECT 1 FROM users u
            WHERE u.user_id = NEW.assigned_by_user_id
              AND u.role IN ('faculty_staff','admin')
              AND u.is_active
        ) THEN
            RAISE EXCEPTION 'admin_override requires an active faculty_staff/admin actor';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;
"""


def upgrade() -> None:
    op.execute("ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check")
    op.execute("UPDATE users SET role = 'admin' WHERE role = 'faculty_staff'")
    op.execute(
        """
        ALTER TABLE users
        ADD CONSTRAINT users_role_check
        CHECK (role IN ('student', 'lecturer', 'admin'))
        """
    )
    op.execute(_VALIDATE_STAFF_WITHOUT_FACULTY)
    op.execute(_VALIDATE_ASSIGNMENT_WITHOUT_FACULTY)

    op.execute(
        """
        ALTER TABLE schedule_period_settings
        ADD COLUMN IF NOT EXISTS course_management_deadline TIMESTAMPTZ
        """
    )
    op.execute(
        """
        ALTER TABLE schedule_period_settings
        ADD COLUMN IF NOT EXISTS pjmk_deadline TIMESTAMPTZ
        """
    )

    op.execute(
        """
        CREATE TABLE IF NOT EXISTS pdb_schedule_entries (
            entry_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            course_id UUID NOT NULL REFERENCES courses(course_id) ON DELETE CASCADE,
            class_label VARCHAR(30) NOT NULL DEFAULT 'A',
            day_of_week SMALLINT NOT NULL,
            start_hour SMALLINT NOT NULL,
            end_hour SMALLINT NOT NULL,
            room_name VARCHAR(100) NOT NULL,
            lecturer_id UUID REFERENCES users(user_id) ON DELETE SET NULL,
            notes VARCHAR(500),
            updated_by UUID REFERENCES users(user_id) ON DELETE SET NULL,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            CONSTRAINT pdb_schedule_day_check
                CHECK (day_of_week BETWEEN 1 AND 5),
            CONSTRAINT pdb_schedule_hours_check
                CHECK (start_hour >= 7 AND end_hour <= 17 AND end_hour > start_hour)
        )
        """
    )
    op.execute(
        """
        CREATE INDEX IF NOT EXISTS idx_pdb_schedule_entries_time
        ON pdb_schedule_entries(day_of_week, start_hour)
        """
    )


def downgrade() -> None:
    op.execute("DROP TABLE IF EXISTS pdb_schedule_entries")
    op.execute(
        "ALTER TABLE schedule_period_settings DROP COLUMN IF EXISTS pjmk_deadline"
    )
    op.execute(
        "ALTER TABLE schedule_period_settings DROP COLUMN IF EXISTS course_management_deadline"
    )
    op.execute(_VALIDATE_STAFF_WITH_FACULTY)
    op.execute(_VALIDATE_ASSIGNMENT_WITH_FACULTY)
    op.execute("ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check")
    op.execute(
        """
        ALTER TABLE users
        ADD CONSTRAINT users_role_check
        CHECK (role IN ('student', 'lecturer', 'faculty_staff', 'admin'))
        """
    )

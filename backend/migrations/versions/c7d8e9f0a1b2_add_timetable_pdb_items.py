"""add timetable PDB items for student active schedules

Revision ID: c7d8e9f0a1b2
Revises: f4b1c2d3e4a5
Create Date: 2026-12-18 00:00:00.000000

"""
from collections.abc import Sequence

from alembic import op

revision: str = "c7d8e9f0a1b2"
down_revision: str | Sequence[str] | None = "f4b1c2d3e4a5"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


_VALIDATE_TIMETABLE_WITH_PDB = """
CREATE OR REPLACE FUNCTION validate_timetable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_assignment_user uuid;
    v_assignment_current boolean;
BEGIN
    SELECT user_id, is_current
    INTO v_assignment_user, v_assignment_current
    FROM student_curriculum_assignments
    WHERE student_curriculum_assignment_id = NEW.student_curriculum_assignment_id;

    IF v_assignment_user IS NULL OR v_assignment_user <> NEW.user_id THEN
        RAISE EXCEPTION 'timetable curriculum assignment must belong to the timetable user';
    END IF;

    IF NEW.is_active AND NOT v_assignment_current THEN
        RAISE EXCEPTION 'an active timetable must use the current curriculum assignment';
    END IF;

    IF NEW.is_active AND NOT (
        EXISTS (
            SELECT 1 FROM timetable_items ti
            WHERE ti.timetable_id = NEW.timetable_id
        ) OR EXISTS (
            SELECT 1 FROM timetable_pdb_items tpi
            WHERE tpi.timetable_id = NEW.timetable_id
        )
    ) THEN
        RAISE EXCEPTION 'cannot activate an empty timetable';
    END IF;

    IF NEW.is_active AND EXISTS (
        SELECT 1
        FROM (
            SELECT DISTINCT oc.course_offering_id
            FROM timetable_items ti
            JOIN class_sections cs ON cs.class_section_id = ti.class_section_id
            JOIN offering_components oc ON oc.offering_component_id = cs.offering_component_id
            WHERE ti.timetable_id = NEW.timetable_id
        ) selected_offering
        JOIN offering_components required_component
          ON required_component.course_offering_id = selected_offering.course_offering_id
         AND required_component.is_required
        WHERE NOT EXISTS (
            SELECT 1
            FROM timetable_items ti2
            JOIN class_sections cs2 ON cs2.class_section_id = ti2.class_section_id
            WHERE ti2.timetable_id = NEW.timetable_id
              AND cs2.offering_component_id = required_component.offering_component_id
        )
    ) THEN
        RAISE EXCEPTION 'active timetable is missing a required offering component';
    END IF;

    RETURN NEW;
END;
$$;
"""

_VALIDATE_TIMETABLE_BASELINE = """
CREATE OR REPLACE FUNCTION validate_timetable()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_assignment_user uuid;
    v_assignment_current boolean;
BEGIN
    SELECT user_id, is_current
    INTO v_assignment_user, v_assignment_current
    FROM student_curriculum_assignments
    WHERE student_curriculum_assignment_id = NEW.student_curriculum_assignment_id;

    IF v_assignment_user IS NULL OR v_assignment_user <> NEW.user_id THEN
        RAISE EXCEPTION 'timetable curriculum assignment must belong to the timetable user';
    END IF;

    IF NEW.is_active AND NOT v_assignment_current THEN
        RAISE EXCEPTION 'an active timetable must use the current curriculum assignment';
    END IF;

    IF NEW.is_active AND NOT EXISTS (
        SELECT 1 FROM timetable_items ti WHERE ti.timetable_id = NEW.timetable_id
    ) THEN
        RAISE EXCEPTION 'cannot activate an empty timetable';
    END IF;

    IF NEW.is_active AND EXISTS (
        SELECT 1
        FROM (
            SELECT DISTINCT oc.course_offering_id
            FROM timetable_items ti
            JOIN class_sections cs ON cs.class_section_id = ti.class_section_id
            JOIN offering_components oc ON oc.offering_component_id = cs.offering_component_id
            WHERE ti.timetable_id = NEW.timetable_id
        ) selected_offering
        JOIN offering_components required_component
          ON required_component.course_offering_id = selected_offering.course_offering_id
         AND required_component.is_required
        WHERE NOT EXISTS (
            SELECT 1
            FROM timetable_items ti2
            JOIN class_sections cs2 ON cs2.class_section_id = ti2.class_section_id
            WHERE ti2.timetable_id = NEW.timetable_id
              AND cs2.offering_component_id = required_component.offering_component_id
        )
    ) THEN
        RAISE EXCEPTION 'active timetable is missing a required offering component';
    END IF;

    RETURN NEW;
END;
$$;
"""

_VALIDATE_PDB_ITEM = """
CREATE OR REPLACE FUNCTION validate_timetable_pdb_item()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
    v_curriculum uuid;
    v_course uuid;
    v_eligible boolean;
    v_duplicate boolean;
BEGIN
    SELECT sca.curriculum_id
    INTO v_curriculum
    FROM timetables t
    JOIN student_curriculum_assignments sca
      ON sca.student_curriculum_assignment_id = t.student_curriculum_assignment_id
    WHERE t.timetable_id = NEW.timetable_id;

    SELECT course_id
    INTO v_course
    FROM pdb_schedule_entries
    WHERE entry_id = NEW.pdb_entry_id;

    IF v_curriculum IS NULL OR v_course IS NULL THEN
        RAISE EXCEPTION 'timetable PDB entry must exist on an existing timetable';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM curriculum_courses cc
        WHERE cc.curriculum_id = v_curriculum
          AND cc.course_id = v_course
          AND cc.course_scope IN ('universitas', 'fakultas')
          AND cc.is_active
    ) INTO v_eligible;

    IF NOT v_eligible THEN
        RAISE EXCEPTION 'selected PDB entry is not eligible for the timetable curriculum';
    END IF;

    SELECT EXISTS (
        SELECT 1
        FROM timetable_pdb_items tpi
        JOIN pdb_schedule_entries pe ON pe.entry_id = tpi.pdb_entry_id
        WHERE tpi.timetable_id = NEW.timetable_id
          AND pe.course_id = v_course
          AND tpi.timetable_pdb_item_id <> NEW.timetable_pdb_item_id
    ) INTO v_duplicate;

    IF v_duplicate THEN
        RAISE EXCEPTION 'a timetable can select at most one PDB class per course';
    END IF;

    RETURN NEW;
END;
$$;
"""


def upgrade() -> None:
    op.execute(
        """
        CREATE TABLE IF NOT EXISTS timetable_pdb_items (
            timetable_pdb_item_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            timetable_id uuid NOT NULL REFERENCES timetables(timetable_id) ON DELETE RESTRICT,
            pdb_entry_id uuid NOT NULL REFERENCES pdb_schedule_entries(entry_id) ON DELETE CASCADE,
            created_at timestamptz NOT NULL DEFAULT now(),
            CONSTRAINT timetable_pdb_items_entry_unique UNIQUE (timetable_id, pdb_entry_id)
        )
        """
    )
    op.execute(
        """
        CREATE INDEX IF NOT EXISTS idx_timetable_pdb_items_timetable_id
        ON timetable_pdb_items(timetable_id)
        """
    )
    op.execute(
        """
        CREATE INDEX IF NOT EXISTS idx_timetable_pdb_items_pdb_entry_id
        ON timetable_pdb_items(pdb_entry_id)
        """
    )
    op.execute(_VALIDATE_TIMETABLE_WITH_PDB)
    op.execute(_VALIDATE_PDB_ITEM)
    op.execute(
        """
        DROP TRIGGER IF EXISTS trg_timetable_pdb_items_guard_active
        ON timetable_pdb_items
        """
    )
    op.execute(
        """
        CREATE TRIGGER trg_timetable_pdb_items_guard_active
        BEFORE INSERT OR UPDATE OR DELETE ON timetable_pdb_items
        FOR EACH ROW EXECUTE FUNCTION guard_active_timetable_item_mutation()
        """
    )
    op.execute(
        """
        DROP TRIGGER IF EXISTS trg_timetable_pdb_items_validate
        ON timetable_pdb_items
        """
    )
    op.execute(
        """
        CREATE TRIGGER trg_timetable_pdb_items_validate
        BEFORE INSERT OR UPDATE ON timetable_pdb_items
        FOR EACH ROW EXECUTE FUNCTION validate_timetable_pdb_item()
        """
    )


def downgrade() -> None:
    op.execute(
        "DROP TRIGGER IF EXISTS trg_timetable_pdb_items_validate ON timetable_pdb_items"
    )
    op.execute(
        "DROP TRIGGER IF EXISTS trg_timetable_pdb_items_guard_active ON timetable_pdb_items"
    )
    op.execute("DROP FUNCTION IF EXISTS validate_timetable_pdb_item()")
    op.execute("DROP TABLE IF EXISTS timetable_pdb_items")
    op.execute(_VALIDATE_TIMETABLE_BASELINE)

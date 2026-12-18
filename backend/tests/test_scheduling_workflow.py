"""End-to-end HTTP workflow for period-scoped lecturer scheduling."""

import json
import uuid
from datetime import time
from typing import Any

import pytest
from sqlalchemy import func, select, text, update
from sqlalchemy.orm import selectinload
from auth import get_password_hash
from models import (
    AcademicPeriod,
    ClassInstructorAssignment,
    ClassSchedule,
    ClassSection,
    Course,
    CourseInstructorReference,
    CourseOffering,
    CourseOfferingEligibility,
    Curriculum,
    CurriculumCourse,
    LecturerProfile,
    OfferingComponent,
    Room,
    ScheduleEditLog,
    SchedulePeriodLock,
    SchedulePeriodSettings,
    ScheduleProgramStatus,
    ScheduleRun,
    StudyProgram,
    User,
)
from tests.conftest import SEEDED_PJ, ensure_generation_ready
from tests.test_scheduling_assignments import _login, _own_group, _preview, _save

V1 = "/api/v1"
LEGACY = "/api"
BASE = f"{V1}/scheduling"


@pytest.fixture
def workflow_case(client, db_session) -> dict[str, Any]:
    async def setup():
        label = uuid.uuid4().hex[:8]
        max_year = (
            await db_session.execute(
                select(func.max(AcademicPeriod.academic_year_start))
            )
        ).scalar()
        year = int(max_year or 2026) + 50

        # Dashboard reads only the active period; isolated_db rolls this switch back.
        await db_session.execute(
            update(AcademicPeriod)
            .where(AcademicPeriod.is_active.is_(True))
            .values(is_active=False)
        )
        period = AcademicPeriod(
            academic_year_start=year,
            semester_number=1,
            term="ganjil",
            is_active=True,
        )
        db_session.add(period)
        await db_session.flush()

        pj = (
            (
                await db_session.execute(
                    select(User)
                    .options(selectinload(User.lecturer_profile))
                    .where(User.email == SEEDED_PJ[0])
                )
            )
            .scalars()
            .one()
        )
        assert pj.lecturer_profile is not None
        program_id = pj.lecturer_profile.study_program_id
        program_code = (
            await db_session.execute(
                select(StudyProgram.program_code).where(
                    StudyProgram.study_program_id == program_id
                )
            )
        ).scalar_one()
        other_program_id = (
            await db_session.execute(
                select(StudyProgram.study_program_id)
                .where(StudyProgram.program_code == "TRKB")
                .limit(1)
            )
        ).scalar_one()
        assert other_program_id != program_id

        ordinary = User(
            email=f"workflow.ordinary.{label}@ftmm.unair.ac.id",
            full_name=f"Dosen Biasa Workflow {label}",
            role="lecturer",
            is_active=True,
            password_hash=get_password_hash(SEEDED_PJ[1]),
        )
        db_session.add(ordinary)
        await db_session.flush()
        db_session.add(
            LecturerProfile(
                user_id=ordinary.user_id,
                study_program_id=program_id,
                is_program_coordinator=False,
            )
        )

        async def course(owner_id: uuid.UUID, prefix: str):
            curriculum = Curriculum(
                study_program_id=owner_id,
                curriculum_name=f"Kurikulum Workflow {prefix} {label}",
                curriculum_year=year,
                is_active=True,
            )
            db_session.add(curriculum)
            await db_session.flush()
            number = uuid.uuid4().int % 10_000
            code = f"{prefix}{number:04d}"
            while (
                await db_session.execute(
                    select(Course.course_id).where(Course.course_code == code)
                )
            ).first() is not None:
                number = (number + 1) % 10_000
                code = f"{prefix}{number:04d}"
            course_row = Course(
                course_code=code,
                course_name=f"Mata Kuliah Workflow {prefix}",
                is_active=True,
            )
            db_session.add(course_row)
            await db_session.flush()
            curriculum_course = CurriculumCourse(
                curriculum_id=curriculum.curriculum_id,
                course_id=course_row.course_id,
                credits_total=3,
                recommended_semester=1,
                term="ganjil",
                course_type="wajib",
                course_scope="program_studi",
                is_active=True,
            )
            offering = CourseOffering(
                academic_period_id=period.academic_period_id,
                course_id=course_row.course_id,
                offering_code=f"{prefix}-{label}",
            )
            db_session.add_all([curriculum_course, offering])
            await db_session.flush()
            db_session.add(
                CourseOfferingEligibility(
                    course_offering_id=offering.course_offering_id,
                    curriculum_course_id=curriculum_course.curriculum_course_id,
                )
            )
            component = OfferingComponent(
                course_offering_id=offering.course_offering_id,
                component_code="KULIAH",
                component_type="lecture",
            )
            db_session.add(component)
            await db_session.flush()
            return curriculum_course, component, code

        curriculum_course, component, course_code = await course(program_id, "WF")
        other_cc, other_component, _ = await course(other_program_id, "WL")
        sections = []
        for section_code in ("A", "B"):
            section = ClassSection(
                offering_component_id=component.offering_component_id,
                section_code=section_code,
                capacity=40,
                enrollment_status="open",
            )
            db_session.add(section)
            await db_session.flush()
            sections.append(section)
        other_section = ClassSection(
            offering_component_id=other_component.offering_component_id,
            section_code="X",
            capacity=40,
            enrollment_status="open",
        )
        db_session.add(other_section)
        await db_session.flush()

        room = Room(
            room_code=f"000-WF-{label}",
            capacity=80,
            owner_study_program_id=program_id,
            is_active=True,
        )
        other_room = Room(
            room_code=f"ZZZ-WF-{label}",
            capacity=80,
            owner_study_program_id=other_program_id,
            is_active=True,
        )
        db_session.add_all([room, other_room])
        await db_session.flush()
        other_schedule = ClassSchedule(
            class_section_id=other_section.class_section_id,
            day_of_week=1,
            start_time=time(7),
            end_time=time(10),
            room_id=other_room.room_id,
            room_name=other_room.room_code,
        )
        db_session.add(other_schedule)
        other_lecturer = (
            (
                await db_session.execute(
                    select(User)
                    .join(
                        LecturerProfile,
                        LecturerProfile.user_id == User.user_id,
                    )
                    .where(
                        LecturerProfile.study_program_id == other_program_id,
                        User.role == "lecturer",
                        User.is_active.is_(True),
                    )
                    .limit(1)
                )
            )
            .scalars()
            .one()
        )
        db_session.add(
            CourseInstructorReference(
                curriculum_course_id=other_cc.curriculum_course_id,
                academic_period_id=period.academic_period_id,
                instructor_name=other_lecturer.full_name,
                instructor_role="pjmk",
                user_id=other_lecturer.user_id,
                position=1,
            )
        )
        db_session.add(
            ClassInstructorAssignment(
                class_section_id=other_section.class_section_id,
                academic_period_id=period.academic_period_id,
                user_id=other_lecturer.user_id,
                source="manual",
                is_pinned=True,
                is_active=True,
                assigned_by=pj.user_id,
            )
        )
        db_session.add_all(
            [
                SchedulePeriodSettings(
                    academic_period_id=period.academic_period_id,
                    study_program_id=None,
                    input_revision=0,
                ),
                SchedulePeriodSettings(
                    academic_period_id=period.academic_period_id,
                    study_program_id=program_id,
                    input_revision=0,
                ),
            ]
        )
        await ensure_generation_ready(db_session, period.academic_period_id)
        await db_session.commit()
        return {
            "period_id": period.academic_period_id,
            "program_id": program_id,
            "program_code": program_code,
            "curriculum_course_id": curriculum_course.curriculum_course_id,
            "course_code": course_code,
            "section_ids": [section.class_section_id for section in sections],
            "other_section_id": other_section.class_section_id,
            "room_id": room.room_id,
            "room_code": room.room_code,
            "other_schedule_id": other_schedule.class_schedule_id,
            "pj_id": pj.user_id,
            "pj_name": pj.full_name,
            "ordinary_email": ordinary.email,
        }

    return client.portal.call(setup)


async def _workflow_state(db_session, case: dict[str, Any], run_id=None):
    section_ids = [*case["section_ids"], case["other_section_id"]]
    assignments = (
        (
            await db_session.execute(
                select(ClassInstructorAssignment)
                .where(
                    ClassInstructorAssignment.class_section_id.in_(case["section_ids"])
                )
                .order_by(ClassInstructorAssignment.class_section_id)
            )
        )
        .scalars()
        .all()
    )
    other_schedule = (
        await db_session.execute(
            select(ClassSchedule)
            .where(ClassSchedule.class_section_id == case["other_section_id"])
            .limit(1)
        )
    ).scalars().first()
    run = (
        await db_session.get(ScheduleRun, uuid.UUID(str(run_id)))
        if run_id is not None
        else None
    )
    logs = (
        (
            await db_session.execute(
                select(ScheduleEditLog)
                .where(ScheduleEditLog.class_section_id.in_(section_ids))
                .order_by(ScheduleEditLog.created_at, ScheduleEditLog.id)
            )
        )
        .scalars()
        .all()
    )
    status = await db_session.get(
        ScheduleProgramStatus, (case["period_id"], case["program_id"])
    )
    lock = await db_session.get(SchedulePeriodLock, case["period_id"])
    return {
        "assignments": [
            {
                "class_section_id": row.class_section_id,
                "user_id": row.user_id,
                "curriculum_course_id": row.curriculum_course_id,
                "source": row.source,
                "is_pinned": row.is_pinned,
                "is_active": row.is_active,
                "assigned_by": row.assigned_by,
            }
            for row in assignments
        ],
        "other_schedule": (
            (
                other_schedule.day_of_week,
                other_schedule.start_time,
                other_schedule.end_time,
                other_schedule.room_id,
                other_schedule.room_name,
            )
            if other_schedule is not None
            else None
        ),
        "run": (
            {
                "study_program_id": run.study_program_id,
                "mode": run.mode,
                "input_revision": run.input_revision,
                "status": run.status,
                "triggered_by": run.triggered_by,
            }
            if run is not None
            else None
        ),
        "logs": [
            {
                "class_section_id": row.class_section_id,
                "changed_by": row.changed_by,
                "reason": row.reason,
                "before_state": row.before_state,
                "after_state": row.after_state,
            }
            for row in logs
        ],
        "status": (
            {
                "state": status.state,
                "finalized_by": status.finalized_by,
                "finalized_at": status.finalized_at,
            }
            if status is not None
            else None
        ),
        "lock": (
            {"krs_open": lock.krs_open, "locked_by": lock.locked_by}
            if lock is not None
            else None
        ),
    }


async def _authority_audit(db_session, actor_id, field_name, action_prefix):
    rows = (
        (
            await db_session.execute(
                text(
                    "SELECT action, actor_user_id, field_name, old_value, new_value "
                    "FROM admin_authority_traces "
                    "WHERE actor_user_id = CAST(:actor_id AS uuid) "
                    "AND field_name = :field_name AND action LIKE :action_prefix "
                    "ORDER BY created_at, action"
                ),
                {
                    "actor_id": str(actor_id),
                    "field_name": field_name,
                    "action_prefix": action_prefix,
                },
            )
        )
        .mappings()
        .all()
    )
    return [dict(row) for row in rows]


def test_scheduling_workflow_from_preferences_to_admin_unlock(
    client, db_session, admin_headers, pj_headers, workflow_case
):
    case = workflow_case
    period_id = str(case["period_id"])
    curriculum_course_id = str(case["curriculum_course_id"])
    section_ids = {str(section_id) for section_id in case["section_ids"]}

    pj_me = client.get(f"{V1}/auth/me", headers=pj_headers)
    assert pj_me.status_code == 200, pj_me.text
    assert pj_me.json()["email"] == SEEDED_PJ[0]
    assert pj_me.json()["is_program_coordinator"] is True
    admin_me = client.get(f"{V1}/auth/me", headers=admin_headers)
    assert admin_me.status_code == 200, admin_me.text
    admin_id = admin_me.json()["user_id"]

    preference_payload = [
        {
            "day_of_week": 1,
            "start_time": "08:00:00",
            "end_time": "10:00:00",
            "kind": "preferred",
        }
    ]
    preference = client.put(
        f"{BASE}/preferences/me",
        params={"academic_period_id": period_id},
        json=preference_payload,
        headers=pj_headers,
    )
    assert preference.status_code == 200, preference.text
    preference_body = preference.json()
    assert preference_body["user_id"] == str(case["pj_id"])
    assert preference_body["meta"]["status"] == "filled"

    ordinary_headers = _login(client, case["ordinary_email"], SEEDED_PJ[1])
    denied_mutations = (
        client.post(
            f"{BASE}/instructor-references",
            json={
                "curriculum_course_id": curriculum_course_id,
                "academic_period_id": period_id,
                "instructor_name": case["pj_name"],
                "instructor_role": "pjmk",
                "user_id": str(case["pj_id"]),
            },
            headers=pj_headers,
        ),
        client.get(f"{BASE}/assignments/preview", headers=ordinary_headers),
        client.post(
            f"{BASE}/generate",
            json={
                "academic_period_id": period_id,
                "mode": "regenerate",
                "study_program_id": str(case["program_id"]),
            },
            headers=pj_headers,
        ),
        client.post(f"{BASE}/periods/{period_id}/finalize", headers=pj_headers),
    )
    assert all(response.status_code == 403 for response in denied_mutations)

    mapping = client.post(
        f"{BASE}/instructor-references",
        json={
            "curriculum_course_id": curriculum_course_id,
            "academic_period_id": period_id,
            "instructor_name": case["pj_name"],
            "instructor_role": "pjmk",
            "user_id": str(case["pj_id"]),
        },
        headers=admin_headers,
    )
    assert mapping.status_code == 201, mapping.text

    preview = _preview(client, admin_headers, case)
    assert preview == _preview(client, admin_headers, case)
    group = _own_group(preview, case)
    assert group["can_edit"] is True
    assert [item["section_code"] for item in group["classes"]] == ["A", "B"]

    decisions = [
        {
            "class_section_id": str(case["section_ids"][0]),
            "curriculum_course_id": curriculum_course_id,
            "user_id": str(case["pj_id"]),
            "source": "manual",
            "is_pinned": True,
        },
        {
            "class_section_id": str(case["section_ids"][1]),
            "curriculum_course_id": curriculum_course_id,
            "user_id": str(case["pj_id"]),
            "source": "auto",
            "is_pinned": False,
        },
    ]
    saved = _save(client, admin_headers, decisions)
    assert saved.status_code == 200, saved.text
    saved_body = saved.json()
    assert {item["class_section_id"] for item in saved_body["data"]} == section_ids
    assert {item["assigned_by"] for item in saved_body["data"]} == {admin_id}

    generated = client.post(
        f"{BASE}/generate",
        json={
            "academic_period_id": period_id,
            "mode": "regenerate",
        },
        headers=admin_headers,
    )
    assert generated.status_code == 200, generated.text
    generated_body = generated.json()
    run_id = generated_body["run_id"]
    assert generated_body["assigned_count"] == 3
    assert generated_body["unassigned_count"] == 0
    assert generated_body["conflict_count"] == 0
    assert generated_body["preserved_manual_count"] == 0

    state_after_generate = client.portal.call(
        _workflow_state, db_session, case, run_id
    )
    assert state_after_generate["run"]["triggered_by"] == uuid.UUID(admin_id)

    draft_board = client.get(
        f"{BASE}/board", params={"period_id": period_id}, headers=admin_headers
    )
    assert draft_board.status_code == 200, draft_board.text
    draft_classes = {
        item["class_section_id"]: item
        for item in draft_board.json()["data"]["classes"]
        if item["class_section_id"] in section_ids
    }
    assert set(draft_classes) == section_ids
    for item in draft_classes.values():
        assert item["assigned_lecturer_id"] == str(case["pj_id"])
        assert item["room_id"] == str(case["room_id"])
        assert item["is_stale"] is False
        assert item["run_id"] == run_id
        assert item["can_edit"] is True

    pj_board_before_release = client.get(
        f"{BASE}/board", params={"period_id": period_id}, headers=pj_headers
    )
    assert pj_board_before_release.status_code == 200
    assert pj_board_before_release.json()["meta"]["released"] is False
    assert pj_board_before_release.json()["data"]["classes"] == []

    dashboard = client.get(f"{V1}/dashboard/me", headers=pj_headers)
    assert dashboard.status_code == 200, dashboard.text
    dashboard_body = dashboard.json()
    assert {
        item["class_section_id"] for item in dashboard_body["assigned_classes"]
    } == section_ids
    assert dashboard_body["schedule"] == []
    assert dashboard_body["stats"]["scheduled_classes"] == 0

    finalized = client.post(
        f"{BASE}/periods/{period_id}/finalize", headers=admin_headers
    )
    assert finalized.status_code == 200, finalized.text
    finalized_body = finalized.json()
    assert finalized_body["all_final"] is True
    assert finalized_body["state"] == "final"
    assert any(
        warning["code"] == "outside_preferred_window"
        for warning in finalized_body["warnings"]
    )

    locked_preference = client.put(
        f"{BASE}/preferences/me",
        params={"academic_period_id": period_id},
        json=preference_payload,
        headers=pj_headers,
    )
    assert locked_preference.status_code == 409, locked_preference.text
    assert locked_preference.json()["error"]["code"] == "krs_open"

    released_board = client.get(
        f"{BASE}/board", params={"period_id": period_id}, headers=pj_headers
    )
    assert released_board.status_code == 200, released_board.text
    assert released_board.json()["meta"]["released"] is True
    assert all(
        item["state"] == "final"
        for item in released_board.json()["data"]["classes"]
        if item["class_section_id"] in section_ids
    )

    final_dashboard = client.get(f"{V1}/dashboard/me", headers=pj_headers)
    assert final_dashboard.status_code == 200, final_dashboard.text
    assert final_dashboard.json()["schedule"]
    assert all(
        item["schedule_state"] == "final"
        for item in final_dashboard.json()["schedule"]
    )

    pj_unlock = client.post(
        f"{BASE}/periods/{period_id}/unlock",
        json={"reason": "Pembukaan oleh PJ", "confirm": True},
        headers=pj_headers,
    )
    assert pj_unlock.status_code == 403, pj_unlock.text
    blank_unlock = client.post(
        f"{BASE}/periods/{period_id}/unlock",
        json={"reason": "   ", "confirm": True},
        headers=admin_headers,
    )
    assert blank_unlock.status_code == 422, blank_unlock.text

    unlock_reason = "Pembukaan workflow terintegrasi"
    unlocked = client.post(
        f"{BASE}/periods/{period_id}/unlock",
        json={"reason": unlock_reason, "confirm": True},
        headers=admin_headers,
    )
    assert unlocked.status_code == 200, unlocked.text
    assert unlocked.json()["state"] == "in_progress"
    assert unlocked.json()["unlocked_count"] >= 1

    state_unlocked = client.portal.call(
        _workflow_state, db_session, case, run_id
    )
    assert state_unlocked["status"]["state"] == "in_progress"
    assert state_unlocked["lock"]["krs_open"] is False
    assert state_unlocked["lock"]["locked_by"] == uuid.UUID(admin_id)
    unlock_logs = [
        row for row in state_unlocked["logs"] if row["reason"] == unlock_reason
    ]
    assert len(unlock_logs) == 3
    assert all(row["changed_by"] == uuid.UUID(admin_id) for row in unlock_logs)

    reopened = client.put(
        f"{BASE}/preferences/me",
        params={"academic_period_id": period_id},
        json=preference_payload,
        headers=pj_headers,
    )
    assert reopened.status_code == 200, reopened.text
    assert reopened.json() == preference_body

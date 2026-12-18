"""Pembacaan papan jadwal: status prodi, blok kelas, konflik, dan metadata."""

from dataclasses import dataclass
from typing import Any
from uuid import UUID

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    AcademicPeriod,
    ClassSection,
    Course,
    CourseOffering,
    OfferingComponent,
    ScheduleProgramStatus,
    ScheduleRun,
    StudyProgram,
    UnassignedClass,
)
from schemas import (
    BoardClassItem,
    BoardClassProgram,
    BoardConflictItem,
    BoardProgramStatus,
    UnassignedItem,
)
from scheduling_common import (
    all_study_program_ids,
    is_period_released,
    non_scheduled_course_ids,
    status_label,
    university_course_ids,
)

from ..scheduler import (
    current_input_revision,
    enrich_unassigned_items,
    latest_completed_run,
)
from .blocks import Block, detect_block_conflicts, load_blocks
from .errors import ServiceError
from .periods import resolve_period as resolve_period_service


@dataclass
class BoardContext:
    period: AcademicPeriod
    classes: list[BoardClassItem]
    conflicts: list[BoardConflictItem]
    programs: list[BoardProgramStatus]
    unassigned: list[UnassignedItem]
    released: bool = True


def period_label(period: AcademicPeriod) -> str:
    return f"{period.academic_year_start}/{period.academic_year_start + 1} {period.term.title()}"


async def _resolve_period(
    db: AsyncSession, period_id: str | None
) -> AcademicPeriod | ServiceError:
    message = "Periode akademik yang diminta tidak ditemukan."
    requested = None
    if period_id:
        try:
            requested = UUID(period_id)
        except (ValueError, AttributeError, TypeError):
            return ServiceError(status.HTTP_404_NOT_FOUND, "period_not_found", message)
    return await resolve_period_service(
        db,
        requested,
        not_found_message=message,
    )


async def ensure_program_statuses(
    db: AsyncSession,
    period_id: UUID,
    run_by_program: dict[UUID, ScheduleRun | None] | None = None,
    revision_by_program: dict[UUID, int] | None = None,
) -> tuple[list[BoardProgramStatus], dict[UUID, str]]:
    """Pastikan status tiap prodi ada untuk periode, lalu kembalikan statusnya."""
    program_ids = await all_study_program_ids(db)
    if run_by_program is None or revision_by_program is None:
        computed_runs: dict[UUID, ScheduleRun | None] = {}
        computed_revisions: dict[UUID, int] = {}
        for program_id in program_ids:
            computed_runs[program_id] = await latest_completed_run(
                db, period_id, program_id
            )
            computed_revisions[program_id] = await current_input_revision(
                db, period_id, program_id
            )
        run_by_program = computed_runs
        revision_by_program = computed_revisions
    code_rows = (
        await db.execute(
            select(
                StudyProgram.study_program_id,
                StudyProgram.program_code,
                StudyProgram.program_name,
            ).where(StudyProgram.study_program_id.in_(program_ids))
        )
    ).all()
    codes = {row.study_program_id: row.program_code for row in code_rows}
    names = {row.study_program_id: row.program_name for row in code_rows}

    if program_ids:
        await db.execute(
            pg_insert(ScheduleProgramStatus)
            .values(
                [
                    {
                        "academic_period_id": period_id,
                        "study_program_id": program_id,
                        "state": "draft",
                    }
                    for program_id in program_ids
                ]
            )
            .on_conflict_do_nothing(
                index_elements=("academic_period_id", "study_program_id")
            )
        )

    existing = (
        await db.execute(
            select(ScheduleProgramStatus).where(
                ScheduleProgramStatus.academic_period_id == period_id
            )
        )
    ).scalars().all()
    by_program = {row.study_program_id: row for row in existing}

    programs = [
        BoardProgramStatus(
            study_program_id=str(program_id),
            study_program_code=codes.get(program_id, ""),
            study_program_name=names.get(program_id, ""),
            state=by_program[program_id].state,
            label=status_label(by_program[program_id].state),
            finalized_at=(
                by_program[program_id].finalized_at.isoformat()
                if by_program[program_id].finalized_at
                else None
            ),
            is_stale=(
                run_by_program.get(program_id) is None
                or run_by_program[program_id].input_revision
                != revision_by_program.get(program_id, 0)
            ),
            run_id=(
                str(run_by_program[program_id].run_id)
                if run_by_program.get(program_id) is not None
                else None
            ),
            input_revision=revision_by_program.get(program_id, 0),
        )
        for program_id in program_ids
    ]
    return programs, {program_id: by_program[program_id].state for program_id in program_ids}


async def _unassigned(db: AsyncSession, period_id: UUID) -> list[UnassignedItem]:
    rows = (
        await db.execute(
            select(
                UnassignedClass.class_section_id.label("class_section_id"),
                UnassignedClass.reason.label("reason"),
                Course.course_code.label("course_code"),
            )
            .join(ScheduleRun, ScheduleRun.run_id == UnassignedClass.run_id)
            .join(
                ClassSection,
                ClassSection.class_section_id == UnassignedClass.class_section_id,
            )
            .join(
                OfferingComponent,
                OfferingComponent.offering_component_id
                == ClassSection.offering_component_id,
            )
            .join(
                CourseOffering,
                CourseOffering.course_offering_id
                == OfferingComponent.course_offering_id,
            )
            .join(Course, Course.course_id == CourseOffering.course_id)
            .where(
                ScheduleRun.academic_period_id == period_id,
                ScheduleRun.status == "completed",
                Course.course_id.not_in(university_course_ids()),
                Course.course_id.not_in(non_scheduled_course_ids()),
            )
            .order_by(
                func.coalesce(ScheduleRun.ended_at, ScheduleRun.started_at).desc(),
                Course.course_code,
                ClassSection.section_code,
            )
        )
    ).all()
    entries: list[tuple[UUID, str, str]] = []
    seen: set[UUID] = set()
    for row in rows:
        if row.class_section_id in seen:
            continue
        seen.add(row.class_section_id)
        entries.append((row.class_section_id, row.course_code, row.reason))
    return await enrich_unassigned_items(db, period_id, entries)


def _block_run_status(
    block: Block,
    global_run: ScheduleRun | None,
    global_revision: int,
    run_by_program: dict[UUID, ScheduleRun | None],
    revision_by_program: dict[UUID, int],
) -> tuple[ScheduleRun | None, int]:
    current_revision = max(
        [
            global_revision,
            *(
                revision_by_program.get(program_id, 0)
                for program_id in block.study_program_ids
            ),
        ]
    )
    candidates = [global_run] + [
        run_by_program.get(program_id) for program_id in block.study_program_ids
    ]
    runs = [run for run in candidates if run is not None]
    latest = max(
        runs,
        key=lambda run: (
            run.ended_at or run.started_at,
            str(run.run_id),
        ),
        default=None,
    )
    return latest, current_revision


async def build_board_context(
    db: AsyncSession,
    period_id: str | None,
    *,
    admin_can_edit: bool,
    actor_program_id: str | None,
) -> BoardContext | ServiceError:
    """Susun data papan untuk actor; admin aktif atau PJ prodi boleh mengubah."""
    period = await _resolve_period(db, period_id)
    if isinstance(period, ServiceError):
        return period
    released = await is_period_released(db, period.academic_period_id)
    if not admin_can_edit and not released:
        return BoardContext(
            period=period,
            classes=[],
            conflicts=[],
            programs=[],
            unassigned=[],
            released=False,
        )

    program_ids = await all_study_program_ids(db)
    global_run = await latest_completed_run(db, period.academic_period_id)
    global_revision = await current_input_revision(db, period.academic_period_id)
    revision_by_program = {
        program_id: await current_input_revision(
            db, period.academic_period_id, program_id
        )
        for program_id in program_ids
    }
    run_by_program = {
        program_id: await latest_completed_run(
            db, period.academic_period_id, program_id
        )
        for program_id in program_ids
    }
    program_statuses, state_by_program = await ensure_program_statuses(
        db,
        period.academic_period_id,
        run_by_program,
        revision_by_program,
    )
    blocks = await load_blocks(
        db, period.academic_period_id, exclude_university_courses=True
    )
    classes = []
    for block in blocks:
        run, current_revision = _block_run_status(
            block,
            global_run,
            global_revision,
            run_by_program,
            revision_by_program,
        )
        ordered_program_ids = sorted(
            block.study_program_ids,
            key=lambda program_id: (
                block.study_program_codes.get(program_id, ""),
                str(program_id),
            ),
        )
        class_programs = [
            BoardClassProgram(
                study_program_id=str(program_id),
                study_program_code=block.study_program_codes.get(program_id, ""),
                study_program_name=block.study_program_names.get(program_id, ""),
                state=state_by_program.get(program_id, "draft"),
                label=status_label(state_by_program.get(program_id, "draft")),
            )
            for program_id in ordered_program_ids
        ]
        states = {program.state for program in class_programs}
        state = next(iter(states)) if len(states) == 1 else ("mixed" if states else "draft")
        lead_program_id = block.curriculum_program_ids.get(
            block.assigned_curriculum_course_id or UUID(int=0)
        )
        if lead_program_id not in block.study_program_ids:
            lead_program_id = ordered_program_ids[0] if ordered_program_ids else block.study_program_id
        can_edit = admin_can_edit or (
            actor_program_id is not None
            and UUID(actor_program_id) in block.study_program_ids
        )
        classes.append(
            BoardClassItem(
                class_section_id=str(block.class_section_id),
                section_code=block.section_code,
                course_code=block.course_code,
                course_name=block.course_name,
                course_id=str(block.course_id),
                credits=block.credits,
                face_to_face_minutes=block.credits * 50,
                study_program_id=str(lead_program_id) if lead_program_id else "",
                study_program_code=block.study_program_codes.get(lead_program_id, ""),
                study_program_name=block.study_program_names.get(lead_program_id, ""),
                program_ids=[str(program_id) for program_id in ordered_program_ids],
                programs=class_programs,
                day_of_week=block.day_of_week,
                start_hour=block.start_hour,
                end_hour=block.end_hour,
                room_id=str(block.room_id) if block.room_id else None,
                room_code=block.room_label or None,
                lecturers=block.lecturers,
                assigned_lecturer_id=(
                    str(block.assigned_lecturer_id)
                    if block.assigned_lecturer_id
                    else None
                ),
                assigned_lecturer_name=block.assigned_lecturer_name,
                assigned_curriculum_course_id=(
                    str(block.assigned_curriculum_course_id)
                    if block.assigned_curriculum_course_id
                    else None
                ),
                can_edit=can_edit,
                read_only=not can_edit,
                is_manually_edited=block.is_manually_edited,
                state=state,
                is_stale=run is None or run.input_revision != current_revision,
                run_id=str(run.run_id) if run is not None else None,
                input_revision=current_revision,
            )
        )
    return BoardContext(
        period=period,
        classes=classes,
        conflicts=detect_block_conflicts(blocks),
        programs=program_statuses,
        unassigned=await _unassigned(db, period.academic_period_id),
        released=released,
    )


def board_meta(
    context: BoardContext,
    actor_program_id: str | None,
    can_edit: bool,
    lecturer_program_id: str | None = None,
) -> dict[str, Any]:
    return {
        "period_label": period_label(context.period),
        "class_count": len(context.classes),
        "conflict_count": len(context.conflicts),
        "blocking_conflict_count": len(context.conflicts),
        "program_count": len(context.programs),
        "input_revision": max(
            [item.input_revision for item in context.classes]
            + [program.input_revision for program in context.programs],
            default=0,
        ),
        "stale_count": sum(1 for item in context.classes if item.is_stale),
        "unassigned_count": len(context.unassigned),
        "unmapped_room_count": sum(
            1 for item in context.classes if item.room_id is None
        ),
        "unmapped_lecturer_count": sum(
            1 for item in context.classes if not item.lecturers
        ),
        "empty_section_count": sum(
            1 for item in context.classes if item.day_of_week == 0
        ),
        "actor_study_program_id": actor_program_id,
        "lecturer_study_program_id": lecturer_program_id,
        "can_edit": can_edit,
        "read_only": not can_edit,
        "released": context.released,
    }

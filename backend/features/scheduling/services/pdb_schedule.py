"""Jadwal PDB universitas/saintek yang diinput manual admin.

Jadwal PDB tidak terikat periode dan tidak punya deadline. Data ini menjadi
blok terlarang bagi solver prodi: saat admin mengubahnya, jadwal prodi draf
yang bertabrakan dihapus lalu dibangkitkan ulang otomatis.
"""

from __future__ import annotations

from typing import Any
from uuid import UUID

from fastapi import status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    AcademicPeriod,
    ClassInstructorAssignment,
    ClassSchedule,
    ClassSection,
    Course,
    CourseOffering,
    CurriculumCourse,
    LecturerProfile,
    OfferingComponent,
    PdbScheduleEntry,
    ScheduleEditLog,
    Timetable,
    TimetableItem,
    TimetablePdbItem,
    User,
)
from scheduling_common import (
    DAY_NAMES,
    PDB_SCOPES,
    blocks_overlap,
    current_period_id,
    non_scheduled_course_ids,
)

from ..scheduler import bump_input_revisions, generate_schedule, scheduling_input_lock
from .errors import ServiceError


def _field_error(field: str, message: str, code: str) -> ServiceError:
    return ServiceError(
        getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422),
        "validation_error",
        message,
        [{"field": field, "message": message, "code": code}],
    )


def _entry_snapshot(row: ClassSchedule) -> dict[str, Any]:
    return {
        "day_of_week": row.day_of_week,
        "start_hour": row.start_time.hour,
        "end_hour": row.end_time.hour + (1 if row.end_time.minute else 0),
        "room_id": str(row.room_id) if row.room_id else None,
        "room_name": row.room_name,
    }


async def _pdb_courses(db: AsyncSession) -> list[dict[str, str]]:
    rows = (
        await db.execute(
            select(
                Course.course_id,
                Course.course_code,
                Course.course_name,
                CurriculumCourse.course_scope,
            )
            .join(CurriculumCourse, CurriculumCourse.course_id == Course.course_id)
            .where(
                CurriculumCourse.course_scope.in_(PDB_SCOPES),
                Course.is_active.is_(True),
                Course.course_id.not_in(non_scheduled_course_ids()),
            )
            .order_by(Course.course_code, CurriculumCourse.course_scope)
        )
    ).all()
    by_course: dict[UUID, dict[str, str]] = {}
    for course_id, code, name, scope in rows:
        if course_id in by_course:
            continue
        by_course[course_id] = {
            "course_id": str(course_id),
            "course_code": code,
            "course_name": name,
            "course_scope": scope,
        }
    return sorted(by_course.values(), key=lambda item: item["course_code"])


async def _lecturers(db: AsyncSession) -> list[dict[str, str]]:
    rows = (
        await db.execute(
            select(User.user_id, User.full_name)
            .join(LecturerProfile, LecturerProfile.user_id == User.user_id)
            .where(User.role == "lecturer", User.is_active.is_(True))
            .order_by(User.full_name)
        )
    ).all()
    return [
        {"user_id": str(user_id), "full_name": full_name}
        for user_id, full_name in rows
    ]


async def _serialized_entries(db: AsyncSession) -> list[dict[str, Any]]:
    rows = (
        await db.execute(
            select(PdbScheduleEntry, Course, User)
            .join(Course, Course.course_id == PdbScheduleEntry.course_id)
            .outerjoin(User, User.user_id == PdbScheduleEntry.lecturer_id)
            .where(Course.course_id.not_in(non_scheduled_course_ids()))
            .order_by(
                PdbScheduleEntry.day_of_week,
                PdbScheduleEntry.start_hour,
                Course.course_code,
                PdbScheduleEntry.class_label,
            )
        )
    ).all()
    scope_by_course: dict[UUID, str] = {}
    if rows:
        scope_rows = (
            await db.execute(
                select(
                    CurriculumCourse.course_id,
                    CurriculumCourse.course_scope,
                ).where(
                    CurriculumCourse.course_id.in_([row[0].course_id for row in rows])
                )
            )
        ).all()
        for course_id, scope in scope_rows:
            if scope in PDB_SCOPES and course_id not in scope_by_course:
                scope_by_course[course_id] = scope
    data: list[dict[str, Any]] = []
    for entry, course, lecturer in rows:
        data.append(
            {
                "entry_id": str(entry.entry_id),
                "course_id": str(course.course_id),
                "course_code": course.course_code,
                "course_name": course.course_name,
                "course_scope": scope_by_course.get(course.course_id, "universitas"),
                "class_label": entry.class_label,
                "day_of_week": entry.day_of_week,
                "day_name": DAY_NAMES.get(entry.day_of_week, str(entry.day_of_week)),
                "start_hour": entry.start_hour,
                "end_hour": entry.end_hour,
                "room_name": entry.room_name,
                "lecturer_id": str(entry.lecturer_id) if entry.lecturer_id else None,
                "lecturer_name": lecturer.full_name if lecturer else None,
                "notes": entry.notes,
            }
        )
    return data


async def _class_rows(db: AsyncSession, period_id: UUID):
    rows = (
        await db.execute(
            select(
                ClassSchedule,
                ClassSection,
                Course,
                ClassInstructorAssignment,
            )
            .join(ClassSection, ClassSection.class_section_id == ClassSchedule.class_section_id)
            .join(OfferingComponent, OfferingComponent.offering_component_id == ClassSection.offering_component_id)
            .join(CourseOffering, CourseOffering.course_offering_id == OfferingComponent.course_offering_id)
            .join(Course, Course.course_id == CourseOffering.course_id)
            .outerjoin(
                ClassInstructorAssignment,
                (ClassInstructorAssignment.class_section_id == ClassSection.class_section_id)
                & (ClassInstructorAssignment.academic_period_id == period_id)
                & (ClassInstructorAssignment.is_active.is_(True)),
            )
            .where(CourseOffering.academic_period_id == period_id)
            .order_by(ClassSchedule.day_of_week, ClassSchedule.start_time)
        )
    ).all()
    return rows


async def _detect_conflicts(db: AsyncSession, period_id: UUID | None) -> list[dict[str, Any]]:
    if period_id is None:
        return []
    entries = (
        await db.execute(
            select(PdbScheduleEntry, Course)
            .join(Course, Course.course_id == PdbScheduleEntry.course_id)
            .where(Course.course_id.not_in(non_scheduled_course_ids()))
        )
    ).all()
    if not entries:
        return []
    class_rows = await _class_rows(db, period_id)
    conflicts: list[dict[str, Any]] = []
    for entry, course in entries:
        for schedule, section, class_course, assignment in class_rows:
            if schedule.day_of_week != entry.day_of_week:
                continue
            start = schedule.start_time.hour
            end = schedule.end_time.hour + (1 if schedule.end_time.minute else 0)
            if not blocks_overlap(start, end, entry.start_hour, entry.end_hour):
                continue
            if (
                entry.lecturer_id is not None
                and assignment is not None
                and assignment.user_id == entry.lecturer_id
            ):
                conflicts.append(
                    {
                        "kind": "lecturer",
                        "entry_id": str(entry.entry_id),
                        "pdb_course_code": course.course_code,
                        "pdb_class_label": entry.class_label,
                        "class_schedule_id": str(schedule.class_schedule_id),
                        "class_section_id": str(section.class_section_id),
                        "class_course_code": class_course.course_code,
                        "class_section_code": section.section_code,
                        "day_of_week": entry.day_of_week,
                        "start_hour": max(start, entry.start_hour),
                        "end_hour": min(end, entry.end_hour),
                    }
                )
                continue
            room_key = entry.room_name.strip().lower()
            class_room_key = (schedule.room_name or "").strip().lower()
            if room_key and class_room_key and room_key == class_room_key:
                conflicts.append(
                    {
                        "kind": "room",
                        "entry_id": str(entry.entry_id),
                        "pdb_course_code": course.course_code,
                        "pdb_class_label": entry.class_label,
                        "class_schedule_id": str(schedule.class_schedule_id),
                        "class_section_id": str(section.class_section_id),
                        "class_course_code": class_course.course_code,
                        "class_section_code": section.section_code,
                        "day_of_week": entry.day_of_week,
                        "start_hour": max(start, entry.start_hour),
                        "end_hour": min(end, entry.end_hour),
                    }
                )
    return conflicts


async def list_pdb_schedule(db: AsyncSession) -> dict[str, Any]:
    active_period_id = await current_period_id(db)
    data = await _serialized_entries(db)
    conflicts = await _detect_conflicts(db, active_period_id)
    return {
        "data": data,
        "meta": {
            "total": len(data),
            "conflict_count": len(conflicts),
            "conflicts": conflicts,
            "courses": await _pdb_courses(db),
            "lecturers": await _lecturers(db),
        },
    }


def _internal_conflict(
    entries: list[Any],
) -> list[dict[str, Any]]:
    conflicts: list[dict[str, Any]] = []
    for index, entry in enumerate(entries):
        for other in entries[index + 1 :]:
            if entry.day_of_week != other.day_of_week:
                continue
            if not blocks_overlap(
                entry.start_hour, entry.end_hour, other.start_hour, other.end_hour
            ):
                continue
            same_room = (
                entry.room_name.strip().lower() == other.room_name.strip().lower()
            )
            same_lecturer = (
                entry.lecturer_id is not None
                and other.lecturer_id is not None
                and entry.lecturer_id == other.lecturer_id
            )
            if same_room or same_lecturer:
                conflicts.append(
                    {
                        "kind": "room" if same_room else "lecturer",
                        "entry_index": index,
                        "other_entry_index": entries.index(other),
                    }
                )
    return conflicts


async def replace_pdb_schedule(
    db: AsyncSession,
    payload: Any,
    current_user: User,
) -> dict[str, Any] | ServiceError:
    raw_entries = payload.entries
    allowed_courses = {
        item["course_id"] for item in await _pdb_courses(db)
    }
    lecturer_ids = {item["user_id"] for item in await _lecturers(db)}

    normalized: list[dict[str, Any]] = []
    seen_keys: set[tuple[str, str]] = set()
    for index, item in enumerate(raw_entries):
        course_id = str(item.course_id)
        if course_id not in allowed_courses:
            return _field_error(
                f"entries[{index}].course_id",
                "Mata kuliah harus bercakupan PDB universitas atau saintek.",
                "not_pdb_course",
            )
        if item.lecturer_id is not None and str(item.lecturer_id) not in lecturer_ids:
            return _field_error(
                f"entries[{index}].lecturer_id",
                "Dosen tidak ditemukan atau tidak aktif.",
                "invalid_lecturer",
            )
        room_name = item.room_name.strip()
        if not room_name:
            return _field_error(
                f"entries[{index}].room_name",
                "Nama ruang PDB wajib diisi.",
                "required",
            )
        class_label = item.class_label.strip() or "A"
        key = (course_id, class_label.lower())
        if key in seen_keys:
            return _field_error(
                f"entries[{index}].class_label",
                "Label kelas PDB tidak boleh duplikat untuk mata kuliah yang sama.",
                "duplicate_class_label",
            )
        seen_keys.add(key)
        normalized.append(
            {
                "entry_id": item.entry_id,
                "course_id": item.course_id,
                "class_label": class_label,
                "day_of_week": item.day_of_week,
                "start_hour": item.start_hour,
                "end_hour": item.end_hour,
                "room_name": room_name,
                "lecturer_id": item.lecturer_id,
                "notes": (item.notes or "").strip() or None,
            }
        )

    internal = _internal_conflict(
        [type("Entry", (), entry) for entry in normalized]
    )
    if internal:
        return ServiceError(
            getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422),
            "pdb_conflict",
            "Jadwal PDB memiliki bentrok ruang atau dosen antar kelas PDB.",
            internal,
        )

    period_id = await current_period_id(db)
    auto_adjusted = False
    if period_id is not None:
        locked = await scheduling_input_lock(db, period_id, None)
        if locked is not None:
            code, message = locked
            return ServiceError(409, code, message)

    existing_entries = (
        await db.execute(select(PdbScheduleEntry))
    ).scalars().all()
    by_id = {entry.entry_id: entry for entry in existing_entries}
    by_key = {
        (str(entry.course_id), entry.class_label.strip().lower()): entry
        for entry in existing_entries
    }
    used_ids: set[UUID] = set()
    for payload_entry in normalized:
        matched = None
        requested_id = payload_entry.get("entry_id")
        if requested_id is not None and requested_id in by_id:
            matched = by_id[requested_id]
        if matched is None:
            matched = by_key.get(
                (
                    str(payload_entry["course_id"]),
                    payload_entry["class_label"].lower(),
                )
            )
        if matched is not None and matched.entry_id in used_ids:
            matched = None
        if matched is None:
            matched = PdbScheduleEntry(
                course_id=payload_entry["course_id"],
                class_label=payload_entry["class_label"],
                day_of_week=payload_entry["day_of_week"],
                start_hour=payload_entry["start_hour"],
                end_hour=payload_entry["end_hour"],
                room_name=payload_entry["room_name"],
                lecturer_id=payload_entry["lecturer_id"],
                notes=payload_entry["notes"],
                updated_by=current_user.user_id,
            )
            db.add(matched)
            await db.flush()
        else:
            matched.course_id = payload_entry["course_id"]
            matched.class_label = payload_entry["class_label"]
            matched.day_of_week = payload_entry["day_of_week"]
            matched.start_hour = payload_entry["start_hour"]
            matched.end_hour = payload_entry["end_hour"]
            matched.room_name = payload_entry["room_name"]
            matched.lecturer_id = payload_entry["lecturer_id"]
            matched.notes = payload_entry["notes"]
            matched.updated_by = current_user.user_id
        used_ids.add(matched.entry_id)

    removed_ids = [
        entry.entry_id for entry in existing_entries if entry.entry_id not in used_ids
    ]
    if removed_ids:
        affected_timetable_ids = set(
            (
                await db.execute(
                    select(TimetablePdbItem.timetable_id).where(
                        TimetablePdbItem.pdb_entry_id.in_(removed_ids)
                    )
                )
            ).scalars().all()
        )
        active_affected: list[Timetable] = []
        if affected_timetable_ids:
            active_affected = list(
                (
                    await db.execute(
                        select(Timetable).where(
                            Timetable.timetable_id.in_(affected_timetable_ids),
                            Timetable.is_active.is_(True),
                        )
                    )
                ).scalars().all()
            )
            for timetable in active_affected:
                timetable.is_active = False
            await db.flush()
            await db.execute(
                delete(TimetablePdbItem).where(
                    TimetablePdbItem.pdb_entry_id.in_(removed_ids)
                )
            )
        await db.execute(
            delete(PdbScheduleEntry).where(
                PdbScheduleEntry.entry_id.in_(removed_ids)
            )
        )
        await db.flush()
        for timetable in active_affected:
            has_section_items = (
                await db.execute(
                    select(TimetableItem.timetable_item_id)
                    .where(TimetableItem.timetable_id == timetable.timetable_id)
                    .limit(1)
                )
            ).scalar_one_or_none()
            has_pdb_items = (
                await db.execute(
                    select(TimetablePdbItem.timetable_pdb_item_id)
                    .where(TimetablePdbItem.timetable_id == timetable.timetable_id)
                    .limit(1)
                )
            ).scalar_one_or_none()
            if has_section_items is not None or has_pdb_items is not None:
                timetable.is_active = True
        await db.flush()
    await db.flush()

    if period_id is not None:
        await bump_input_revisions(db, period_id, None)
        await db.flush()
        conflicts = await _detect_conflicts(db, period_id)
        if conflicts:
            period = await db.get(AcademicPeriod, period_id)
            schedule_ids = {UUID(item["class_schedule_id"]) for item in conflicts}
            schedules = (
                await db.execute(
                    select(ClassSchedule).where(
                        ClassSchedule.class_schedule_id.in_(schedule_ids)
                    )
                )
            ).scalars().all()
            for schedule in schedules:
                db.add(
                    ScheduleEditLog(
                        class_section_id=schedule.class_section_id,
                        changed_by=current_user.user_id,
                        reason="pdb_schedule_changed",
                        is_manual_edit=False,
                        before_state=_entry_snapshot(schedule),
                        after_state=None,
                    )
                )
                await db.delete(schedule)
            await db.flush()
            if period is not None:
                await generate_schedule(
                    db,
                    period,
                    mode="regenerate",
                    triggered_by=current_user.user_id,
                    study_program_id=None,
                )
                auto_adjusted = True

    data = await _serialized_entries(db)
    conflicts = await _detect_conflicts(db, period_id)
    return {
        "data": data,
        "meta": {
            "total": len(data),
            "conflict_count": len(conflicts),
            "conflicts": conflicts,
            "courses": await _pdb_courses(db),
            "lecturers": await _lecturers(db),
            "auto_adjusted": auto_adjusted,
        },
    }

"""Rencana pertemuan M1-M16 kelas yang diampu PJMK."""

from datetime import datetime, time, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from api.errors import error_response
from auth import get_current_user
from catalog import normalize_course_type
from database import get_db
from models import (
    AcademicPeriod,
    ClassMeetingPlan,
    ClassSchedule,
    ClassSection,
    CourseInstructorReference,
    CourseOffering,
    CourseOfferingEligibility,
    CurriculumCourse,
    OfferingComponent,
    User,
)
from sqlalchemy.orm import selectinload

from ..services.period_settings import global_settings

router = APIRouter()


async def _pjmk_deadline(db: AsyncSession, period: AcademicPeriod):
    settings = await global_settings(db, period.academic_period_id)
    return settings.pjmk_deadline if settings is not None else None


def _deadline_passed(deadline) -> bool:
    if deadline is None:
        return False
    value = deadline
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return datetime.now(timezone.utc) > value.astimezone(timezone.utc)

DAY_NAMES = ("Senin", "Selasa", "Rabu", "Kamis", "Jumat")
FIXED_MATERIALS = {8: "UTS", 16: "UAS"}
MEETING_NUMBERS = range(1, 17)


class PjmkMeetingInput(BaseModel):
    meeting_number: int = Field(ge=1, le=16)
    material: str | None = Field(default=None, max_length=500)
    instructor_reference_id: str | None = None


class PjmkClassMeetingsInput(BaseModel):
    class_section_id: str
    meetings: list[PjmkMeetingInput]


class PjmkMeetingsUpdateRequest(BaseModel):
    classes: list[PjmkClassMeetingsInput]


def _failure(status_code: int, code: str, message: str) -> JSONResponse:
    return error_response(status_code, code, message, detail=message)


def _parse_uuid(raw: str) -> UUID | None:
    try:
        return UUID(raw)
    except (ValueError, TypeError):
        return None


async def _active_period(db: AsyncSession) -> AcademicPeriod | None:
    return (
        await db.execute(
            select(AcademicPeriod)
            .where(AcademicPeriod.is_active.is_(True))
            .order_by(
                AcademicPeriod.academic_year_start.desc(),
                AcademicPeriod.created_at.desc(),
            )
        )
    ).scalars().first()


async def _authorize_pjmk(
    db: AsyncSession,
    current_user: User,
    curriculum_course_id: UUID,
    period: AcademicPeriod,
) -> CourseInstructorReference | JSONResponse:
    if current_user.role != "lecturer" or not current_user.is_active:
        return _failure(
            status.HTTP_403_FORBIDDEN,
            "forbidden",
            "Halaman PJMK hanya tersedia untuk dosen.",
        )
    reference = (
        await db.execute(
            select(CourseInstructorReference).where(
                CourseInstructorReference.curriculum_course_id
                == curriculum_course_id,
                CourseInstructorReference.user_id == current_user.user_id,
                CourseInstructorReference.instructor_role == "pjmk",
                CourseInstructorReference.academic_period_id
                == period.academic_period_id,
            )
        )
    ).scalars().first()
    if reference is None:
        return _failure(
            status.HTTP_403_FORBIDDEN,
            "not_pjmk",
            "Anda bukan PJMK mata kuliah ini pada periode aktif.",
        )
    return reference


async def _course_meta(
    db: AsyncSession, curriculum_course_id: UUID
) -> CurriculumCourse | None:
    return (
        await db.execute(
            select(CurriculumCourse)
            .options(selectinload(CurriculumCourse.course))
            .where(CurriculumCourse.curriculum_course_id == curriculum_course_id)
        )
    ).scalars().first()


async def _class_rows(
    db: AsyncSession, curriculum_course_id: UUID, period_id: UUID
):
    rows = (
        await db.execute(
            select(ClassSection, ClassSchedule)
            .select_from(ClassSection)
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
            .join(
                CourseOfferingEligibility,
                CourseOfferingEligibility.course_offering_id
                == CourseOffering.course_offering_id,
            )
            .outerjoin(
                ClassSchedule,
                ClassSchedule.class_section_id == ClassSection.class_section_id,
            )
            .where(
                CourseOfferingEligibility.curriculum_course_id == curriculum_course_id,
                CourseOffering.academic_period_id == period_id,
            )
            .order_by(
                ClassSection.section_code,
                ClassSchedule.day_of_week,
                ClassSchedule.start_time,
            )
        )
    ).all()
    return rows


def _format_time(value: time) -> str:
    return value.strftime("%H:%M")


async def _instructor_rows(
    db: AsyncSession, curriculum_course_id: UUID, period_id: UUID
):
    rows = (
        await db.execute(
            select(CourseInstructorReference)
            .where(
                CourseInstructorReference.curriculum_course_id == curriculum_course_id,
                or_(
                    CourseInstructorReference.academic_period_id == period_id,
                    CourseInstructorReference.academic_period_id.is_(None),
                ),
            )
            .order_by(CourseInstructorReference.instructor_name)
        )
    ).scalars().all()
    # Referensi khusus periode menggantikan referensi lama tanpa periode.
    period_rows = [row for row in rows if row.academic_period_id == period_id]
    chosen = period_rows or rows
    ordered = sorted(
        chosen,
        key=lambda row: (
            row.instructor_role != "pjmk",
            row.position if row.position is not None else 2**31 - 1,
            row.instructor_name.lower(),
        ),
    )
    return ordered


async def _detail_payload(
    db: AsyncSession,
    curriculum_course_id: UUID,
    period: AcademicPeriod,
) -> dict:
    course_row = await _course_meta(db, curriculum_course_id)
    if course_row is None or course_row.course is None:
        return {}
    class_rows = await _class_rows(db, curriculum_course_id, period.academic_period_id)
    instructors = await _instructor_rows(
        db, curriculum_course_id, period.academic_period_id
    )

    classes: dict[str, dict] = {}
    for section, schedule in class_rows:
        section_id = str(section.class_section_id)
        entry = classes.get(section_id)
        if entry is None:
            entry = {
                "class_section_id": section_id,
                "section_code": section.section_code,
                "schedules": [],
            }
            classes[section_id] = entry
        if schedule is not None:
            day = schedule.day_of_week
            entry["schedules"].append(
                {
                    "day": DAY_NAMES[day - 1] if 1 <= day <= len(DAY_NAMES) else str(day),
                    "start_time": _format_time(schedule.start_time),
                    "end_time": _format_time(schedule.end_time),
                    "room": schedule.room_name,
                }
            )

    section_ids = [UUID(section_id) for section_id in classes]
    existing_plans: dict[tuple[str, int], ClassMeetingPlan] = {}
    if section_ids:
        plans = (
            await db.execute(
                select(ClassMeetingPlan).where(
                    ClassMeetingPlan.class_section_id.in_(section_ids)
                )
            )
        ).scalars().all()
        for plan in plans:
            existing_plans[(str(plan.class_section_id), plan.meeting_number)] = plan

    for section_id, entry in classes.items():
        meetings = []
        for number in MEETING_NUMBERS:
            stored = existing_plans.get((section_id, number))
            fixed = FIXED_MATERIALS.get(number)
            meetings.append(
                {
                    "meeting_number": number,
                    "material": fixed
                    if fixed is not None
                    else (stored.material if stored else None),
                    "instructor_reference_id": None
                    if fixed is not None
                    else (
                        str(stored.instructor_reference_id)
                        if stored and stored.instructor_reference_id
                        else None
                    ),
                }
            )
        entry["meetings"] = meetings

    return {
        "curriculum_course_id": str(curriculum_course_id),
        "course_code": course_row.course.course_code,
        "course_name": course_row.course.course_name,
        "type": normalize_course_type(course_row.course_type),
        "credits": course_row.credits_total,
        "semester": course_row.recommended_semester,
        "academic_period_id": str(period.academic_period_id),
        "pjmk_deadline": await _pjmk_deadline(db, period),
        "classes": list(classes.values()),
        "instructors": [
            {
                "instructor_reference_id": str(row.instructor_reference_id),
                "instructor_name": row.instructor_name,
                "instructor_role": row.instructor_role,
                "is_pjmk": row.instructor_role == "pjmk",
            }
            for row in instructors
        ],
    }


@router.get("/scheduling/my-pjmk/{curriculum_course_id}")
async def get_my_pjmk_detail(
    curriculum_course_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role != "lecturer" or not current_user.is_active:
        return _failure(
            status.HTTP_403_FORBIDDEN,
            "forbidden",
            "Halaman PJMK hanya tersedia untuk dosen.",
        )
    course_id = _parse_uuid(curriculum_course_id)
    if course_id is None:
        return _failure(
            status.HTTP_404_NOT_FOUND,
            "not_found",
            "Mata kuliah tidak ditemukan.",
        )
    period = await _active_period(db)
    if period is None:
        return _failure(
            status.HTTP_404_NOT_FOUND,
            "no_active_period",
            "Tidak ada periode akademik aktif.",
        )
    authorization = await _authorize_pjmk(db, current_user, course_id, period)
    if isinstance(authorization, JSONResponse):
        return authorization
    payload = await _detail_payload(db, course_id, period)
    if not payload:
        return _failure(
            status.HTTP_404_NOT_FOUND,
            "not_found",
            "Mata kuliah tidak ditemukan.",
        )
    return {"data": payload}


@router.put("/scheduling/my-pjmk/{curriculum_course_id}/meetings")
async def save_my_pjmk_meetings(
    curriculum_course_id: str,
    payload: PjmkMeetingsUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role != "lecturer" or not current_user.is_active:
        return _failure(
            status.HTTP_403_FORBIDDEN,
            "forbidden",
            "Halaman PJMK hanya tersedia untuk dosen.",
        )
    course_id = _parse_uuid(curriculum_course_id)
    if course_id is None:
        return _failure(
            status.HTTP_404_NOT_FOUND,
            "not_found",
            "Mata kuliah tidak ditemukan.",
        )
    period = await _active_period(db)
    if period is None:
        return _failure(
            status.HTTP_404_NOT_FOUND,
            "no_active_period",
            "Tidak ada periode akademik aktif.",
        )
    authorization = await _authorize_pjmk(db, current_user, course_id, period)
    if isinstance(authorization, JSONResponse):
        return authorization
    deadline = await _pjmk_deadline(db, period)
    if _deadline_passed(deadline):
        return _failure(
            status.HTTP_409_CONFLICT,
            "deadline_passed",
            "Batas waktu pengisian PJMK sudah lewat.",
        )

    detail = await _detail_payload(db, course_id, period)
    if not detail:
        return _failure(
            status.HTTP_404_NOT_FOUND,
            "not_found",
            "Mata kuliah tidak ditemukan.",
        )
    if not payload.classes:
        return _failure(
            422,
            "empty_classes",
            "Daftar kelas tidak boleh kosong.",
        )
    valid_sections = {
        item["class_section_id"]: item for item in detail["classes"]
    }
    valid_instructor_ids = {
        item["instructor_reference_id"] for item in detail["instructors"]
    }

    seen_sections: set[str] = set()
    rows_to_insert: list[ClassMeetingPlan] = []
    for class_input in payload.classes:
        if class_input.class_section_id not in valid_sections:
            return _failure(
                status.HTTP_422_UNPROCESSABLE_CONTENT
                if hasattr(status, "HTTP_422_UNPROCESSABLE_CONTENT")
                else 422,
                "invalid_class_section",
                "Kelas tidak termasuk mata kuliah ini pada periode aktif.",
            )
        if class_input.class_section_id in seen_sections:
            return _failure(
                422,
                "duplicate_class_section",
                "Kelas dikirim lebih dari sekali.",
            )
        seen_sections.add(class_input.class_section_id)
        meeting_numbers = [item.meeting_number for item in class_input.meetings]
        if sorted(meeting_numbers) != list(MEETING_NUMBERS):
            return _failure(
                422,
                "invalid_meeting_numbers",
                "Setiap kelas harus memiliki pertemuan M1 sampai M16.",
            )
        for item in class_input.meetings:
            fixed = FIXED_MATERIALS.get(item.meeting_number)
            if fixed is not None:
                material = fixed
                instructor_id = None
            else:
                material = (item.material or "").strip() or None
                instructor_id = item.instructor_reference_id or None
            if instructor_id is not None:
                if instructor_id not in valid_instructor_ids:
                    return _failure(
                        422,
                        "invalid_instructor",
                        "Pengajar tidak terdaftar pada mata kuliah ini.",
                    )
            rows_to_insert.append(
                ClassMeetingPlan(
                    class_section_id=UUID(class_input.class_section_id),
                    meeting_number=item.meeting_number,
                    material=material,
                    instructor_reference_id=UUID(instructor_id)
                    if instructor_id
                    else None,
                    updated_by=current_user.user_id,
                )
            )

    section_ids = [UUID(section_id) for section_id in seen_sections]
    await db.execute(
        delete(ClassMeetingPlan).where(
            ClassMeetingPlan.class_section_id.in_(section_ids)
        )
    )
    db.add_all(rows_to_insert)
    await db.commit()

    refreshed = await _detail_payload(db, course_id, period)
    return {"data": refreshed}

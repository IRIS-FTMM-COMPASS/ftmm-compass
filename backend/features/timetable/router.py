"""Jadwal kelas aktif mahasiswa. Didaftarkan dua kali oleh app.py (v1 dan legacy)."""

from uuid import UUID

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from api.errors import error_response
from auth import get_current_user
from database import get_db
from models import (
    AcademicPeriod,
    ClassSection,
    Course,
    CourseOffering,
    CourseOfferingEligibility,
    CurriculumCourse,
    OfferingComponent,
    PdbScheduleEntry,
    Timetable,
    TimetableItem,
    TimetablePdbItem,
    User,
)
from plan_storage import NoCurriculumAssignment, ensure_assignment
from scheduling_common import PDB_SCOPES, university_course_ids
from schemas import TimetableResponse, TimetableSelectionInput, TimetableSelectionResponse

router = APIRouter()

UNPROCESSABLE = getattr(
    status, "HTTP_422_UNPROCESSABLE_CONTENT", 422
)


class TimetableSaveRequest(BaseModel):
    selections: list[TimetableSelectionInput] = Field(default_factory=list)


def _fail(code: str, message: str, status_code: int = UNPROCESSABLE) -> JSONResponse:
    return error_response(status_code, code, message, detail=message)


def _non_student() -> JSONResponse:
    return _fail("forbidden", "Hanya mahasiswa yang dapat mengakses jadwal kelas.", 403)


def _no_assignment() -> JSONResponse:
    return _fail(
        "no_curriculum_assignment",
        "Profil prodi mahasiswa belum terdaftar pada kurikulum mana pun",
    )


def _no_period() -> JSONResponse:
    return _fail(
        "period_not_found",
        "Tidak ada periode akademik aktif. Hubungi admin untuk mengaktifkan "
        "periode sebelum menyimpan jadwal kelas.",
    )


async def _active_period_id(db: AsyncSession) -> UUID | None:
    return (
        await db.execute(
            select(AcademicPeriod.academic_period_id).where(
                AcademicPeriod.is_active.is_(True)
            )
        )
    ).scalars().first()


async def _assignment(db: AsyncSession, user: User):
    try:
        return await ensure_assignment(db, user)
    except NoCurriculumAssignment:
        return None


def _updated_at(timetable: Timetable) -> str | None:
    value = getattr(timetable, "updated_at", None)
    if value is None:
        return None
    return value.isoformat() if hasattr(value, "isoformat") else str(value)


@router.get("/me/timetable", response_model=TimetableResponse)
async def get_my_timetable(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role != "student":
        return _non_student()
    if await _assignment(db, current_user) is None:
        return _no_assignment()

    period_id = await _active_period_id(db)
    if period_id is None:
        return _no_period()

    timetable = (
        await db.execute(
            select(Timetable).where(
                Timetable.user_id == current_user.user_id,
                Timetable.academic_period_id == period_id,
                Timetable.is_active.is_(True),
            )
        )
    ).scalars().first()
    if timetable is None:
        return TimetableResponse(academic_period_id=str(period_id))

    rows = (
        await db.execute(
            select(
                Course.course_code,
                ClassSection.class_section_id,
                ClassSection.section_code,
            )
            .join(
                TimetableItem,
                TimetableItem.class_section_id == ClassSection.class_section_id,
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
            .where(TimetableItem.timetable_id == timetable.timetable_id)
            .order_by(Course.course_code, ClassSection.section_code)
        )
    ).all()
    pdb_rows = (
        await db.execute(
            select(
                Course.course_code,
                PdbScheduleEntry.entry_id,
                PdbScheduleEntry.class_label,
            )
            .join(
                TimetablePdbItem,
                TimetablePdbItem.pdb_entry_id == PdbScheduleEntry.entry_id,
            )
            .join(Course, Course.course_id == PdbScheduleEntry.course_id)
            .where(TimetablePdbItem.timetable_id == timetable.timetable_id)
            .order_by(Course.course_code, PdbScheduleEntry.class_label)
        )
    ).all()
    selections = [
        (
            code,
            str(section_id),
            section_code,
        )
        for code, section_id, section_code in [*rows, *pdb_rows]
    ]
    selections.sort(key=lambda item: (item[0], item[2]))
    return TimetableResponse(
        academic_period_id=str(period_id),
        selections=[
            TimetableSelectionResponse(
                course_code=code,
                section_id=section_id,
                section_code=section_code,
            )
            for code, section_id, section_code in selections
        ],
        updated_at=_updated_at(timetable),
    )


@router.put("/me/timetable", response_model=TimetableResponse)
async def replace_my_timetable(
    request: TimetableSaveRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role != "student":
        return _non_student()
    assignment = await _assignment(db, current_user)
    if assignment is None:
        return _no_assignment()

    period_id = await _active_period_id(db)
    if period_id is None:
        return _no_period()

    seen_codes: set[str] = set()
    for selection in request.selections:
        if selection.course_code in seen_codes:
            return _fail(
                "duplicate_course",
                "Setiap mata kuliah hanya boleh memiliki satu section",
            )
        seen_codes.add(selection.course_code)

    curriculum_codes = set(
        (
            await db.execute(
                select(Course.course_code)
                .join(
                    CurriculumCourse,
                    CurriculumCourse.course_id == Course.course_id,
                )
                .where(
                    CurriculumCourse.curriculum_id == assignment.curriculum_id,
                    CurriculumCourse.is_active.is_(True),
                    Course.is_active.is_(True),
                )
            )
        ).scalars().all()
    )
    for selection in request.selections:
        if selection.course_code not in curriculum_codes:
            return _fail(
                "curriculum_mismatch",
                f"Mata kuliah {selection.course_code} tidak termasuk kurikulum "
                "yang ditetapkan",
            )

    section_ids = [selection.section_id for selection in request.selections]
    available: dict[UUID, tuple[str, str]] = {}
    available_pdb: dict[UUID, tuple[str, str]] = {}
    if section_ids:
        rows = (
            await db.execute(
                select(
                    ClassSection.class_section_id,
                    ClassSection.section_code,
                    Course.course_code,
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
                    ClassSection.class_section_id.in_(section_ids),
                    CourseOffering.academic_period_id == period_id,
                    Course.course_id.not_in(university_course_ids()),
                )
            )
        ).all()
        available = {
            section_id: (section_code, code)
            for section_id, section_code, code in rows
        }
        pdb_rows = (
            await db.execute(
                select(
                    PdbScheduleEntry.entry_id,
                    PdbScheduleEntry.class_label,
                    Course.course_code,
                )
                .join(Course, Course.course_id == PdbScheduleEntry.course_id)
                .where(
                    PdbScheduleEntry.entry_id.in_(section_ids),
                    Course.course_id.in_(university_course_ids()),
                )
            )
        ).all()
        available_pdb = {
            entry_id: (class_label, code)
            for entry_id, class_label, code in pdb_rows
        }

    selections: list[TimetableSelectionResponse] = []
    class_selections: list[TimetableSelectionInput] = []
    pdb_selections: list[TimetableSelectionInput] = []
    for selection in request.selections:
        found = available.get(selection.section_id)
        if found is not None and found[1] == selection.course_code:
            class_selections.append(selection)
        else:
            pdb_found = available_pdb.get(selection.section_id)
            if pdb_found is None or pdb_found[1] != selection.course_code:
                return _fail(
                    "section_not_found",
                    f"Section {selection.section_id} tidak tersedia untuk "
                    f"{selection.course_code} pada periode ini",
                )
            pdb_selections.append(selection)
            found = pdb_found
        selections.append(
            TimetableSelectionResponse(
                course_code=selection.course_code,
                section_id=str(selection.section_id),
                section_code=found[0],
            )
        )

    eligible_section_ids: set[UUID] = set()
    class_section_ids = [selection.section_id for selection in class_selections]
    if class_section_ids:
        eligible_section_ids = set(
            (
                await db.execute(
                    select(ClassSection.class_section_id)
                    .join(
                        OfferingComponent,
                        OfferingComponent.offering_component_id
                        == ClassSection.offering_component_id,
                    )
                    .join(
                        CourseOfferingEligibility,
                        CourseOfferingEligibility.course_offering_id
                        == OfferingComponent.course_offering_id,
                    )
                    .join(
                        CurriculumCourse,
                        CurriculumCourse.curriculum_course_id
                        == CourseOfferingEligibility.curriculum_course_id,
                    )
                    .where(
                        ClassSection.class_section_id.in_(class_section_ids),
                        CurriculumCourse.curriculum_id == assignment.curriculum_id,
                    )
                )
            ).scalars().all()
        )
    for selection in class_selections:
        if selection.section_id not in eligible_section_ids:
            return _fail(
                "section_not_eligible",
                f"Section untuk {selection.course_code} tidak memenuhi syarat "
                "kurikulum mahasiswa",
            )

    eligible_pdb_ids: set[UUID] = set()
    pdb_entry_ids = [selection.section_id for selection in pdb_selections]
    if pdb_entry_ids:
        eligible_pdb_ids = set(
            (
                await db.execute(
                    select(PdbScheduleEntry.entry_id)
                    .join(
                        CurriculumCourse,
                        CurriculumCourse.course_id == PdbScheduleEntry.course_id,
                    )
                    .where(
                        PdbScheduleEntry.entry_id.in_(pdb_entry_ids),
                        CurriculumCourse.curriculum_id == assignment.curriculum_id,
                        CurriculumCourse.course_scope.in_(PDB_SCOPES),
                        CurriculumCourse.is_active.is_(True),
                    )
                )
            ).scalars().all()
        )
    for selection in pdb_selections:
        if selection.section_id not in eligible_pdb_ids:
            return _fail(
                "section_not_eligible",
                f"Kelas PDB untuk {selection.course_code} tidak memenuhi syarat "
                "kurikulum mahasiswa",
            )

    timetable = (
        await db.execute(
            select(Timetable).where(
                Timetable.user_id == current_user.user_id,
                Timetable.academic_period_id == period_id,
            )
        )
    ).scalars().first()
    if timetable is None:
        timetable = Timetable(
            user_id=current_user.user_id,
            student_curriculum_assignment_id=assignment.student_curriculum_assignment_id,
            academic_period_id=period_id,
            timetable_name="Jadwal Utama",
            is_active=False,
        )
        db.add(timetable)
        await db.flush()
    elif timetable.is_active:
        timetable.is_active = False
        await db.flush()

    await db.execute(
        delete(TimetableItem).where(TimetableItem.timetable_id == timetable.timetable_id)
    )
    await db.execute(
        delete(TimetablePdbItem).where(
            TimetablePdbItem.timetable_id == timetable.timetable_id
        )
    )
    await db.flush()
    db.add_all(
        [
            TimetableItem(
                timetable_id=timetable.timetable_id,
                class_section_id=selection.section_id,
            )
            for selection in class_selections
        ]
    )
    db.add_all(
        [
            TimetablePdbItem(
                timetable_id=timetable.timetable_id,
                pdb_entry_id=selection.section_id,
            )
            for selection in pdb_selections
        ]
    )
    await db.flush()

    if request.selections:
        timetable.is_active = True
        await db.flush()

    await db.commit()

    selections.sort(key=lambda item: (item.course_code, item.section_code))
    return TimetableResponse(
        academic_period_id=str(period_id),
        selections=selections,
        updated_at=_updated_at(timetable),
    )

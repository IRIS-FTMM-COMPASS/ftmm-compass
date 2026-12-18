"""Aturan bersama untuk penjadwalan lintas program studi.

Blok jadwal memakai satu jam penuh per SKS (ADR 0004). Modul ini sengaja
tidak mengimpor modul router/endpoint lain agar dapat dipakai solver, papan
jadwal, dan admin tanpa siklus impor.
"""

import re
from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    AcademicPeriod,
    Course,
    CurriculumCourse,
    SchedulePeriodLock,
    StudyProgram,
)

DAY_NAMES = {1: "Senin", 2: "Selasa", 3: "Rabu", 4: "Kamis", 5: "Jumat"}

# MK PDB (universitas dan saintek/fakultas) dijadwalkan oleh universitas, bukan solver prodi.
UNIVERSITY_SCOPE = "universitas"
PDB_SCOPES = ("universitas", "fakultas")


def is_pdb_scope(scope: str | None) -> bool:
    return (scope or "").strip().lower() in PDB_SCOPES


def university_course_ids():
    """Subquery course_id MK PDB untuk dikecualikan dari penjadwalan prodi."""
    return select(CurriculumCourse.course_id).where(
        CurriculumCourse.course_scope.in_(PDB_SCOPES)
    )


NON_SCHEDULED_COURSE_TERMS = (
    "skripsi",
    "kkn",
    "kuliah kerja nyata",
    "pkl",
    "kerja lapangan",
    "magang",
)


def non_scheduled_course_ids():
    """Subquery course_id MK yang tidak memerlukan jadwal kuliah."""
    lowered = func.lower(func.coalesce(Course.course_name, ""))
    return select(Course.course_id).where(
        or_(*(lowered.contains(term) for term in NON_SCHEDULED_COURSE_TERMS))
    )


def is_practical_course_name(course_name: str | None) -> bool:
    """MK praktikum wajib dijadwalkan di ruang laboratorium."""
    normalized = " ".join((course_name or "").lower().split())
    return bool(re.search(r"\bpraktikum\b", normalized))


def is_lab_room_code(room_code: str | None) -> bool:
    """Ruang lab: kode berawalan LAB- atau ruang lab gedung Nani berpola 10.RN."""
    code = (room_code or "").strip().upper()
    return code.startswith("LAB-") or bool(re.fullmatch(r"\d+\.[A-Z]{2,5}", code))


def lab_room_matches_program(
    room_code: str | None, program_code: str | None
) -> bool:
    """Lab prodi sendiri: LAB-<PRODI> atau ruang berpola <nomor>.<PRODI>."""
    code = (room_code or "").strip().upper()
    program = (program_code or "").strip().upper()
    if not code or not program:
        return False
    return code == f"LAB-{program}" or code.endswith(f".{program}")


START_HOUR_MIN = 7
END_HOUR_MAX = 17

_STATUS_LABELS = {
    "draft": "Jadwal masih dalam proses",
    "in_progress": "Jadwal masih dalam proses",
    "final": "Jadwal final",
}


def hour_end(start_hour: int, credits: int) -> int:
    """Akhir blok dalam jam penuh; satu SKS memesan satu jam (ADR 0004)."""
    return start_hour + credits


def blocks_overlap(a_start: int, a_end: int, b_start: int, b_end: int) -> bool:
    """Dua blok bertabrakan bila rentangnya beririsan, bukan hanya bersentuhan."""
    return a_start < b_end and b_start < a_end


def is_valid_block(start_hour: int, credits: int) -> bool:
    """Blok sah bila SKS positif dan seluruh jamnya berada dalam rentang kuliah."""
    return (
        isinstance(start_hour, int)
        and isinstance(credits, int)
        and credits > 0
        and start_hour >= START_HOUR_MIN
        and hour_end(start_hour, credits) <= END_HOUR_MAX
    )


def status_label(state: str) -> str:
    """Label status jadwal untuk PJ Prodi dan PJ MK."""
    return _STATUS_LABELS.get(state, "Jadwal masih dalam proses")


async def is_period_released(db: AsyncSession, period_id: UUID) -> bool:
    """Jadwal resmi rilis setelah admin memvalidasi periode (kunci KRS terbuka)."""
    lock = await db.get(SchedulePeriodLock, period_id)
    return bool(lock and lock.krs_open)


async def current_period_id(db: AsyncSession) -> UUID | None:
    """Periode akademik aktif yang menjadi konteks Papan Jadwal Bersama."""
    result = await db.execute(
        select(AcademicPeriod.academic_period_id)
        .where(AcademicPeriod.is_active.is_(True))
        .order_by(
            AcademicPeriod.academic_year_start.desc(),
            AcademicPeriod.created_at.desc(),
        )
        .limit(1)
    )
    return result.scalar_one_or_none()


async def all_study_program_ids(db: AsyncSession) -> list[UUID]:
    """Seluruh prodi aktif yang diwakili pada Papan Jadwal Bersama."""
    result = await db.execute(
        select(StudyProgram.study_program_id)
        .where(StudyProgram.is_active.is_(True))
        .order_by(StudyProgram.program_code)
    )
    return list(result.scalars().all())

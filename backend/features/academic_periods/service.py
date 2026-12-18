"""Aturan periode akademik aktif lintas fitur."""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from academics import availability_term, derive_current_semester
from models import AcademicPeriod, StudentProfile


async def get_active_academic_period(db: AsyncSession) -> AcademicPeriod | None:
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


def semester_for_profile(profile: StudentProfile, period: AcademicPeriod | None) -> int:
    if period is None:
        return profile.current_semester
    return derive_current_semester(
        profile.admission_year, period.academic_year_start, period.term
    )


def period_availability(period: AcademicPeriod | None) -> tuple[bool, str | None]:
    if period is None:
        return False, None
    return bool(period.is_pre_krs), availability_term(
        period.term, bool(period.is_pre_krs)
    )


async def sync_student_semesters(db: AsyncSession, period: AcademicPeriod) -> int:
    profiles = (await db.execute(select(StudentProfile))).scalars().all()
    changed = 0
    for profile in profiles:
        semester = semester_for_profile(profile, period)
        if profile.current_semester != semester:
            profile.current_semester = semester
            changed += 1
    await db.flush()
    return changed

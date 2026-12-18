"""Pembuatan notifikasi bersama untuk semua fitur.

Satu baris per pengguna bila ``user_id`` diisi; baris ``target_role`` berlaku
untuk semua pengguna dengan role tersebut. Dedupe memakai pasangan
(type, title) yang deterministik per event, jadi pemanggilan ulang tidak
menciptakan notifikasi ganda.
"""

from datetime import datetime, timedelta, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    AcademicPeriod,
    ElectivePollingPeriod,
    SchedulePeriodSettings,
    User,
    UserNotification,
)


def period_label(period: AcademicPeriod) -> str:
    term = (period.term or "").capitalize()
    return f"{period.academic_year_start}/{period.academic_year_start + 1} {term}".strip()


async def _already_exists(
    db: AsyncSession,
    *,
    user_id: UUID | None,
    target_role: str | None,
    type_: str,
    title: str,
) -> bool:
    stmt = select(UserNotification.notification_id).where(
        UserNotification.type == type_,
        UserNotification.title == title,
    )
    if user_id is not None:
        stmt = stmt.where(UserNotification.user_id == user_id)
    else:
        stmt = stmt.where(UserNotification.target_role == target_role)
    return (await db.execute(stmt)).scalars().first() is not None


async def notify_user(
    db: AsyncSession,
    user_id: UUID,
    *,
    type: str,
    title: str,
    message: str,
    action_url: str | None = None,
    commit: bool = False,
    dedupe: bool = True,
) -> UserNotification | None:
    if dedupe and await _already_exists(
        db, user_id=user_id, target_role=None, type_=type, title=title
    ):
        return None
    row = UserNotification(
        user_id=user_id,
        target_role=None,
        title=title,
        message=message,
        type=type,
        action_url=action_url,
    )
    db.add(row)
    await db.flush()
    if commit:
        await db.commit()
    return row


async def notify_role(
    db: AsyncSession,
    role: str,
    *,
    type: str,
    title: str,
    message: str,
    action_url: str | None = None,
    commit: bool = False,
    dedupe: bool = True,
) -> UserNotification | None:
    if dedupe and await _already_exists(
        db, user_id=None, target_role=role, type_=type, title=title
    ):
        return None
    row = UserNotification(
        user_id=None,
        target_role=role,
        title=title,
        message=message,
        type=type,
        action_url=action_url,
    )
    db.add(row)
    await db.flush()
    if commit:
        await db.commit()
    return row


async def notify_all(
    db: AsyncSession,
    *,
    type: str,
    title: str,
    message: str,
    action_url: str | None = None,
    commit: bool = False,
    dedupe: bool = True,
) -> UserNotification | None:
    if dedupe and await _already_exists(
        db, user_id=None, target_role=None, type_=type, title=title
    ):
        return None
    row = UserNotification(
        user_id=None,
        target_role=None,
        title=title,
        message=message,
        type=type,
        action_url=action_url,
    )
    db.add(row)
    await db.flush()
    if commit:
        await db.commit()
    return row


def _reminder_stage(deadline: datetime, now: datetime) -> str | None:
    delta = deadline - now
    if delta < timedelta(0) or delta > timedelta(days=3):
        return None
    return "H-1" if delta <= timedelta(days=1) else "H-3"


async def materialize_deadline_reminders(db: AsyncSession, user: User) -> None:
    """Buat pengingat deadline H-3/H-1 untuk pengguna ini bila sudah waktunya."""
    now = datetime.now(timezone.utc)
    created = False

    if user.role == "lecturer":
        period = (
            await db.execute(
                select(AcademicPeriod)
                .where(AcademicPeriod.is_active.is_(True))
                .order_by(AcademicPeriod.academic_year_start.desc())
            )
        ).scalars().first()
        if period is not None:
            profile = user.lecturer_profile
            program_id = profile.study_program_id if profile is not None else None
            stmt = select(SchedulePeriodSettings).where(
                SchedulePeriodSettings.academic_period_id
                == period.academic_period_id,
                SchedulePeriodSettings.preference_deadline.is_not(None),
                SchedulePeriodSettings.preference_deadline >= now,
                SchedulePeriodSettings.preference_deadline <= now + timedelta(days=3),
            )
            if program_id is not None:
                stmt = stmt.where(
                    (SchedulePeriodSettings.study_program_id == program_id)
                    | (SchedulePeriodSettings.study_program_id.is_(None))
                )
            rows = (await db.execute(stmt)).scalars().all()
            label = period_label(period)
            for settings in rows:
                deadline = settings.preference_deadline
                if deadline is None:
                    continue
                if deadline.tzinfo is None:
                    deadline = deadline.replace(tzinfo=timezone.utc)
                stage = _reminder_stage(deadline, now)
                if stage is None:
                    continue
                row = await notify_user(
                    db,
                    user.user_id,
                    type="deadline",
                    title=f"Deadline pengisian {stage}: {label}",
                    message=(
                        f"Silahkan mengisi preferensi jadwal untuk periode "
                        f"akademik {label} dengan deadline pengisian paling "
                        f"lambat {deadline.strftime('%d %B %Y %H:%M')}."
                    ),
                    action_url="/preferences",
                )
                created = created or row is not None

    if user.role == "student":
        rows = (
            await db.execute(
                select(ElectivePollingPeriod).where(
                    ElectivePollingPeriod.status == "open",
                    ElectivePollingPeriod.end_date >= now,
                    ElectivePollingPeriod.end_date <= now + timedelta(days=3),
                )
            )
        ).scalars().all()
        for period in rows:
            deadline = period.end_date
            if deadline.tzinfo is None:
                deadline = deadline.replace(tzinfo=timezone.utc)
            stage = _reminder_stage(deadline, now)
            if stage is None:
                continue
            row = await notify_user(
                db,
                user.user_id,
                type="deadline",
                title=f"Deadline survei mata kuliah pilihan {stage}: {period.title}",
                message=(
                    f"Periode survei mata kuliah pilihan {period.title} "
                    f"({period.academic_year} {period.target_term}) ditutup "
                    f"pada {deadline.strftime('%d %B %Y %H:%M')}. "
                    "Silahkan lengkapi pilihan mata kuliah Anda."
                ),
                action_url="/survei",
            )
            created = created or row is not None

    if created:
        await db.commit()

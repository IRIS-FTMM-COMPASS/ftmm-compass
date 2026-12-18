"""Periode akademik berjalan, satu-satunya sumber untuk frontend."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from academics import (
    TERM_TITLES,
    availability_term,
    current_period,
    period_payload,
)
from api.errors import error_response
from auth import get_current_user
from authz import is_admin
from database import get_db
from models import AcademicPeriod, User
from notification_service import notify_all, period_label
from schemas import AcademicPeriodResponse, AcademicPeriodUpdateRequest

from .service import get_active_academic_period, sync_student_semesters

router = APIRouter()

_VALIDATION_ERROR = getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422)


def _period_item(period: AcademicPeriod) -> dict:
    return {
        "academic_period_id": str(period.academic_period_id),
        "academic_year_start": period.academic_year_start,
        "semester_number": period.semester_number,
        "term": period.term,
        "start_date": period.start_date.isoformat() if period.start_date else None,
        "end_date": period.end_date.isoformat() if period.end_date else None,
        "is_active": bool(period.is_active),
        "is_pre_krs": bool(period.is_pre_krs),
        "availability_term": availability_term(period.term, bool(period.is_pre_krs)),
    }


def _require_admin(current_user: User) -> JSONResponse | None:
    if not is_admin(current_user):
        return error_response(
            status.HTTP_403_FORBIDDEN,
            "forbidden",
            "Pengaturan periode akademik hanya tersedia untuk admin.",
            detail="Pengaturan periode akademik hanya tersedia untuk admin.",
        )
    return None


def _term_title(term: str | None) -> str:
    return TERM_TITLES.get(str(term or "").strip().lower(), str(term or "-"))


async def _notify_period_switch(db: AsyncSession, period: AcademicPeriod) -> None:
    label = period_label(period)
    open_term = availability_term(period.term, bool(period.is_pre_krs))
    extra = ""
    if period.is_pre_krs and open_term:
        extra = (
            f" Masa pra-KRS aktif: mata kuliah semester {_term_title(open_term)} "
            "dibuka untuk persiapan semester berikutnya."
        )
    await notify_all(
        db,
        type="info",
        title=f"Pergantian semester: {label}",
        message=(
            f"Periode akademik aktif telah diganti ke {label}. "
            f"Semester aktif mahasiswa disesuaikan otomatis.{extra}"
        ),
        action_url="/dashboard",
        dedupe=False,
    )


async def _notify_pre_krs(db: AsyncSession, period: AcademicPeriod) -> None:
    label = period_label(period)
    active_title = _term_title(period.term)
    if period.is_pre_krs:
        open_title = _term_title(availability_term(period.term, True))
        await notify_all(
            db,
            type="info",
            title=f"Masa pra-KRS dimulai: {label}",
            message=(
                f"Masa pra-KRS periode {label} telah dimulai. Mata kuliah "
                f"semester {open_title} dibuka dan mata kuliah semester "
                f"{active_title} ditutup untuk persiapan semester berikutnya."
            ),
            action_url="/course-finder",
            dedupe=False,
        )
        return
    await notify_all(
        db,
        type="info",
        title=f"Masa pra-KRS berakhir: {label}",
        message=(
            f"Masa pra-KRS periode {label} telah berakhir. Ketersediaan mata "
            f"kuliah kembali mengikuti semester {active_title}."
        ),
        action_url="/course-finder",
        dedupe=False,
    )


@router.get("/admin/academic-periods")
async def list_admin_academic_periods(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    denial = _require_admin(current_user)
    if denial is not None:
        return denial
    rows = (
        await db.execute(
            select(AcademicPeriod).order_by(
                AcademicPeriod.academic_year_start.desc(),
                AcademicPeriod.semester_number.asc().nulls_last(),
                AcademicPeriod.created_at.desc(),
            )
        )
    ).scalars().all()
    data = [_period_item(period) for period in rows]
    return {"data": data, "meta": {"total": len(data)}}


@router.patch("/admin/academic-periods/{period_id}/activate")
async def activate_academic_period(
    period_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    denial = _require_admin(current_user)
    if denial is not None:
        return denial
    target = await db.get(AcademicPeriod, period_id)
    if target is None:
        return error_response(
            status.HTTP_404_NOT_FOUND,
            "period_not_found",
            "Periode akademik tidak ditemukan.",
            detail="Periode akademik tidak ditemukan.",
        )
    rows = (await db.execute(select(AcademicPeriod))).scalars().all()
    active_ids = [row.academic_period_id for row in rows if row.is_active]
    if active_ids == [period_id]:
        return {"data": _period_item(target)}

    for period in rows:
        period.is_active = period.academic_period_id == period_id
        if not period.is_active:
            period.is_pre_krs = False

    await sync_student_semesters(db, target)
    await _notify_period_switch(db, target)
    await db.commit()
    await db.refresh(target)
    return {"data": _period_item(target)}


@router.patch("/admin/academic-periods/{period_id}")
async def update_academic_period(
    period_id: UUID,
    payload: AcademicPeriodUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    denial = _require_admin(current_user)
    if denial is not None:
        return denial
    if payload.term is None and payload.is_pre_krs is None:
        return error_response(
            _VALIDATION_ERROR,
            "validation_error",
            "Minimal satu pengaturan periode harus diisi.",
            detail="Minimal satu pengaturan periode harus diisi.",
            details=[
                {
                    "field": "term",
                    "message": "Isi term atau status masa pra-KRS.",
                    "code": "required_update",
                }
            ],
        )
    target = await db.get(AcademicPeriod, period_id)
    if target is None:
        return error_response(
            status.HTTP_404_NOT_FOUND,
            "period_not_found",
            "Periode akademik tidak ditemukan.",
            detail="Periode akademik tidak ditemukan.",
        )

    if payload.term is not None and payload.term != target.term:
        duplicate = (
            await db.execute(
                select(AcademicPeriod).where(
                    AcademicPeriod.academic_year_start
                    == target.academic_year_start,
                    AcademicPeriod.term == payload.term,
                    AcademicPeriod.academic_period_id
                    != target.academic_period_id,
                )
            )
        ).scalars().first()
        if duplicate is not None:
            label = (
                f"{target.academic_year_start}/{target.academic_year_start + 1} "
                f"{_term_title(payload.term)}"
            )
            message = (
                f"Periode {label} sudah tersedia. Aktifkan periode tersebut "
                "untuk mengganti semester."
            )
            return error_response(
                status.HTTP_409_CONFLICT,
                "period_term_conflict",
                message,
                detail=message,
            )

    term_changed = payload.term is not None and payload.term != target.term
    pre_krs_changed = (
        payload.is_pre_krs is not None
        and bool(payload.is_pre_krs) != bool(target.is_pre_krs)
    )
    if payload.term is not None:
        target.term = payload.term
    if payload.is_pre_krs is not None:
        target.is_pre_krs = bool(payload.is_pre_krs)

    if target.is_active:
        if term_changed:
            await sync_student_semesters(db, target)
            await _notify_period_switch(db, target)
        if pre_krs_changed:
            await _notify_pre_krs(db, target)

    await db.commit()
    await db.refresh(target)
    return {"data": _period_item(target)}


@router.get("/academic-periods/current", response_model=AcademicPeriodResponse)
async def get_current_academic_period(
    _user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    period = await get_active_academic_period(db)
    today = date.today()

    if period is None:
        year_start, term = current_period(today)
        return AcademicPeriodResponse(
            **period_payload(
                year_start,
                term,
                None,
                None,
                today,
                semester_number=None,
                is_pre_krs=False,
            )
        )

    return AcademicPeriodResponse(
        **period_payload(
            period.academic_year_start,
            period.term,
            period.start_date,
            period.end_date,
            today,
            semester_number=period.semester_number,
            is_pre_krs=bool(period.is_pre_krs),
        )
    )

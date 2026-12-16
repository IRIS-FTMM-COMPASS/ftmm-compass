"""Periode akademik berjalan, satu-satunya sumber untuk frontend."""

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from academics import current_period, period_payload
from api.errors import error_response
from auth import get_current_user
from authz import is_admin
from database import get_db
from models import AcademicPeriod, User
from schemas import AcademicPeriodResponse

router = APIRouter()


def _period_item(period: AcademicPeriod) -> dict:
    return {
        "academic_period_id": str(period.academic_period_id),
        "academic_year_start": period.academic_year_start,
        "semester_number": period.semester_number,
        "term": period.term,
        "start_date": period.start_date.isoformat() if period.start_date else None,
        "end_date": period.end_date.isoformat() if period.end_date else None,
        "is_active": bool(period.is_active),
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
    await db.execute(
        update(AcademicPeriod).values(
            is_active=AcademicPeriod.academic_period_id == period_id
        )
    )
    await db.commit()
    await db.refresh(target)
    return {"data": _period_item(target)}


@router.get("/academic-periods/current", response_model=AcademicPeriodResponse)
async def get_current_academic_period(
    _user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    period = (
        await db.execute(
            select(AcademicPeriod).where(AcademicPeriod.is_active.is_(True))
        )
    ).scalars().first()
    today = date.today()

    if period is None:
        year_start, term = current_period(today)
        return AcademicPeriodResponse(
            **period_payload(year_start, term, None, None, today, semester_number=None)
        )

    return AcademicPeriodResponse(
        **period_payload(
            period.academic_year_start,
            period.term,
            period.start_date,
            period.end_date,
            today,
            semester_number=period.semester_number,
        )
    )

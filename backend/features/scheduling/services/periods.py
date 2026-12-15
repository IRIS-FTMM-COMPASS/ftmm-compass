"""Resolve an explicit or active academic period for scheduling services."""

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from models import AcademicPeriod
from scheduling_common import current_period_id

from .errors import ServiceError


async def resolve_period(
    db: AsyncSession,
    period_id: UUID | None,
    *,
    not_found_message: str = "Periode akademik tidak ditemukan.",
    active_not_found_message: str | None = None,
) -> AcademicPeriod | ServiceError:
    if period_id is None:
        period_id = await current_period_id(db)
        if period_id is None:
            return ServiceError(
                404,
                "period_not_found",
                active_not_found_message or not_found_message,
            )
    period = await db.get(AcademicPeriod, period_id)
    if period is None:
        return ServiceError(404, "period_not_found", not_found_message)
    return period

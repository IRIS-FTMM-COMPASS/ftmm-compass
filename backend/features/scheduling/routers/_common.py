"""HTTP helpers shared by the scheduling preference routers."""

from collections.abc import Callable
from uuid import UUID

from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from api.errors import error_response
from models import AcademicPeriod

from ..services.errors import ServiceError
from ..services.periods import resolve_period as resolve_period_service


async def resolve_period(
    db: AsyncSession,
    requested_period_id: UUID | None,
    failure: Callable[[ServiceError], JSONResponse],
) -> AcademicPeriod | JSONResponse:
    result = await resolve_period_service(
        db,
        requested_period_id,
        active_not_found_message="Periode akademik aktif tidak ditemukan.",
    )
    if isinstance(result, ServiceError):
        return failure(result)
    return result


def service_error_response(
    error: ServiceError,
    *,
    no_detail_codes: frozenset[str] = frozenset(),
) -> JSONResponse:
    extra: dict[str, object] = {}
    if error.code == "conflicts_exist" and error.code in no_detail_codes:
        extra["conflicts"] = error.details
    kwargs: dict[str, object] = {"details": error.details, **extra}
    if error.code not in no_detail_codes:
        kwargs["detail"] = error.message
    return error_response(error.status_code, error.code, error.message, **kwargs)

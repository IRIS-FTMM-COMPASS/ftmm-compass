"""Endpoint jadwal PDB universitas/saintek untuk admin."""

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from authz import actor_scope
from database import get_db
from models import User
from schemas import (
    PdbScheduleMeta,
    PdbScheduleReplaceRequest,
    PdbScheduleResponse,
)

from ..services import pdb_schedule as service
from ..services.errors import ServiceError
from ._common import service_error_response as _reject

router = APIRouter()


def _require_admin(current_user: User) -> JSONResponse | None:
    actor = actor_scope(current_user)
    if actor is None:
        return _reject(
            ServiceError(
                status.HTTP_403_FORBIDDEN,
                "forbidden",
                "Jadwal PDB hanya dapat dikelola admin.",
            )
        )
    return None


@router.get("/scheduling/pdb-schedule", response_model=PdbScheduleResponse)
async def get_pdb_schedule(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    denied = _require_admin(current_user)
    if denied is not None:
        return denied
    result = await service.list_pdb_schedule(db)
    return PdbScheduleResponse(
        data=result["data"], meta=PdbScheduleMeta(**result["meta"])
    )


@router.put("/scheduling/pdb-schedule", response_model=PdbScheduleResponse)
async def put_pdb_schedule(
    payload: PdbScheduleReplaceRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    denied = _require_admin(current_user)
    if denied is not None:
        return denied
    result = await service.replace_pdb_schedule(db, payload, current_user)
    if isinstance(result, ServiceError):
        return _reject(result)
    return PdbScheduleResponse(
        data=result["data"], meta=PdbScheduleMeta(**result["meta"])
    )

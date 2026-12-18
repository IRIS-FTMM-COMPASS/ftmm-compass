"""Period-scoped preference settings and lecturer completion summary."""

from uuid import UUID

from fastapi import APIRouter, Body, Depends, Query, status
from fastapi.responses import JSONResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from authz import actor_scope
from database import get_db
from models import LecturerProfile, StudyProgram, User
from notification_service import notify_role, notify_user, period_label
from schemas import (
    PeriodSettingsRequest,
    PeriodSettingsResponse,
    PreferenceSummaryResponse,
)
from ..services.errors import ServiceError
from ..services.period_settings import get_settings, put_settings
from ..services.preferences import preference_summary
from ._common import resolve_period, service_error_response as _failure

router = APIRouter()




def _preference_admin_scope(
    current_user: User, requested_program_id: UUID | None
) -> UUID | None | JSONResponse:
    actor = actor_scope(current_user)
    if actor is None:
        return _failure(
            ServiceError(
                status.HTTP_403_FORBIDDEN,
                "forbidden",
                "Pengaturan preferensi hanya tersedia untuk admin dan PJ Prodi.",
            )
        )
    if actor.is_admin:
        return requested_program_id
    if requested_program_id is not None and requested_program_id != actor.program_id:
        return _failure(
            ServiceError(
                status.HTTP_403_FORBIDDEN,
                "forbidden",
                "PJ Prodi hanya dapat mengelola preferensi pada prodinya sendiri.",
            )
        )
    return actor.program_id


async def _resolve_study_program(
    db: AsyncSession, study_program_id: UUID
) -> StudyProgram | JSONResponse:
    program = await db.get(StudyProgram, study_program_id)
    if program is None:
        return _failure(
            ServiceError(
                status.HTTP_404_NOT_FOUND,
                "study_program_not_found",
                "Program studi tidak ditemukan.",
            )
        )
    return program


@router.get("/scheduling/period-settings", response_model=PeriodSettingsResponse)
async def get_period_settings(
    academic_period_id: UUID | None = Query(None),
    study_program_id: UUID | None = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    scope = _preference_admin_scope(current_user, study_program_id)
    if isinstance(scope, JSONResponse):
        return scope
    period = await resolve_period(db, academic_period_id, _failure)
    if isinstance(period, JSONResponse):
        return period
    program = None
    if scope is not None:
        program = await _resolve_study_program(db, scope)
        if isinstance(program, JSONResponse):
            return program
    return PeriodSettingsResponse.model_validate(
        await get_settings(db, period.academic_period_id, scope, program)
    )


@router.put("/scheduling/period-settings", response_model=PeriodSettingsResponse)
async def put_period_settings(
    payload: PeriodSettingsRequest = Body(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    actor = actor_scope(current_user)
    if (
        actor is not None
        and not actor.is_admin
        and "study_program_id" in payload.model_fields_set
        and payload.study_program_id != actor.program_id
    ):
        return _failure(
            ServiceError(
                status.HTTP_403_FORBIDDEN,
                "forbidden",
                "PJ Prodi hanya dapat mengatur deadline preferensi prodinya sendiri.",
            )
        )
    scope = _preference_admin_scope(current_user, payload.study_program_id)
    if isinstance(scope, JSONResponse):
        return scope
    period = await resolve_period(db, payload.academic_period_id, _failure)
    if isinstance(period, JSONResponse):
        return period
    program = None
    if scope is not None:
        program = await _resolve_study_program(db, scope)
        if isinstance(program, JSONResponse):
            return program
    updates = {
        field: getattr(payload, field)
        for field in (
            "preference_deadline",
            "course_management_deadline",
            "pjmk_deadline",
        )
        if field in payload.model_fields_set
    }
    if scope is not None and (
        "course_management_deadline" in updates or "pjmk_deadline" in updates
    ):
        return _failure(
            ServiceError(
                status.HTTP_422_UNPROCESSABLE_CONTENT
                if hasattr(status, "HTTP_422_UNPROCESSABLE_CONTENT")
                else 422,
                "global_deadline_only",
                "Batas Kelola MK dan PJMK hanya dapat diatur untuk cakupan global.",
            )
        )
    if not updates:
        return PeriodSettingsResponse.model_validate(
            await get_settings(db, period.academic_period_id, scope, program)
        )
    result = await put_settings(
        db,
        period.academic_period_id,
        scope,
        program,
        updates,
    )
    if isinstance(result, ServiceError):
        return _failure(result)
    if updates.get("preference_deadline") is not None:
        deadline = updates["preference_deadline"]
        label = period_label(period)
        message = (
            f"Silahkan mengisi preferensi jadwal untuk periode akademik "
            f"{label} dengan deadline pengisian paling lambat "
            f"{deadline.strftime('%d %B %Y %H:%M')}."
        )
        title = f"Pengisian preferensi dibuka: {label}"
        if scope is None:
            await notify_role(
                db,
                "lecturer",
                type="info",
                title=title,
                message=message,
                action_url="/preferences",
                commit=True,
            )
        else:
            user_ids = (
                await db.execute(
                    select(LecturerProfile.user_id).where(
                        LecturerProfile.study_program_id == scope
                    )
                )
            ).scalars().all()
            for user_id in user_ids:
                await notify_user(
                    db,
                    user_id,
                    type="info",
                    title=title,
                    message=message,
                    action_url="/preferences",
                )
            await db.commit()
    return PeriodSettingsResponse.model_validate(result)


@router.get(
    "/scheduling/preferences/summary",
    response_model=PreferenceSummaryResponse,
)
async def list_preference_summary(
    academic_period_id: UUID | None = Query(None),
    study_program_id: UUID | None = Query(None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    scope = _preference_admin_scope(current_user, study_program_id)
    if isinstance(scope, JSONResponse):
        return scope
    period = await resolve_period(db, academic_period_id, _failure)
    if isinstance(period, JSONResponse):
        return period
    if scope is not None:
        program = await _resolve_study_program(db, scope)
        if isinstance(program, JSONResponse):
            return program
    return PreferenceSummaryResponse.model_validate(
        await preference_summary(db, period.academic_period_id, scope)
    )

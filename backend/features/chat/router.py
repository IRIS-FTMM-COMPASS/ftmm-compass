"""Router HTTP. Setiap modul didaftarkan dua kali oleh app.py (v1 dan legacy)."""

import sys

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(line_buffering=True)
import json
import time
import uuid
from datetime import date
import httpx
from contextlib import nullcontext
from typing import AsyncGenerator
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from schemas import (
    ChatRequest,
    ChatResponse,
    StudentProfile,
    DegreePlanPayload,
)
from database import AsyncSessionLocal
from models import (
    ChatLog,
    CurriculumCourse,
    LecturerProfile,
    StudentCourseRecord,
    StudentProfile as StudentProfileModel,
    User,
)
from academics import grade_points, max_sks_from_ips
from features.academic_periods.service import (
    get_active_academic_period,
    semester_for_profile,
)
from auth import get_current_user
from catalog import normalize_prodi
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from rate_limit import limiter
from stream_control import stream_tracker
import settings

router = APIRouter()


import logging

from features.planning.router import normalize_plan_payload
from features.planning.planner import generate_study_plan
from features.chat.personal_context import build_personal_context

logger = logging.getLogger("ftmm_compass.gateway")


def _check_circular_url(service_url: str):
    current_port = int(settings.PORT_OVERRIDE or settings.DEFAULT_BACKEND_PORT)
    if f":{current_port}" in service_url:
        raise HTTPException(
            status_code=500,
            detail="Circular forwarding detected: CHATBOT_SERVICE_URL matches gateway port.",
        )


async def _chat_scope(user_id: uuid.UUID) -> tuple[str | None, bool]:
    """Ambil (prodi kanonik, pembatasan scope) dari profil pengguna di database."""
    stmt = (
        select(User)
        .options(
            selectinload(User.student_profile).selectinload(StudentProfileModel.study_program),
            selectinload(User.lecturer_profile).selectinload(LecturerProfile.study_program),
        )
        .where(User.user_id == user_id)
    )
    async with AsyncSessionLocal() as db_session:
        result = await db_session.execute(stmt)
        user = result.scalars().first()
        if user is None:
            return None, False
        if user.role == "student":
            profile = user.student_profile
            if profile is None or profile.study_program is None:
                return None, True
            program = profile.study_program
            return normalize_prodi(program.program_name) or program.program_code, True
        if user.role == "lecturer":
            profile = user.lecturer_profile
            if (
                profile is not None
                and profile.is_program_coordinator
                and profile.study_program is not None
            ):
                program = profile.study_program
                return normalize_prodi(program.program_name) or program.program_code, True
        return None, False


def _max_sks_from_ips(ips: float) -> int:
    return max_sks_from_ips(ips)


def _build_enriched_profile(
    profile: StudentProfile | None,
    student,
    records,
    active_period=None,
) -> StudentProfile:
    data = profile.model_dump() if profile else {}

    if student is not None:
        if student.study_program and student.study_program.program_name:
            data["program_studi"] = student.study_program.program_name
        data["semester_saat_ini"] = (
            semester_for_profile(student, active_period)
            if active_period is not None
            else student.current_semester
        )

    passed = [
        record
        for record in records
        if record.record_status == "passed" and record.curriculum_course is not None
    ]
    if not passed:
        return StudentProfile(**data)

    sks_lulus = sum(
        int(record.curriculum_course.credits_total or 0) for record in passed
    )
    quality_points = sum(
        grade_points(record.final_grade)
        * int(record.curriculum_course.credits_total or 0)
        for record in passed
    )
    data["riwayat_matkul_lulus"] = [
        record.curriculum_course.course.course_name
        if record.curriculum_course.course
        else str(record.curriculum_course.course_id)
        for record in passed
    ]
    data["sks_lulus"] = sks_lulus
    if sks_lulus:
        data["ipk"] = round(quality_points / sks_lulus, 2)

    by_period: dict[uuid.UUID, list] = {}
    for record in passed:
        by_period.setdefault(record.academic_period_id, []).append(record)
    latest_records = max(
        by_period.values(),
        key=lambda group: max(
            (record.completed_at for record in group if record.completed_at),
            default=date.min,
        ),
    )
    ips_sks = sum(
        int(record.curriculum_course.credits_total or 0)
        for record in latest_records
    )
    ips_quality = sum(
        grade_points(record.final_grade)
        * int(record.curriculum_course.credits_total or 0)
        for record in latest_records
    )
    if ips_sks:
        ips = round(ips_quality / ips_sks, 2)
        data["ips_terakhir"] = ips
        data["maks_sks_per_semester"] = _max_sks_from_ips(ips)

    return StudentProfile(**data)


async def _enrich_student_profile(
    user_id: uuid.UUID, profile: StudentProfile | None
) -> StudentProfile:
    async with AsyncSessionLocal() as db_session:
        student = (
            await db_session.execute(
                select(StudentProfileModel)
                .options(selectinload(StudentProfileModel.study_program))
                .where(StudentProfileModel.user_id == user_id)
            )
        ).scalars().first()
        records = (
            await db_session.execute(
                select(StudentCourseRecord)
                .options(
                    selectinload(StudentCourseRecord.curriculum_course).selectinload(
                        CurriculumCourse.course
                    )
                )
                .where(StudentCourseRecord.user_id == user_id)
            )
        ).scalars().all()
        active_period = await get_active_academic_period(db_session)
    return _build_enriched_profile(profile, student, records, active_period)


async def log_chat_metadata(
    session_id: str,
    user_message: str,
    assistant_reply: str | None,
    action_type: str | None,
    routing_mode: str | None,
    latency_ms: float | None,
    user_id: uuid.UUID | None = None,
) -> None:
    try:
        async with AsyncSessionLocal() as db_session:
            chat_log = ChatLog(
                session_id=session_id,
                user_id=user_id,
                user_message=user_message,
                assistant_reply=assistant_reply,
                action_type=action_type,
                routing_mode=routing_mode,
                latency_ms=latency_ms,
            )
            db_session.add(chat_log)
            await db_session.commit()
    except Exception as exc:
        logger.warning(f"Failed to log chat metadata to PostgreSQL: {exc}")


async def handle_chat(
    request: ChatRequest,
    user: User,
    client_request: Request | None = None,
) -> ChatResponse:
    _check_circular_url(settings.CHATBOT_SERVICE_URL)
    start_time = time.perf_counter()
    session_id = request.session_id or (client_request.headers.get("x-session-id") if client_request else None) or "default"
    user_id = user.user_id
    scoped_prodi, is_scoped = await _chat_scope(user_id)
    request.student_profile = await _enrich_student_profile(
        user_id, request.student_profile
    )
    if is_scoped:
        request.student_profile.program_studi = scoped_prodi
    personal_context = await build_personal_context(user)

    try:
        async with httpx.AsyncClient(timeout=settings.CHATBOT_TIMEOUT_SECONDS) as client:
            payload = {
                "message": request.message,
                "session_id": session_id,
                "history": [{"role": m.role, "content": m.content} for m in request.history],
                "student_profile": request.student_profile.model_dump() if request.student_profile else {},
                "personal_context": personal_context,
            }
            resp = await client.post(f"{settings.CHATBOT_SERVICE_URL}/api/chat", json=payload)
            if resp.status_code == 200:
                data = resp.json()
                updated_profile = StudentProfile(**(data.get("updated_profile") or {}))
                action_type = data.get("action_type") or "GENERAL"
                raw_plan = data.get("plan_payload")
                if is_scoped:
                    updated_profile.program_studi = scoped_prodi
                    if raw_plan and isinstance(raw_plan, dict) and isinstance(raw_plan.get("summary"), dict):
                        raw_plan["summary"]["program_studi"] = scoped_prodi

                plan_payload: DegreePlanPayload | None = None

                if raw_plan and isinstance(raw_plan, dict) and raw_plan.get("plan"):
                    plan_payload = normalize_plan_payload(raw_plan, updated_profile)
                elif action_type == "PLAN_GENERATED" and updated_profile.program_studi:
                    plan_payload = generate_study_plan(updated_profile)

                elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
                latency_ms = data.get("latency_ms") if data.get("latency_ms") is not None else elapsed_ms
                routing_mode = data.get("routing_mode")
                reply = data.get("reply", "")

                await log_chat_metadata(
                    session_id=session_id,
                    user_message=request.message,
                    assistant_reply=reply,
                    action_type=action_type,
                    routing_mode=routing_mode,
                    latency_ms=latency_ms,
                    user_id=user_id,
                )

                return ChatResponse(
                    reply=reply,
                    updated_profile=updated_profile,
                    plan_payload=plan_payload,
                    widget_payload=data.get("widget_payload"),
                    action_type=action_type,
                    missing_slots=[],
                    routing_mode=routing_mode,
                    latency_ms=latency_ms,
                )
            try:
                err_json = resp.json()
                err_msg = (
                    err_json.get("error", {}).get("message")
                    or err_json.get("detail")
                    or f"Chatbot microservice error: {resp.text}"
                )
            except Exception:
                err_msg = f"Chatbot microservice error: {resp.text}"
            raise HTTPException(
                status_code=resp.status_code,
                detail=err_msg,
            )
    except HTTPException:
        raise
    except (httpx.ConnectError, ConnectionError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Layanan Chatbot AI offline ({exc.__class__.__name__}). Pastikan kontainer ftmm-compass-chatbot aktif di port 8000.",
            headers={"Retry-After": "5"},
        )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Waktu tunggu layanan Chatbot AI habis.",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Error gateway chat: {str(exc)}",
        )


async def handle_chat_stream(
    request: ChatRequest,
    user: User,
    client_request: Request | None = None,
) -> StreamingResponse:
    _check_circular_url(settings.CHATBOT_SERVICE_URL)
    session_id = request.session_id or (client_request.headers.get("x-session-id") if client_request else None) or "default"
    user_id = user.user_id
    scoped_prodi, is_scoped = await _chat_scope(user_id)
    request.student_profile = await _enrich_student_profile(
        user_id, request.student_profile
    )
    if is_scoped:
        request.student_profile.program_studi = scoped_prodi
    personal_context = await build_personal_context(user)

    payload = {
        "message": request.message,
        "session_id": session_id,
        "history": [{"role": m.role, "content": m.content} for m in request.history],
        "student_profile": request.student_profile.model_dump() if request.student_profile else {},
        "personal_context": personal_context,
    }
    if not await stream_tracker.acquire():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Batas koneksi streaming tercapai. Coba lagi nanti.",
            headers={"Retry-After": "5"},
        )
    start_time = time.perf_counter()
    client = httpx.AsyncClient(timeout=settings.CHATBOT_TIMEOUT_SECONDS)
    try:
        stream_cm = client.stream(
            "POST",
            f"{settings.CHATBOT_SERVICE_URL}/api/v1/chat/stream",
            json=payload,
        )
        response = await stream_cm.__aenter__()
    except (httpx.ConnectError, ConnectionError) as exc:
        await client.aclose()
        await stream_tracker.release(start_time)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Layanan Chatbot AI offline ({exc.__class__.__name__}). Pastikan kontainer ftmm-compass-chatbot aktif di port 8000.",
            headers={"Retry-After": "5"},
        )
    except httpx.TimeoutException:
        await client.aclose()
        await stream_tracker.release(start_time)
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Waktu tunggu layanan Chatbot AI habis.",
        )

    if response.status_code != 200:
        err_text = await response.aread()
        try:
            err_json = json.loads(err_text)
            err_msg = (
                err_json.get("error", {}).get("message")
                or err_json.get("detail")
                or err_text.decode("utf-8", errors="ignore")
            )
        except Exception:
            err_msg = f"Chatbot microservice error ({response.status_code}): {err_text.decode('utf-8', errors='ignore')}"
        try:
            await stream_cm.__aexit__(None, None, None)
        finally:
            await client.aclose()
            await stream_tracker.release(start_time)
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=err_msg)

    async def client_gone() -> bool:
        return client_request is not None and await client_request.is_disconnected()

    async def stream_generator() -> AsyncGenerator[str, None]:
        accumulated_tokens: list[str] = []
        final_reply: str | None = None
        action_type: str | None = None
        routing_mode: str | None = None
        latency_ms: float | None = None

        try:
            if await client_gone():
                return

            async with nullcontext(response):
                if response.status_code != 200:
                    err_text = await response.aread()
                    try:
                        err_json = json.loads(err_text)
                        err_msg = (
                            err_json.get("error", {}).get("message")
                            or err_json.get("detail")
                            or err_text.decode("utf-8", errors="ignore")
                        )
                        err_code = err_json.get("error", {}).get("code") or (
                            "upstream_service_unavailable" if response.status_code == 503 else "upstream_error"
                        )
                    except Exception:
                        err_msg = f"Chatbot microservice error ({response.status_code}): {err_text.decode('utf-8', errors='ignore')}"
                        err_code = "upstream_service_unavailable" if response.status_code == 503 else "upstream_error"

                    error_payload = {
                        "error": {
                            "code": err_code,
                            "message": err_msg,
                        },
                        "token": "",
                        "done": True,
                    }
                    elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
                    await log_chat_metadata(
                        session_id=session_id,
                        user_message=request.message,
                        assistant_reply=err_msg,
                        action_type="ERROR",
                        routing_mode="ERROR",
                        latency_ms=elapsed_ms,
                        user_id=user_id,
                    )
                    yield f"data: {json.dumps(error_payload, ensure_ascii=False)}\n\n"
                    return

                lines = response.aiter_lines()
                while True:
                    if await client_gone():
                        return
                    if stream_tracker.queue_full(len(accumulated_tokens)):
                        break
                    try:
                        line = await lines.__anext__()
                    except StopAsyncIteration:
                        break
                    if line:
                        yield f"{line}\n\n"
                        if line.startswith("data:"):
                            raw_json = line[5:].strip()
                            try:
                                event_data = json.loads(raw_json)
                                if event_data.get("token"):
                                    if not accumulated_tokens:
                                        stream_tracker.record_first_token(start_time)
                                    accumulated_tokens.append(event_data["token"])
                                if event_data.get("done"):
                                    if event_data.get("reply"):
                                        final_reply = event_data["reply"]
                                    action_type = event_data.get("action_type")
                                    routing_mode = event_data.get("routing_mode")
                                    latency_ms = event_data.get("latency_ms")
                            except Exception as exc:
                                logger.debug("Frame SSE dilewati: %s", exc)

            assistant_reply = final_reply or "".join(accumulated_tokens)
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            if latency_ms is None:
                latency_ms = elapsed_ms
            await log_chat_metadata(
                session_id=session_id,
                user_message=request.message,
                assistant_reply=assistant_reply,
                action_type=action_type or "GENERAL",
                routing_mode=routing_mode,
                latency_ms=latency_ms,
                user_id=user_id,
            )
        except (httpx.ConnectError, ConnectionError) as exc:
            err_msg = f"Layanan Chatbot AI offline ({exc.__class__.__name__}). Pastikan kontainer ftmm-compass-chatbot aktif di port 8000."
            err_payload = {
                "error": {
                    "code": "upstream_service_unavailable",
                    "message": err_msg,
                },
                "token": "",
                "done": True,
            }
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            await log_chat_metadata(
                session_id=session_id,
                user_message=request.message,
                assistant_reply=err_msg,
                action_type="ERROR",
                routing_mode="ERROR",
                latency_ms=elapsed_ms,
                user_id=user_id,
            )
            yield f"data: {json.dumps(err_payload, ensure_ascii=False)}\n\n"
        except httpx.TimeoutException:
            err_msg = "Waktu tunggu layanan Chatbot AI habis."
            err_payload = {
                "error": {
                    "code": "upstream_timeout",
                    "message": err_msg,
                },
                "token": "",
                "done": True,
            }
            elapsed_ms = round((time.perf_counter() - start_time) * 1000, 2)
            await log_chat_metadata(
                session_id=session_id,
                user_message=request.message,
                assistant_reply=err_msg,
                action_type="ERROR",
                routing_mode="ERROR",
                latency_ms=elapsed_ms,
                user_id=user_id,
            )
            yield f"data: {json.dumps(err_payload, ensure_ascii=False)}\n\n"
        finally:
            try:
                await stream_cm.__aexit__(None, None, None)
            finally:
                await client.aclose()
                await stream_tracker.release(start_time)

    return StreamingResponse(stream_generator(), media_type="text/event-stream")


async def _assert_session_owner(session_id: str, user_id: uuid.UUID) -> None:
    async with AsyncSessionLocal() as db_session:
        result = await db_session.execute(
            select(ChatLog.user_id)
            .where(ChatLog.session_id == session_id)
            .distinct()
        )
        owners = [row for row in result.scalars().all() if row is not None]
    if not owners or any(owner != user_id for owner in owners):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sesi obrolan tidak ditemukan.",
        )


async def handle_reset_chat_session(session_id: str, user: User) -> dict:
    await _assert_session_owner(session_id, user.user_id)
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.delete(
                f"{settings.CHATBOT_SERVICE_URL}/api/v1/chat/sessions/{session_id}"
            )
    except (httpx.ConnectError, ConnectionError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Layanan Chatbot AI offline ({exc.__class__.__name__}).",
            headers={"Retry-After": "5"},
        )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Waktu tunggu layanan Chatbot AI habis.",
        )
    if response.status_code >= 400:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Reset sesi chatbot gagal ({response.status_code}).",
        )

    return {
        "status": "success",
        "message": f"Sesi obrolan '{session_id}' berhasil direset.",
        "session_id": session_id,
    }




@router.post("/chat", response_model=ChatResponse)
@limiter.limit("20/minute", override_defaults=False)
async def v1_chat(
    request: Request,
    chat_request: ChatRequest,
    current_user: User = Depends(get_current_user),
):
    return await handle_chat(chat_request, user=current_user, client_request=request)


@router.post("/chat/stream")
@limiter.limit("20/minute", override_defaults=False)
async def v1_chat_stream(
    request: Request,
    chat_request: ChatRequest,
    current_user: User = Depends(get_current_user),
):
    return await handle_chat_stream(
        chat_request,
        user=current_user,
        client_request=request,
    )


@router.delete("/chat/sessions/{session_id}")
async def v1_reset_chat_session(
    session_id: str,
    current_user: User = Depends(get_current_user),
):
    return await handle_reset_chat_session(session_id, current_user)



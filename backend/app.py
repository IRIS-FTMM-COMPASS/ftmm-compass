"""FTMM Compass Gateway: komposisi aplikasi.

Router per resource ada di `api/`; setiap router dipasang dua kali: `/api/v1`
(kanonik) dan `/api` (legacy, tanpa duplikasi handler).
"""

import os
import time
from contextlib import asynccontextmanager

import httpx

from fastapi import APIRouter, FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from features import (
    academic_periods,
    admin,
    auth,
    catalog as catalog_feature,
    chat,
    class_sections,
    course_records,
    dashboard,
    health,
    planning,
    polling,
    scheduling,
    timetable,
)
from features.planning.router import v1_generate_plan, v1_validate_plan
from api.errors import error_response
from catalog import refresh_from_db
from rate_limit import limiter
from schemas import DegreePlanPayload, PlanValidationResponse
import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        import concurrent.futures
        from alembic.config import Config
        from alembic import command
        alembic_ini_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "alembic.ini")
        if os.path.exists(alembic_ini_path):
            alembic_cfg = Config(alembic_ini_path)
            with concurrent.futures.ThreadPoolExecutor() as executor:
                executor.submit(command.upgrade, alembic_cfg, "head").result()
            print("[OK] Alembic migrations successfully applied to head", flush=True)
    except Exception as e:
        print(f"[WARN] Alembic migration notice: {e}", flush=True)

    if settings.AUTO_SEED:
        try:
            from scripts.seed import seed_data
            await seed_data()
        except Exception as e:
            print(f"[WARN] Auto-seed skipped or encountered an error: {e}", flush=True)

    try:
        from database import AsyncSessionLocal
        async with AsyncSessionLocal() as session:
            total_courses = await refresh_from_db(session)
        print(f"[OK] Katalog aktif dari database: {total_courses} mata kuliah", flush=True)
    except Exception as e:
        print(f"[WARN] Katalog DB tidak terbaca, memakai Ekstrak: {e}", flush=True)

    current_port = settings.PORT_OVERRIDE or settings.DEFAULT_BACKEND_PORT
    print(f"\n[INFO] FTMM Compass Gateway is LIVE & READY", flush=True)
    print(f"       Base API: http://127.0.0.1:{current_port}/api/v1", flush=True)
    print(f"       Swagger Docs: http://127.0.0.1:{current_port}/docs", flush=True)
    print(f"       Health Check: http://127.0.0.1:{current_port}/api/v1/health\n", flush=True)
    yield



app = FastAPI(
    title="FTMM Compass AI Study Planner Gateway",
    description="Backend Gateway API connecting FTMM Compass UI with the Hybrid RAG-CAG Chatbot microservice and prerequisite validator.",
    version="1.1.0",
    lifespan=lifespan,
)

app.state.limiter = limiter

app.add_middleware(SlowAPIMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=settings.CORS_ALLOW_CREDENTIALS,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Registered after CORS/SlowAPI so it wraps them and also logs preflight and 429 responses.
@app.middleware("http")
async def log_api_request(request: Request, call_next):
    started = time.perf_counter()
    try:
        response = await call_next(request)
    except Exception:
        elapsed_ms = (time.perf_counter() - started) * 1000
        print(
            f"[API] {request.method} {request.url.path} -> 500 ({elapsed_ms:.0f}ms)",
            flush=True,
        )
        raise
    elapsed_ms = (time.perf_counter() - started) * 1000
    print(
        f"[API] {request.method} {request.url.path} -> "
        f"{response.status_code} ({elapsed_ms:.0f}ms)",
        flush=True,
    )
    return response


def mount_resource(router):
    """Daftarkan resource yang sama pada tier kanonik dan legacy."""
    app.include_router(router, prefix="/api/v1", tags=["v1"])
    app.include_router(router, prefix="/api", include_in_schema=False, tags=["legacy"])


for resource in (
    health,
    auth,
    admin,
    class_sections,
    catalog_feature,
    chat,
    planning,
    polling,
    dashboard,
    academic_periods,
    course_records,
    timetable,
    scheduling,
):
    mount_resource(resource.router)


info_router = APIRouter()


@info_router.get("")
@info_router.get("/")
@info_router.get("/version")
async def service_info():
    return {
        "service": app.title,
        "version": app.version,
        "api_version": "v1",
        "docs": "/docs",
        "health": "/api/v1/health",
    }


mount_resource(info_router)
app.add_api_route("/", service_info, methods=["GET"], include_in_schema=False)

# Dua path legacy dengan nama berbeda tetap dilayani tanpa salinan handler.
app.add_api_route(
    "/api/plan/validate",
    v1_validate_plan,
    methods=["POST"],
    response_model=PlanValidationResponse,
    include_in_schema=False,
)
app.add_api_route(
    "/api/plan/generate",
    v1_generate_plan,
    methods=["POST"],
    response_model=DegreePlanPayload,
    include_in_schema=False,
)


@app.exception_handler(RateLimitExceeded)
def rate_limit_exceeded_handler(request: Request, exc: RateLimitExceeded):
    limit = getattr(exc, "limit", None)
    item = getattr(limit, "limit", None)
    get_expiry = getattr(item, "get_expiry", None)
    retry_after = int(get_expiry()) if callable(get_expiry) else 60
    return error_response(
        status.HTTP_429_TOO_MANY_REQUESTS,
        "rate_limit_exceeded",
        f"Batas pengiriman pesan terlampaui. Coba lagi dalam {retry_after} detik.",
        retry_after=retry_after,
        headers={"Retry-After": str(retry_after)},
    )


@app.exception_handler(ConnectionError)
async def connection_error_handler(request: Request, exc: ConnectionError):
    message = "Layanan Chatbot AI offline. Pastikan kontainer ftmm-compass-chatbot aktif di port 8000."
    return error_response(
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "upstream_service_unavailable",
        message,
        detail=message,
        details=[{"message": str(exc)}],
        headers={"Retry-After": "5"},
    )


@app.exception_handler(httpx.ConnectError)
async def httpx_connect_error_handler(request: Request, exc: httpx.ConnectError):
    message = "Layanan Chatbot AI offline. Pastikan kontainer ftmm-compass-chatbot aktif di port 8000."
    return error_response(
        status.HTTP_503_SERVICE_UNAVAILABLE,
        "upstream_service_unavailable",
        message,
        detail=message,
        details=[{"message": str(exc)}],
        headers={"Retry-After": "5"},
    )


@app.exception_handler(httpx.TimeoutException)
async def httpx_timeout_handler(request: Request, exc: httpx.TimeoutException):
    message = "Waktu tunggu layanan Chatbot AI habis."
    return error_response(
        status.HTTP_504_GATEWAY_TIMEOUT,
        "upstream_timeout",
        message,
        detail=message,
        details=[{"message": str(exc)}],
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    message = "Request validation failed"
    return error_response(
        getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422),
        "validation_error",
        message,
        detail=message,
        details=[
            {
                "field": ".".join(str(loc) for loc in err["loc"]),
                "message": err["msg"],
                "code": err["type"],
            }
            for err in exc.errors()
        ],
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    headers = getattr(exc, "headers", None)
    if exc.status_code == status.HTTP_503_SERVICE_UNAVAILABLE:
        code = "upstream_service_unavailable"
    elif exc.status_code == status.HTTP_504_GATEWAY_TIMEOUT:
        code = "upstream_timeout"
    elif exc.status_code == status.HTTP_401_UNAUTHORIZED:
        code = "unauthorized"
    elif exc.status_code == status.HTTP_403_FORBIDDEN:
        code = "forbidden"
    elif exc.status_code in (getattr(status, "HTTP_422_UNPROCESSABLE_CONTENT", 422), 422):
        code = "validation_error"
    elif exc.status_code == status.HTTP_404_NOT_FOUND:
        code = "not_found"
    elif exc.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR:
        code = "internal_server_error"
    else:
        code = "http_error"

    return error_response(
        exc.status_code,
        code,
        str(exc.detail),
        detail=exc.detail,
        headers=headers,
    )


@app.exception_handler(StarletteHTTPException)
async def starlette_http_exception_handler(
    request: Request, exc: StarletteHTTPException
):
    code_by_status = {
        status.HTTP_401_UNAUTHORIZED: "unauthorized",
        status.HTTP_403_FORBIDDEN: "forbidden",
        status.HTTP_404_NOT_FOUND: "not_found",
        422: "validation_error",
    }
    status_code = exc.status_code
    if (
        status_code == status.HTTP_405_METHOD_NOT_ALLOWED
        and request.url.path.rstrip("/")
        in ("/api/v1/admin/accounts", "/api/admin/accounts")
    ):
        status_code = status.HTTP_404_NOT_FOUND
    message = (
        "Endpoint tidak ditemukan."
        if status_code == status.HTTP_404_NOT_FOUND
        else str(exc.detail)
    )
    return error_response(
        status_code,
        code_by_status.get(status_code, "http_error"),
        message,
        detail=exc.detail,
        headers=getattr(exc, "headers", None),
    )


def internal_error_response() -> JSONResponse:
    return error_response(
        status.HTTP_500_INTERNAL_SERVER_ERROR,
        "internal_server_error",
        "Terjadi kesalahan internal. Silakan coba lagi nanti.",
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    return internal_error_response()


def find_free_port(start_port: int = 8001, max_port: int = 8050) -> int:
    import socket

    if settings.PORT_OVERRIDE:
        return int(settings.PORT_OVERRIDE)
    for p in range(start_port, max_port + 1):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("0.0.0.0", p))
                return p
            except OSError:
                continue
    return start_port


if __name__ == "__main__":
    import atexit
    import uvicorn
    from pathlib import Path

    port = find_free_port()
    port_file = Path(__file__).resolve().parent.parent / ".backend-port"
    try:
        port_file.write_text(str(port), encoding="utf-8")

        def cleanup_port_file():
            if port_file.exists():
                try:
                    port_file.unlink()
                except OSError:
                    pass

        atexit.register(cleanup_port_file)
    except Exception as e:
        print(f"Warning: could not write .backend-port: {e}")

    print(f"Starting FTMM Compass Backend Gateway on http://0.0.0.0:{port}")
    uvicorn.run("app:app", host="0.0.0.0", port=port, reload=True, access_log=False)

"""Router HTTP. Setiap modul didaftarkan dua kali oleh app.py (v1 dan legacy)."""

import sys

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(line_buffering=True)
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(line_buffering=True)
import logging
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy import select, or_, cast, String
from sqlalchemy.ext.asyncio import AsyncSession
from schemas import (
    CourseModel,
    AdminCourseCreateRequest,
    AdminCourseUpdateRequest,
    CourseSearchResponse,
    CourseSearchItem,
)
from api.errors import error_response
from database import get_db
from models import (
    User,
    Course,
    CurriculumCourse,
)
from auth import get_current_user
from prodi_access import resolve_catalog_prodi
from catalog import (
    authoritative_curriculum_id,
    catalog_cache_get_checked,
    catalog_cache_set,
    get_catalog_from_source,
    get_courses_for_program,
    get_all_courses,
    get_available_programs,
    get_course,
    normalize_prodi,
    refresh_from_db,
    replace_prerequisites,
    invalidate_catalog_cache,
)

router = APIRouter()


def _catalog_error(status_code: int, code: str, message: str) -> JSONResponse:
    return error_response(status_code, code, message, detail=message)


def _effective_curriculum_year(
    courses: list[CourseModel], requested: int | None
) -> int | None:
    if requested is not None:
        return requested
    years = [course.curriculum_year for course in courses if course.curriculum_year is not None]
    return max(years) if years else None


async def handle_list_courses(
    db: AsyncSession,
    prodi: str | None = None,
    program_studi: str | None = None,
    semester: int | None = None,
    q: str | None = None,
    page: int | None = None,
    per_page: int | None = None,
    curriculum_year: int | None = None,
    current_user: User = Depends(get_current_user),
) -> Any:
    scoped = resolve_catalog_prodi(current_user)
    if isinstance(scoped, JSONResponse):
        return scoped
    target_prodi = scoped if scoped is not None else (prodi or program_studi)
    norm_prodi = normalize_prodi(target_prodi) if target_prodi else None
    cache_key = ("list", scoped, norm_prodi, semester, q, page, per_page, curriculum_year)
    cached = await catalog_cache_get_checked(db, cache_key)
    if cached is not None:
        return cached
    catalog, source = await get_catalog_from_source(db, curriculum_year=curriculum_year)

    if not norm_prodi or norm_prodi.lower() in ("all", "semua"):
        courses = get_all_courses(catalog)
        active_prodi = "Semua Program Studi"
    else:
        active_prodi = norm_prodi
        courses = get_courses_for_program(active_prodi, catalog)
    selected_year = _effective_curriculum_year(courses, curriculum_year)

    if semester is not None:
        courses = [c for c in courses if c.semester == semester]

    if q and q.strip():
        q_clean = q.strip().lower()
        courses = [
            c for c in courses
            if q_clean in c.name.lower() or q_clean in (c.code or "").lower() or q_clean in c.desc.lower()
        ]

    if page is not None or per_page is not None:
        p = max(page or 1, 1)
        pp = max(per_page or 20, 1)
        total = len(courses)
        total_pages = (total + pp - 1) // pp if total > 0 else 0
        sliced = courses[(p - 1) * pp : p * pp]

        prefix = f"/api/v1/courses?per_page={pp}"
        if norm_prodi:
            prefix += f"&prodi={norm_prodi}"
        if semester:
            prefix += f"&semester={semester}"
        if q:
            prefix += f"&q={q}"

        payload = {
            "source": source,
            "curriculum_year": selected_year,
            "data": [c.model_dump() for c in sliced],
            "meta": {
                "total": total,
                "page": p,
                "per_page": pp,
                "total_pages": total_pages,
            },
            "links": {
                "self": f"{prefix}&page={p}",
                "next": f"{prefix}&page={p + 1}" if p < total_pages else None,
                "prev": f"{prefix}&page={p - 1}" if p > 1 else None,
                "first": f"{prefix}&page=1",
                "last": f"{prefix}&page={total_pages}" if total_pages > 0 else None,
            },
            "program_studi": active_prodi,
        }
        if source == "database":
            catalog_cache_set(cache_key, payload)
        return payload

    payload = {
        "source": source,
        "curriculum_year": selected_year,
        "program_studi": active_prodi,
        "total_courses": len(courses),
        "programs": [active_prodi] if scoped else get_available_programs(catalog),
        "courses": [c.model_dump() for c in courses],
    }
    if source == "database":
        catalog_cache_set(cache_key, payload)
    return payload


async def handle_search_courses(
    db: AsyncSession,
    q: str,
    prodi: str | None = None,
    program_studi: str | None = None,
    top_k: int = 5,
    curriculum_year: int | None = None,
    current_user: User = Depends(get_current_user),
) -> CourseSearchResponse:
    scoped = resolve_catalog_prodi(current_user)
    if isinstance(scoped, JSONResponse):
        return scoped
    target_prodi = scoped if scoped is not None else (prodi or program_studi)
    norm_prodi = normalize_prodi(target_prodi) if target_prodi else None
    cache_key = ("search", scoped, q, norm_prodi, top_k, curriculum_year)
    cached = await catalog_cache_get_checked(db, cache_key)
    if cached is not None:
        return cached
    catalog, source = await get_catalog_from_source(db, curriculum_year=curriculum_year)

    if norm_prodi and norm_prodi.lower() not in ("all", "semua"):
        courses = get_courses_for_program(norm_prodi, catalog)
    else:
        courses = get_all_courses(catalog)
    selected_year = _effective_curriculum_year(courses, curriculum_year)
    q_lower = q.lower().strip()
    hits: list[CourseSearchItem] = []
    for c in courses:
        score = 0.0
        if q_lower == (c.code or "").lower():
            score = 1.0
        elif q_lower in c.name.lower():
            score = 0.8
        elif q_lower in c.desc.lower():
            score = 0.5
        if score > 0.0:
            hits.append(CourseSearchItem(**c.model_dump(), score=score))

    hits.sort(key=lambda x: x.score, reverse=True)
    selected = hits[:top_k]
    result = CourseSearchResponse(
        source=source,
        query=q,
        program_studi=scoped if scoped is not None else norm_prodi,
        curriculum_year=selected_year,
        total_hits=len(selected),
        results=selected,
    )
    if source == "database":
        catalog_cache_set(cache_key, result)
    return result


logger = logging.getLogger("ftmm_compass.gateway")




@router.get("/courses")
async def v1_list_courses(
    program_studi: str | None = Query(None, description="Nama program studi FTMM."),
    prodi: str | None = Query(None, description="Alias nama prodi."),
    semester: int | None = Query(None, description="Filter semester (1-8)."),
    q: str | None = Query(None, description="Pencarian semantik silabus atau nama mata kuliah."),
    page: int | None = Query(None, ge=1, description="Nomor halaman (1-based)."),
    per_page: int | None = Query(None, ge=1, le=100, description="Jumlah item per halaman."),
    curriculum_year: int | None = Query(None, ge=2000, le=2100, description="Tahun kurikulum; default terbaru."),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await handle_list_courses(
        db=db,
        prodi=prodi,
        program_studi=program_studi,
        semester=semester,
        q=q,
        page=page,
        per_page=per_page,
        curriculum_year=curriculum_year,
        current_user=current_user,
    )


@router.get("/courses/search", response_model=CourseSearchResponse)
async def v1_search_courses(
    q: str = Query(..., min_length=1, description="Kata kunci, kode, atau nama mata kuliah."),
    prodi: str | None = Query(None, description="Filter nama prodi."),
    program_studi: str | None = Query(None, description="Alias prodi."),
    top_k: int = Query(5, ge=1, le=20, description="Batas hasil pencarian."),
    curriculum_year: int | None = Query(None, ge=2000, le=2100, description="Tahun kurikulum; default terbaru."),
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return await handle_search_courses(
        db=db,
        q=q,
        prodi=prodi,
        program_studi=program_studi,
        top_k=top_k,
        curriculum_year=curriculum_year,
        current_user=current_user,
    )


@router.get("/courses/{code}", response_model=CourseModel)
async def v1_get_course(
    code: str,
    curriculum_year: int | None = Query(None, ge=2000, le=2100, description="Tahun kurikulum; default terbaru."),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    scoped = resolve_catalog_prodi(current_user)
    if isinstance(scoped, JSONResponse):
        return scoped
    catalog, _ = await get_catalog_from_source(db, curriculum_year=curriculum_year)
    course = get_course(code, catalog)
    if course is None:
        return _catalog_error(
            status.HTTP_404_NOT_FOUND,
            "course_not_found",
            f"Mata kuliah dengan kode '{code}' tidak ditemukan.",
        )
    if scoped is not None and normalize_prodi(course.program) != normalize_prodi(scoped):
        return _catalog_error(
            status.HTTP_404_NOT_FOUND,
            "course_not_found",
            f"Mata kuliah dengan kode '{code}' tidak ditemukan.",
        )
    return course


@router.post("/admin/courses", response_model=CourseModel, status_code=status.HTTP_201_CREATED)
async def v1_admin_create_course(
    payload: AdminCourseCreateRequest,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: Hanya role admin yang dapat menambahkan mata kuliah.",
        )

    stmt = select(Course).where(Course.course_code == payload.course_code)
    existing = (await db.execute(stmt)).scalars().first()
    if existing:
        return _catalog_error(
            status.HTTP_409_CONFLICT,
            "duplicate_course_code",
            f"Mata kuliah dengan kode '{payload.course_code}' sudah terdaftar.",
        )

    new_course = Course(
        course_code=payload.course_code,
        course_name=payload.course_name,
        is_active=True,
    )
    db.add(new_course)
    await db.flush()

    norm_prodi = normalize_prodi(payload.program_name)
    if not norm_prodi:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Program studi tidak dikenali.",
        )
    curriculum_id = await authoritative_curriculum_id(db, norm_prodi)
    if curriculum_id:
        curr_course = CurriculumCourse(
            curriculum_id=curriculum_id,
            course_id=new_course.course_id,
            credits_total=payload.credits,
            recommended_semester=payload.recommended_semester,
            term=payload.term,
            course_type=payload.course_type.lower(),
            course_scope="program_studi",
            description=payload.description or "",
            is_active=True,
        )
        db.add(curr_course)
        await db.flush()
        await replace_prerequisites(
            db, curr_course.curriculum_course_id, payload.prerequisites
        )

    await db.commit()

    await refresh_from_db(db)
    invalidate_catalog_cache()
    created = get_course(payload.course_code)
    if created is None:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Mata kuliah tersimpan tetapi gagal dibaca dari katalog.",
        )
    response.headers["Location"] = f"/api/v1/courses/{created.code}"
    return created


@router.put("/admin/courses/{course_id}", response_model=CourseModel)
async def v1_admin_update_course(
    course_id: str,
    payload: AdminCourseUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: Hanya role admin yang dapat mengubah mata kuliah.",
        )

    stmt = select(Course).where(or_(Course.course_code == course_id, cast(Course.course_id, String) == course_id))
    course_db = (await db.execute(stmt)).scalars().first()
    if course_db:
        if payload.course_code and payload.course_code != course_db.course_code:
            stmt_dup = select(Course).where(Course.course_code == payload.course_code)
            if (await db.execute(stmt_dup)).scalars().first():
                return _catalog_error(
                    status.HTTP_409_CONFLICT,
                    "duplicate_course_code",
                    f"Kode mata kuliah '{payload.course_code}' sudah terdaftar.",
                )
            course_db.course_code = payload.course_code
        if payload.course_name:
            course_db.course_name = payload.course_name
        if payload.is_active is not None:
            course_db.is_active = payload.is_active

        stmt_cc = select(CurriculumCourse).where(CurriculumCourse.course_id == course_db.course_id)
        cc = (await db.execute(stmt_cc)).scalars().first()
        if cc:
            if payload.program_name:
                curriculum_id = await authoritative_curriculum_id(
                    db, payload.program_name
                )
                if curriculum_id:
                    cc.curriculum_id = curriculum_id
            if payload.credits is not None:
                cc.credits_total = payload.credits
            if payload.recommended_semester is not None:
                cc.recommended_semester = payload.recommended_semester
            if payload.term is not None:
                cc.term = payload.term
            if payload.course_type is not None:
                cc.course_type = payload.course_type.lower()
            if payload.description is not None:
                cc.description = payload.description
            if payload.is_active is not None:
                cc.is_active = payload.is_active
            if payload.prerequisites is not None:
                await replace_prerequisites(
                    db, cc.curriculum_course_id, payload.prerequisites
                )
        await db.commit()

    await refresh_from_db(db)
    invalidate_catalog_cache()
    target_code = payload.course_code or (course_db.course_code if course_db else course_id)
    updated = get_course(target_code)
    if updated is None:
        return _catalog_error(
            status.HTTP_404_NOT_FOUND,
            "course_not_found",
            f"Mata kuliah dengan ID/kode '{course_id}' tidak ditemukan.",
        )
    return updated


@router.delete("/admin/courses/{course_id}")
async def v1_admin_delete_course(
    course_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Akses ditolak: Hanya role admin yang dapat menonaktifkan mata kuliah.",
        )

    stmt = select(Course).where(or_(Course.course_code == course_id, cast(Course.course_id, String) == course_id))
    course_db = (await db.execute(stmt)).scalars().first()
    if course_db:
        course_db.is_active = False
        await db.commit()

    await refresh_from_db(db)
    invalidate_catalog_cache()
    return {"status": "success", "message": f"Mata kuliah {course_id} berhasil dinonaktifkan."}



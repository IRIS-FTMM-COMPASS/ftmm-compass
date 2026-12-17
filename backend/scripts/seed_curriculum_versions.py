"""Seed kurikulum tambahan (2024 PDB, 2025, 2026) dari catalog_versions.json."""

from __future__ import annotations

import json
import os
from collections import defaultdict

from sqlalchemy import text

SEED_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "database", "seed")
VERSIONS_PATH = os.environ.get(
    "CATALOG_VERSIONS_PATH",
    os.path.join(SEED_DIR, "catalog_versions.json"),
)
SOURCE_TITLE = "Kurikulum 2025 (+rev) FTMM"
SOURCE_FILE = "Kurikulum 2025 (+rev).xlsx"


def load_versions(path: str = VERSIONS_PATH) -> dict:
    if not os.path.exists(path):
        raise RuntimeError(
            "File seed rahasia database/seed/catalog_versions.json tidak ditemukan. "
            "Minta arsip confidential dari pemilik repo; seeding dibatalkan."
        )
    with open(path, encoding="utf-8") as handle:
        data = json.load(handle)
    if not isinstance(data, dict) or not data.get("curricula"):
        raise RuntimeError("File seed rahasia catalog_versions.json tidak valid atau kosong; seeding dibatalkan.")
    return data


def _choose_name(variants: dict) -> str:
    return max(
        variants.items(),
        key=lambda item: (max(item[1]["years"]), item[1]["count"], item[0]),
    )[0]


async def _upsert_source(session) -> object:
    existing = (
        await session.execute(
            text(
                "SELECT source_document_id FROM source_documents "
                "WHERE file_name = :f OR document_title = :t LIMIT 1"
            ),
            {"f": SOURCE_FILE, "t": SOURCE_TITLE},
        )
    ).scalar_one_or_none()
    if existing:
        await session.execute(
            text(
                "UPDATE source_documents SET document_title = :t, document_type = 'kurikulum', "
                "academic_year_label = '2025/2026', verification_notes = :n "
                "WHERE source_document_id = :id"
            ),
            {"t": SOURCE_TITLE, "n": "Struktur kurikulum hasil olah workbook; file mentah tidak di-commit.", "id": existing},
        )
        return existing
    return (
        await session.execute(
            text(
                "INSERT INTO source_documents (document_title, document_type, academic_year_label, file_name, verification_notes) "
                "VALUES (:t, 'kurikulum', '2025/2026', :f, :n) RETURNING source_document_id"
            ),
            {"t": SOURCE_TITLE, "f": SOURCE_FILE, "n": "Struktur kurikulum hasil olah workbook; file mentah tidak di-commit."},
        )
    ).scalar_one()


async def seed_curriculum_versions(session, stats) -> None:
    data = load_versions()

    source_id = await _upsert_source(session)
    program_ids = {
        row.program_code: row.study_program_id
        for row in (
            await session.execute(
                text("SELECT program_code, study_program_id FROM study_programs")
            )
        ).all()
    }
    curriculum_ids = {
        (row.program_code, row.curriculum_year): row.curriculum_id
        for row in (
            await session.execute(
                text(
                    "SELECT c.curriculum_id, c.curriculum_year, sp.program_code "
                    "FROM curricula c JOIN study_programs sp "
                    "ON sp.study_program_id = c.study_program_id"
                )
            )
        ).all()
    }
    existing_courses = {
        row.course_code: (row.course_id, row.course_name)
        for row in (
            await session.execute(
                text("SELECT course_id, course_code, course_name FROM courses")
            )
        ).all()
    }

    for curriculum in data["curricula"]:
        program = curriculum["program"]
        year = int(curriculum["curriculum_year"])
        program_id = program_ids.get(program)
        if not program_id:
            continue
        curriculum_id = await session.scalar(
            text(
                "INSERT INTO curricula (study_program_id, source_document_id, curriculum_name, curriculum_year, "
                "minimum_graduation_credits, standard_duration_semesters, is_active) "
                "VALUES (:sp, :sd, :name, :year, :min, :dur, true) "
                "ON CONFLICT (study_program_id, curriculum_year) DO UPDATE SET "
                "source_document_id = EXCLUDED.source_document_id, curriculum_name = EXCLUDED.curriculum_name, "
                "minimum_graduation_credits = EXCLUDED.minimum_graduation_credits, "
                "standard_duration_semesters = EXCLUDED.standard_duration_semesters, is_active = true "
                "RETURNING curriculum_id"
            ),
            {
                "sp": program_id,
                "sd": source_id,
                "name": curriculum["curriculum_name"],
                "year": year,
                "min": int(curriculum["minimum_graduation_credits"]),
                "dur": int(curriculum.get("standard_duration_semesters", 8)),
            },
        )
        curriculum_ids[(program, year)] = curriculum_id

    variants = defaultdict(lambda: defaultdict(lambda: {"years": set(), "count": 0}))
    for curriculum in data["curricula"]:
        year = int(curriculum["curriculum_year"])
        for course in curriculum["courses"]:
            code = course["code"]
            entry = variants[code][course["name"]]
            entry["years"].add(year)
            entry["count"] += 1
            for alias in course.get("aliases") or []:
                entry = variants[code][alias]
                entry["years"].add(year)
                entry["count"] += 1

    course_ids = {}
    for code, name_variants in variants.items():
        if code in existing_courses:
            course_id, _ = existing_courses[code]
            await session.execute(
                text("UPDATE courses SET is_active = true WHERE course_id = :id"),
                {"id": course_id},
            )
        else:
            chosen_name = _choose_name(name_variants)
            course_id = await session.scalar(
                text(
                    "INSERT INTO courses (course_code, course_name, is_active) "
                    "VALUES (:code, :name, true) "
                    "ON CONFLICT (course_code) DO UPDATE SET is_active = true "
                    "RETURNING course_id"
                ),
                {"code": code, "name": chosen_name},
            )
            existing_courses[code] = (course_id, chosen_name)
        course_ids[code] = course_id

        aliases = set(name_variants)
        if code in existing_courses:
            aliases.add(existing_courses[code][1])
            aliases.discard(existing_courses[code][1])
        for alias in sorted(aliases):
            if alias and alias != existing_courses[code][1]:
                await session.execute(
                    text(
                        "INSERT INTO course_aliases (course_id, alias_text, alias_type, source_document_id) "
                        "VALUES (:c, :a, 'name', :sd) ON CONFLICT DO NOTHING"
                    ),
                    {"c": course_ids[code], "a": alias, "sd": source_id},
                )

    seeded = 0
    deactivated = 0
    for curriculum in data["curricula"]:
        program = curriculum["program"]
        year = int(curriculum["curriculum_year"])
        curriculum_id = curriculum_ids[(program, year)]
        keep_ids = []
        for course in curriculum["courses"]:
            semester = course.get("semester")
            term = None if semester is None else ("ganjil" if int(semester) % 2 else "genap")
            verification = "unverified" if course.get("code_provisional") else "verified"
            cc_id = await session.scalar(
                text(
                    "INSERT INTO curriculum_courses (curriculum_id, course_id, credits_total, recommended_semester, "
                    "term, course_type, course_scope, verification_status, is_active) "
                    "VALUES (:cur, :course, :credits, :sem, :term, :type, 'program_studi', :verification, true) "
                    "ON CONFLICT (curriculum_id, course_id) DO UPDATE SET "
                    "credits_total = EXCLUDED.credits_total, recommended_semester = EXCLUDED.recommended_semester, "
                    "term = EXCLUDED.term, course_type = EXCLUDED.course_type, "
                    "verification_status = EXCLUDED.verification_status, is_active = true "
                    "RETURNING curriculum_course_id"
                ),
                {
                    "cur": curriculum_id,
                    "course": course_ids[course["code"]],
                    "credits": int(course["credits"]),
                    "sem": semester,
                    "term": term,
                    "type": course["block"],
                    "verification": verification,
                },
            )
            keep_ids.append(cc_id)
            seeded += 1
        stale = await session.execute(
            text(
                "UPDATE curriculum_courses SET is_active = false "
                "WHERE curriculum_id = :cur AND is_active AND NOT (curriculum_course_id = ANY(:keep))"
            ),
            {"cur": curriculum_id, "keep": keep_ids},
        )
        deactivated += stale.rowcount

    rules = data.get("cohort_rules") or []
    if rules:
        await session.execute(
            text("DELETE FROM curriculum_cohort_rules WHERE source_document_id = :sd"),
            {"sd": source_id},
        )
    inserted_rules = 0
    for rule in rules:
        program = rule["program"]
        year = int(rule["curriculum_year"])
        curriculum_id = curriculum_ids.get((program, year))
        program_id = program_ids.get(program)
        if not curriculum_id or not program_id:
            continue
        await session.execute(
            text(
                "INSERT INTO curriculum_cohort_rules (study_program_id, curriculum_id, source_document_id, "
                "admission_year_from, admission_year_to, priority, is_active) "
                "VALUES (:program, :curriculum, :sd, :from, :to, 100, true)"
            ),
            {
                "program": program_id,
                "curriculum": curriculum_id,
                "sd": source_id,
                "from": int(rule["admission_year_from"]),
                "to": rule.get("admission_year_to"),
            },
        )
        inserted_rules += 1

    stats["version_curricula"] = len(data["curricula"])
    stats["version_curriculum_courses"] = seeded
    stats["version_curriculum_courses_deactivated"] = deactivated
    stats["version_cohort_rules"] = inserted_rules

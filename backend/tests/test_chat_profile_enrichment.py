from datetime import date
from types import SimpleNamespace

from features.chat.router import _build_enriched_profile, _max_sks_from_ips
from schemas import StudentProfile


def _record(grade: str, credits: int, period: str, when: date):
    return SimpleNamespace(
        record_status="passed",
        final_grade=grade,
        academic_period_id=period,
        completed_at=when,
        curriculum_course=SimpleNamespace(
            credits_total=credits,
            course=SimpleNamespace(course_name=f"MK-{period}"),
            course_id=f"id-{period}",
        ),
    )


def test_build_enriched_profile_computes_ips_ipk_and_sks():
    student = SimpleNamespace(
        study_program=SimpleNamespace(program_name="Teknologi Sains Data"),
        current_semester=4,
    )
    records = [
        _record("A", 3, "p1", date(2025, 1, 10)),
        _record("B", 4, "p2", date(2025, 6, 10)),
    ]

    profile = _build_enriched_profile(None, student, records)

    assert profile.program_studi == "Teknologi Sains Data"
    assert profile.semester_saat_ini == 4
    assert profile.sks_lulus == 7
    assert profile.ipk == 3.43
    assert profile.ips_terakhir == 3.0
    assert profile.maks_sks_per_semester == 24
    assert profile.riwayat_matkul_lulus == ["MK-p1", "MK-p2"]


def test_build_enriched_profile_without_records_keeps_request_values():
    profile = StudentProfile(program_studi="Teknik Industri", semester_saat_ini=2)

    result = _build_enriched_profile(profile, None, [])

    assert result.program_studi == "Teknik Industri"
    assert result.semester_saat_ini == 2
    assert result.sks_lulus is None


def test_max_sks_boundaries():
    assert _max_sks_from_ips(3.01) == 24
    assert _max_sks_from_ips(3.0) == 24
    assert _max_sks_from_ips(2.99) == 21
    assert _max_sks_from_ips(2.5) == 21
    assert _max_sks_from_ips(2.49) == 18
    assert _max_sks_from_ips(2.0) == 18
    assert _max_sks_from_ips(1.99) == 15

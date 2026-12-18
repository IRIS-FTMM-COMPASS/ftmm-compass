"""Regresi seeder: dashboard demo kosong sampai jadwal diaktifkan dari Schedule Builder."""

from sqlalchemy import text

from rate_limit import limiter

DEMO_CODES = ("TSD", "TRKB", "RN", "TI", "TE")
DEMO_EMAILS = {
    code: f"mahasiswa.{code.lower()}@ftmm.unair.ac.id" for code in DEMO_CODES
}
STUDENT_PASSWORD = "Mahasiswa2026!"
DASHBOARD_PATH = "/api/v1/dashboard/me"
TIMETABLE_PATH = "/api/v1/me/timetable"
CATALOG_PATH = "/api/v1/degree-plans/catalog?assigned=true"


def _rows(client, db_session, sql: str, params: dict | None = None) -> list[dict]:
    async def run():
        result = await db_session.execute(text(sql), params or {})
        return [dict(row) for row in result.mappings().all()]

    return client.portal.call(run)


def _email_params() -> dict[str, str]:
    return {code.lower(): email for code, email in DEMO_EMAILS.items()}


def _login_headers(client, email: str) -> dict[str, str]:
    limiter.reset()
    response = client.post(
        "/api/v1/auth/login",
        json={"identifier": email, "password": STUDENT_PASSWORD},
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_demo_students_start_without_active_timetables(client, db_session):
    rows = _rows(
        client,
        db_session,
        """
        SELECT u.email,
               COUNT(DISTINCT t.timetable_id) FILTER (WHERE t.is_active) AS active_timetables,
               COUNT(DISTINCT ti.timetable_item_id) AS class_items,
               COUNT(DISTINCT tpi.timetable_pdb_item_id) AS pdb_items
        FROM users u
        LEFT JOIN timetables t ON t.user_id = u.user_id
        LEFT JOIN timetable_items ti ON ti.timetable_id = t.timetable_id
        LEFT JOIN timetable_pdb_items tpi ON tpi.timetable_id = t.timetable_id
        WHERE u.email IN (:tsd, :trkb, :rn, :ti, :te)
        GROUP BY u.email
        """,
        _email_params(),
    )
    by_email = {row["email"]: row for row in rows}
    assert set(by_email) == set(DEMO_EMAILS.values())

    for email, row in by_email.items():
        assert row["active_timetables"] == 0, email
        assert row["class_items"] == 0, email
        assert row["pdb_items"] == 0, email

        headers = _login_headers(client, email)
        dashboard = client.get(DASHBOARD_PATH, headers=headers)
        assert dashboard.status_code == 200, dashboard.text
        assert dashboard.json()["schedule"] == [], email
        timetable = client.get(TIMETABLE_PATH, headers=headers)
        assert timetable.status_code == 200, timetable.text
        assert timetable.json()["selections"] == [], email


def test_demo_students_catalog_matches_assigned_curriculum(client, db_session):
    expected_rows = _rows(
        client,
        db_session,
        """
        SELECT u.email, c.course_code, cc.course_scope
        FROM users u
        JOIN student_curriculum_assignments sca
          ON sca.user_id = u.user_id AND sca.is_current
        JOIN curriculum_courses cc ON cc.curriculum_id = sca.curriculum_id
        JOIN courses c ON c.course_id = cc.course_id
        WHERE u.email IN (:tsd, :trkb, :rn, :ti, :te)
          AND cc.is_active AND c.is_active
        """,
        _email_params(),
    )
    expected: dict[str, dict[str, str]] = {
        email: {} for email in DEMO_EMAILS.values()
    }
    for row in expected_rows:
        expected[row["email"]][row["course_code"]] = row["course_scope"]

    for code, email in DEMO_EMAILS.items():
        headers = _login_headers(client, email)
        response = client.get(CATALOG_PATH, headers=headers)
        assert response.status_code == 200, response.text
        courses = response.json()["data"]
        actual_codes = {item["code"] for item in courses}
        assert actual_codes == set(expected[email]), (code, actual_codes)

    tsd_headers = _login_headers(client, DEMO_EMAILS["TSD"])
    tsd_courses = client.get(CATALOG_PATH, headers=tsd_headers).json()["data"]
    by_code = {item["code"]: item for item in tsd_courses}
    assert by_code["PDB101"]["course_scope"] == "universitas"
    assert by_code["KIK101"]["course_scope"] == "program_studi"

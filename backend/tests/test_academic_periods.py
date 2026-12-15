from datetime import date
from uuid import UUID

from sqlalchemy import func, select

from models import AcademicPeriod


def test_current_period_requires_authentication(client):
    assert client.get("/api/v1/academic-periods/current").status_code == 401


def test_current_period_contract(client, student_headers):
    response = client.get(
        "/api/v1/academic-periods/current", headers=student_headers
    )
    assert response.status_code == 200
    body = response.json()

    assert body["term"] in {"ganjil", "genap", "pendek"}
    assert body["label"].startswith("Semester ")
    assert body["term_label"]
    assert body["week_label"]
    assert body["semester_weeks"] == 16

    start = date.fromisoformat(body["start_date"])
    end = date.fromisoformat(body["end_date"])
    monday = date.fromisoformat(body["first_week_monday"])
    assert start <= monday <= end
    assert monday.weekday() == 0


def test_legacy_current_period_alias(client, student_headers):
    response = client.get("/api/academic-periods/current", headers=student_headers)
    assert response.status_code == 200
    assert response.json()["semester_weeks"] == 16

def test_admin_can_list_and_activate_period(client, db_session, admin_headers, student_headers):
    async def setup():
        max_year = (
            await db_session.execute(
                select(func.max(AcademicPeriod.academic_year_start))
            )
        ).scalar()
        base = int(max_year or 2024) + 40
        rows = []
        for index in range(2):
            period = AcademicPeriod(
                academic_year_start=base + index,
                semester_number=1,
                term="ganjil",
                is_active=index == 0,
            )
            db_session.add(period)
            rows.append(period)
        await db_session.commit()
        return [str(row.academic_period_id) for row in rows]

    first_id, second_id = client.portal.call(setup)

    denied = client.get("/api/v1/admin/academic-periods", headers=student_headers)
    assert denied.status_code == 403

    listed = client.get("/api/v1/admin/academic-periods", headers=admin_headers)
    assert listed.status_code == 200, listed.text
    ids = {item["academic_period_id"] for item in listed.json()["data"]}
    assert {first_id, second_id} <= ids

    activated = client.patch(
        f"/api/v1/admin/academic-periods/{second_id}/activate",
        headers=admin_headers,
    )
    assert activated.status_code == 200, activated.text
    assert activated.json()["data"]["is_active"] is True

    async def states():
        rows = (
            await db_session.execute(
                select(AcademicPeriod).where(
                    AcademicPeriod.academic_period_id.in_(
                        [UUID(first_id), UUID(second_id)]
                    )
                )
            )
        ).scalars().all()
        return {str(row.academic_period_id): row.is_active for row in rows}

    result = client.portal.call(states)
    assert result == {first_id: False, second_id: True}

    missing = client.patch(
        f"/api/v1/admin/academic-periods/{UUID(int=0)}/activate",
        headers=admin_headers,
    )
    assert missing.status_code == 404

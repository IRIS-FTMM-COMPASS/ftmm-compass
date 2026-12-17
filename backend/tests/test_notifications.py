"""Kontrak kepemilikan notifikasi dan cakupan tandai-semua."""

import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select

from models import AcademicPeriod, SchedulePeriodSettings, UserNotification


def _create_notification(client, db_session, **fields) -> str:
    async def insert():
        notification = UserNotification(**fields)
        db_session.add(notification)
        await db_session.commit()
        return str(notification.notification_id)

    return client.portal.call(insert)


def _user_id(client, headers) -> uuid.UUID:
    return uuid.UUID(client.get("/api/v1/auth/me", headers=headers).json()["user_id"])


def _is_read(client, db_session, notification_id: str) -> bool:
    async def read():
        return (
            await db_session.get(UserNotification, uuid.UUID(notification_id))
        ).is_read

    return client.portal.call(read)


def test_mark_other_users_notification_returns_404(client, student_headers, admin_headers, db_session):
    foreign_id = _create_notification(
        client,
        db_session,
        user_id=_user_id(client, admin_headers),
        title="Notifikasi admin",
        message="Hanya untuk admin",
        type="info",
    )
    response = client.patch(
        f"/api/v1/notifications/{foreign_id}/read", headers=student_headers
    )
    assert response.status_code == 404
    assert _is_read(client, db_session, foreign_id) is False


def test_mark_all_read_matches_visible_list(client, student_headers, admin_headers, db_session):
    student_id = _user_id(client, student_headers)
    global_id = _create_notification(
        client, db_session, title="Pengumuman", message="Global", type="info"
    )
    personal_id = _create_notification(
        client,
        db_session,
        user_id=student_id,
        title="Pribadi",
        message="Untuk mahasiswa",
        type="info",
    )
    hidden_id = _create_notification(
        client,
        db_session,
        target_role="admin",
        title="Admin only",
        message="Tidak tampil",
        type="info",
    )

    response = client.post("/api/v1/notifications/mark-all-read", headers=student_headers)
    assert response.status_code == 200

    visible = client.get("/api/v1/notifications/me", headers=student_headers).json()
    visible_ids = {item["id"] for item in visible["items"]}
    assert global_id in visible_ids
    assert personal_id in visible_ids
    assert hidden_id not in visible_ids
    assert all(item["is_read"] for item in visible["items"])
    assert _is_read(client, db_session, hidden_id) is False


def test_notifications_list_for_student(client, student_headers):
    response = client.get("/api/v1/notifications/me", headers=student_headers)
    assert response.status_code == 200
    body = response.json()
    assert isinstance(body["items"], list)


def test_mark_all_notifications_read(client, student_headers):
    client.post("/api/v1/notifications/mark-all-read", headers=student_headers)
    body = client.get("/api/v1/notifications/me", headers=student_headers).json()
    assert all(item["is_read"] for item in body["items"])

def test_deadline_reminder_materializes_once_for_lecturer(
    client, db_session, lecturer_headers
):
    async def setup():
        max_year = (
            await db_session.execute(
                select(func.max(AcademicPeriod.academic_year_start))
            )
        ).scalar()
        period = AcademicPeriod(
            academic_year_start=int(max_year or 2024) + 30,
            semester_number=1,
            term="ganjil",
            is_active=True,
        )
        db_session.add(period)
        await db_session.flush()
        db_session.add(
            SchedulePeriodSettings(
                academic_period_id=period.academic_period_id,
                study_program_id=None,
                preference_deadline=datetime.now(timezone.utc) + timedelta(days=2),
            )
        )
        await db_session.commit()

    client.portal.call(setup)
    first = client.get("/api/v1/notifications/me", headers=lecturer_headers).json()
    second = client.get("/api/v1/notifications/me", headers=lecturer_headers).json()
    reminders_first = [
        item for item in first["items"] if item["title"].startswith("Deadline pengisian")
    ]
    reminders_second = [
        item for item in second["items"] if item["title"].startswith("Deadline pengisian")
    ]
    assert len(reminders_first) == 1
    assert "H-3" in reminders_first[0]["title"]
    assert len(reminders_second) == 1


def test_polling_opened_notifies_students(client, admin_headers, student_headers):
    now = datetime.now(timezone.utc)
    response = client.post(
        "/api/v1/admin/polling/periods",
        headers=admin_headers,
        json={
            "title": "Polling Uji Notifikasi",
            "academic_year": "2099/2100",
            "target_term": "ganjil",
            "target_semester": 3,
            "start_date": now.isoformat(),
            "end_date": (now + timedelta(days=14)).isoformat(),
            "status": "open",
        },
    )
    assert response.status_code == 201, response.text
    body = client.get("/api/v1/notifications/me", headers=student_headers).json()
    assert any(
        item["title"]
        == "Survei mata kuliah pilihan dibuka: Polling Uji Notifikasi"
        for item in body["items"]
    )

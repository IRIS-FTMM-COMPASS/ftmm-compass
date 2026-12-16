from unittest.mock import AsyncMock, patch

import httpx


def test_chat_forwards_personal_context_and_widget_payload(
    client, student_headers, monkeypatch
):
    import settings

    monkeypatch.setattr(settings, "CHATBOT_SERVICE_URL", "http://chatbot.test")
    mocked = httpx.Response(
        status_code=200,
        json={
            "reply": "Anda sudah menempuh 90 SKS.",
            "updated_profile": {"program_studi": "Teknologi Sains Data"},
            "action_type": "PERSONAL_SKS",
            "widget_payload": {
                "type": "sks_summary",
                "data": {
                    "sks_completed": 90,
                    "sks_target": 144,
                    "completion_percentage": 62.5,
                    "sks_planned": 0,
                    "courses_planned": 0,
                    "current_semester": 5,
                    "gpa": 3.6,
                    "predicate": "Dengan Pujian (Cumlaude)",
                },
            },
            "routing_mode": "DIRECT",
            "latency_ms": 12.5,
        },
        request=httpx.Request("POST", "http://chatbot.test/api/chat"),
    )
    with (
        patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post,
        patch(
            "features.chat.router.log_chat_metadata", new_callable=AsyncMock
        ),
    ):
        mock_post.return_value = mocked
        response = client.post(
            "/api/v1/chat",
            headers=student_headers,
            json={
                "message": "Berapa SKS yang sudah saya tempuh?",
                "history": [],
                "student_profile": {},
            },
        )

    assert response.status_code == 200
    forwarded = mock_post.call_args.kwargs["json"]
    context = forwarded["personal_context"]
    assert context is not None
    assert context["stats"]["sks_target"] == 144
    assert "schedule" in context
    assert all(int(item["credits"]) >= 0 for item in context["schedule"])
    if context["schedule"]:
        assert any(int(item["credits"]) > 0 for item in context["schedule"])
    assert "active_plan" in context
    assert "polling_period" in context
    assert "polling_votes" in context

    body = response.json()
    assert body["action_type"] == "PERSONAL_SKS"
    assert body["widget_payload"]["type"] == "sks_summary"
    assert body["widget_payload"]["data"]["sks_completed"] == 90
    assert context["stats"]["sks_completed"] >= 0


def test_chat_stream_forwards_personal_context(
    client, student_headers, monkeypatch
):
    import settings
    from stream_control import stream_tracker

    monkeypatch.setattr(settings, "CHATBOT_SERVICE_URL", "http://chatbot.test")

    class FakeResponse:
        status_code = 200

        async def aiter_lines(self):
            yield (
                'data: {"token": "Halo", "done": false}\n\n'
                'data: {"done": true, "reply": "Halo", "routing_mode": "DIRECT"}'
            )

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

    original_limit = stream_tracker.max_connections
    stream_tracker.max_connections = max(original_limit, 1)
    try:
        with (
            patch("httpx.AsyncClient.stream", return_value=FakeResponse()) as mock_stream,
            patch(
                "features.chat.router.log_chat_metadata", new_callable=AsyncMock
            ),
        ):
            response = client.post(
                "/api/v1/chat/stream",
                headers=student_headers,
                json={
                    "message": "Jadwal kuliah saya minggu ini",
                    "history": [],
                    "student_profile": {},
                },
            )
    finally:
        stream_tracker.max_connections = original_limit

    assert response.status_code == 200
    forwarded = mock_stream.call_args.kwargs["json"]
    assert forwarded["personal_context"] is not None
    assert forwarded["personal_context"]["stats"]["sks_target"] == 144

"""Personal academic snapshot built from authenticated gateway database data."""

from typing import Any

from sqlalchemy import select

from database import AsyncSessionLocal
from features.dashboard.router import get_dashboard_me
from features.polling.router import _active_period_query
from models import ElectiveCourseVote, User
from plan_storage import list_plans, to_response as plan_to_response


async def build_personal_context(user: User) -> dict[str, Any] | None:
    if user.role != "student":
        return None
    async with AsyncSessionLocal() as db:
        dashboard = await get_dashboard_me(current_user=user, db=db)
        stats = (
            dashboard.stats.model_dump()
            if getattr(dashboard.stats, "type", None) == "student"
            else None
        )
        schedule = [
            {
                "course_code": item.course_code,
                "course_name": item.course_name,
                "credits": item.credits,
                "day": item.day,
                "day_of_week": item.day_of_week,
                "start_time": item.start_time,
                "end_time": item.end_time,
                "room": item.room,
                "lecturer": item.lecturer,
                "class_name": item.class_name,
                "schedule_state": item.schedule_state,
            }
            for item in dashboard.schedule
        ]

        plans = await list_plans(db, user)
        active = next((plan for plan in plans if plan.status == "active"), None)
        active_plan: dict[str, Any] | None = None
        if active is not None:
            dto = plan_to_response(active)
            active_plan = {
                "id": dto.id,
                "name": dto.name,
                "status": dto.status,
                "target_graduation_semester": active.target_graduation_semester,
                "items": [
                    {
                        "code": item.code,
                        "name": item.name,
                        "credits": item.credits,
                        "semester": item.semester,
                        "type": item.type,
                        "parity": item.parity,
                        "planning_status": item.planning_status,
                    }
                    for item in dto.items
                ],
            }

        period = (await db.execute(_active_period_query())).scalars().first()
        period_payload: dict[str, Any] | None = None
        votes: list[dict[str, Any]] = []
        if period is not None:
            period_payload = {
                "period_id": str(period.polling_period_id),
                "title": period.title,
                "academic_year": period.academic_year,
                "term": period.target_term,
                "target_semester_type": period.target_term,
                "end_date": period.end_date.isoformat(),
                "max_votes_per_student": period.max_votes_per_student,
            }
            vote_rows = (
                await db.execute(
                    select(ElectiveCourseVote)
                    .where(
                        ElectiveCourseVote.user_id == user.user_id,
                        ElectiveCourseVote.polling_period_id
                        == period.polling_period_id,
                    )
                    .order_by(
                        ElectiveCourseVote.priority.asc(),
                        ElectiveCourseVote.created_at.asc(),
                    )
                )
            ).scalars().all()
            votes = [
                {
                    "course_code": vote.course_code,
                    "course_name": vote.course_name,
                    "priority": vote.priority,
                    "credits": vote.credits,
                }
                for vote in vote_rows
            ]

        return {
            "stats": stats,
            "active_plan": active_plan,
            "polling_period": period_payload,
            "polling_votes": votes,
            "schedule_status": dashboard.schedule_status,
            "schedule": schedule,
        }

"""Role and program-scope resolution shared by scheduling and admin routers."""

from dataclasses import dataclass
from uuid import UUID

from models import User


@dataclass(frozen=True)
class ActorScope:
    is_admin: bool
    program_id: UUID | None = None


def is_admin(user: User) -> bool:
    return user.is_active and user.role == "admin"


def actor_scope(user: User) -> ActorScope | None:
    """Return admin/PJ scope; None for ordinary lecturers and other roles."""
    if not user.is_active:
        return None
    if user.role == "admin":
        return ActorScope(is_admin=True)
    if user.role != "lecturer":
        return None
    profile = user.lecturer_profile
    if (
        profile is not None
        and profile.is_program_coordinator
        and profile.study_program_id is not None
    ):
        return ActorScope(is_admin=False, program_id=profile.study_program_id)
    return None

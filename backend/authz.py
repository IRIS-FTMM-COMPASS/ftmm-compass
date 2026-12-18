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
    """Return the scheduling management scope; only admin may manage schedules.

    PJ Prodi no longer divides schedules; the coordinator flag remains for
    program-scoped course management and polling analytics only.
    """
    if not user.is_active:
        return None
    if user.role == "admin":
        return ActorScope(is_admin=True)
    return None

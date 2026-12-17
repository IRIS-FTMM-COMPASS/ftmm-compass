"""merge curriculum code and planner survey heads

Revision ID: 4016ff505fdb
Revises: c5eb6850f873, d5c8e1f2a3b4
Create Date: 2026-12-17 20:40:17.652145

"""
from typing import Sequence, Union


# revision identifiers, used by Alembic.
revision: str = '4016ff505fdb'
down_revision: Union[str, Sequence[str], None] = ('c5eb6850f873', 'd5c8e1f2a3b4')
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass

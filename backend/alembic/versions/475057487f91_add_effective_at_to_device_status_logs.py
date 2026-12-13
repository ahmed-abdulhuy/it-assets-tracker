"""add effective_at to device_status_logs

Revision ID: 475057487f91
Revises: 9fc44f95fdd9
Create Date: 2026-12-13 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '475057487f91'
down_revision: Union[str, Sequence[str], None] = '9fc44f95fdd9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        'device_status_logs',
        sa.Column('effective_at', sa.DateTime(timezone=True), nullable=True),
    )
    # Existing entries took effect when they were recorded.
    op.execute("UPDATE device_status_logs SET effective_at = changed_at")
    op.alter_column(
        'device_status_logs',
        'effective_at',
        nullable=False,
        server_default=sa.func.now(),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column('device_status_logs', 'effective_at')

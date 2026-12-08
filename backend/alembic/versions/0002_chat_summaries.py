"""Add chat summaries and the AI model of each answer."""

import sqlalchemy as sa

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("conversations", sa.Column("summary", sa.Text()))
    op.add_column("conversations", sa.Column("summarized_at", sa.DateTime(timezone=True)))
    op.add_column("messages", sa.Column("model", sa.String(64)))


def downgrade() -> None:
    op.drop_column("messages", "model")
    op.drop_column("conversations", "summarized_at")
    op.drop_column("conversations", "summary")

"""Staff accounts, escalation cases, callbacks, and versioned chat settings."""

import sqlalchemy as sa

from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "staff_users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("email", sa.String(255), nullable=False, unique=True),
        sa.Column("password_hash", sa.String(128), nullable=False),
        sa.Column("role", sa.String(32), nullable=False),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
    )
    op.create_table(
        "setting_versions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("unresolved_limit", sa.Integer(), nullable=False, server_default="2"),
        sa.Column("wait_seconds", sa.Integer(), nullable=False, server_default="120"),
        sa.Column("idle_minutes", sa.Integer(), nullable=False, server_default="30"),
        sa.Column("negative_streak", sa.Integer(), nullable=False, server_default="3"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "escalation_cases",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("conversation_id", sa.Uuid(), sa.ForeignKey("conversations.id"), nullable=False),
        sa.Column("channel", sa.String(16), nullable=False, server_default="web"),
        sa.Column("trigger", sa.String(32), nullable=False),
        sa.Column("priority", sa.String(16), nullable=False),
        sa.Column("status", sa.String(32), nullable=False, server_default="pending"),
        sa.Column("phase", sa.String(16), nullable=False, server_default="waiting"),
        sa.Column("summary", sa.Text()),
        sa.Column("owner_id", sa.Integer(), sa.ForeignKey("staff_users.id")),
        sa.Column("resolution_category", sa.String(64)),
        sa.Column("resolution_note", sa.Text()),
        sa.Column("wait_deadline", sa.DateTime(timezone=True)),
        sa.Column("wait_notified", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True)),
        sa.Column("resolved_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_escalation_cases_conversation_id", "escalation_cases", ["conversation_id"])
    op.create_table(
        "callback_requests",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("case_id", sa.Integer(), sa.ForeignKey("escalation_cases.id"), nullable=False),
        sa.Column("phone", sa.String(32), nullable=False),
        sa.Column("preferred_time", sa.String(80)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_callback_requests_case_id", "callback_requests", ["case_id"])
    op.create_table(
        "callback_attempts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("callback_id", sa.Integer(), sa.ForeignKey("callback_requests.id"), nullable=False),
        sa.Column("result", sa.String(32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_callback_attempts_callback_id", "callback_attempts", ["callback_id"])


def downgrade() -> None:
    op.drop_table("callback_attempts")
    op.drop_table("callback_requests")
    op.drop_index("ix_escalation_cases_conversation_id", table_name="escalation_cases")
    op.drop_table("escalation_cases")
    op.drop_table("setting_versions")
    op.drop_table("staff_users")

"""Add token versioning and cross-worker rate limit storage.

Revision ID: 005
Revises: 004
"""
from alembic import op
import sqlalchemy as sa


revision = "005"
down_revision = "004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    user_columns = {column["name"] for column in inspector.get_columns("users")}
    if "token_version" not in user_columns:
        op.add_column(
            "users",
            sa.Column("token_version", sa.Integer(), nullable=False, server_default="0"),
        )
    if "api_rate_limits" not in set(inspector.get_table_names()):
        op.create_table(
            "api_rate_limits",
            sa.Column("bucket", sa.String(64), nullable=False),
            sa.Column("key_hash", sa.String(64), nullable=False),
            sa.Column("window_start", sa.BigInteger(), nullable=False),
            sa.Column("hits", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.PrimaryKeyConstraint("bucket", "key_hash", "window_start"),
        )
        op.create_index("idx_rate_limit_expiry", "api_rate_limits", ["expires_at"])


def downgrade() -> None:
    inspector = sa.inspect(op.get_bind())
    if "api_rate_limits" in set(inspector.get_table_names()):
        op.drop_table("api_rate_limits")
    user_columns = {column["name"] for column in inspector.get_columns("users")}
    if "token_version" in user_columns:
        op.drop_column("users", "token_version")

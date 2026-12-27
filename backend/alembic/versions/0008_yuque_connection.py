"""Store one encrypted Yuque connection per administrator."""

from alembic import op
import sqlalchemy as sa

revision = "0008_yuque_connection"
down_revision = "0007_storage_and_link_fields"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "yuque_connections",
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("namespace", sa.String(255), nullable=False),
        sa.Column("token_encrypted", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    op.drop_table("yuque_connections")

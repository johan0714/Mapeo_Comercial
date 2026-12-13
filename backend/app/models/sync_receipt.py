from sqlalchemy import JSON, DateTime, Enum, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.extensions import db
from app.utils.time import utc_now

SYNC_ENTITY_ENUM = ("business", "business_photo", "visit", "track", "track_point")
SYNC_ACTION_ENUM = ("create", "update", "delete", "upload_photo")
SYNC_RECEIPT_STATUS_ENUM = ("applied", "duplicate", "conflict_resolved", "rejected")


class SyncReceipt(db.Model):
    __tablename__ = "sync_receipts"
    __table_args__ = (
        Index("idx_sync_receipts_entity", "entity_type", "entity_id"),
        Index("idx_sync_receipts_processed", "processed_at"),
    )

    operation_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    entity_type: Mapped[str] = mapped_column(
        Enum(*SYNC_ENTITY_ENUM, name="sync_entity_enum"), nullable=False
    )
    entity_id: Mapped[str] = mapped_column(String(36), nullable=False)
    action: Mapped[str] = mapped_column(
        Enum(*SYNC_ACTION_ENUM, name="sync_action_enum"), nullable=False
    )
    status: Mapped[str] = mapped_column(
        Enum(*SYNC_RECEIPT_STATUS_ENUM, name="sync_receipt_status_enum"),
        nullable=False,
        default="applied",
    )
    response_summary: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    processed_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now
    )
    created_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now
    )

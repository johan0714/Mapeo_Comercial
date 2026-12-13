import uuid
from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.extensions import db
from app.utils.time import utc_now


class Visit(db.Model):
    __tablename__ = "visits"
    __table_args__ = (
        CheckConstraint(
            "latitude IS NULL OR (latitude >= -90 AND latitude <= 90)",
            name="chk_visits_latitude",
        ),
        CheckConstraint(
            "longitude IS NULL OR (longitude >= -180 AND longitude <= 180)",
            name="chk_visits_longitude",
        ),
        Index("idx_visits_business_date", "business_id", "visited_at"),
        Index("idx_visits_track", "track_id"),
        Index("idx_visits_deleted", "deleted_at"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    business_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("businesses.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    track_id: Mapped[str | None] = mapped_column(
        String(36),
        ForeignKey("tracks.id", ondelete="SET NULL", onupdate="CASCADE"),
        nullable=True,
    )
    visited_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now
    )
    latitude: Mapped[float | None] = mapped_column(Numeric(9, 6), nullable=True)
    longitude: Mapped[float | None] = mapped_column(Numeric(9, 6), nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now
    )
    updated_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now, onupdate=utc_now
    )
    deleted_at: Mapped[object | None] = mapped_column(
        DateTime(timezone=False), nullable=True
    )

    business: Mapped["Business"] = relationship("Business", back_populates="visits")  # type: ignore[name-defined]
    track: Mapped["Track | None"] = relationship("Track", back_populates="visits")  # type: ignore[name-defined]

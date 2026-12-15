import uuid
from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.extensions import db
from app.utils.time import utc_now

TRACK_MODE_ENUM = ("manual", "automatic")
TRACK_STATUS_ENUM = ("recording", "paused", "completed")


class Track(db.Model):
    __tablename__ = "tracks"
    __table_args__ = (
        CheckConstraint("distance_meters >= 0", name="chk_tracks_distance"),
        Index("idx_tracks_status_started", "status", "started_at"),
        Index("idx_tracks_deleted", "deleted_at"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    mode: Mapped[str] = mapped_column(
        Enum(*TRACK_MODE_ENUM, name="track_mode_enum"),
        nullable=False,
        default="manual",
    )
    status: Mapped[str] = mapped_column(
        Enum(*TRACK_STATUS_ENUM, name="track_status_enum"),
        nullable=False,
        default="recording",
    )
    started_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now
    )
    ended_at: Mapped[object | None] = mapped_column(
        DateTime(timezone=False), nullable=True
    )
    duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    distance_meters: Mapped[float] = mapped_column(
        Numeric(12, 2), nullable=False, default=0.00
    )
    point_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    color: Mapped[str | None] = mapped_column(String(16), nullable=True)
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

    points: Mapped[list["TrackPoint"]] = relationship(
        "TrackPoint",
        back_populates="track",
        cascade="all, delete-orphan",
        lazy="select",
    )
    visits: Mapped[list["Visit"]] = relationship(  # type: ignore[name-defined]
        "Visit",
        back_populates="track",
        lazy="select",
    )


class TrackPoint(db.Model):
    """Puntos GPS inmutables (append-only) asociados a un recorrido."""

    __tablename__ = "track_points"
    __table_args__ = (
        CheckConstraint(
            "latitude >= -90 AND latitude <= 90",
            name="chk_track_points_latitude",
        ),
        CheckConstraint(
            "longitude >= -180 AND longitude <= 180",
            name="chk_track_points_longitude",
        ),
        CheckConstraint(
            "accuracy_meters IS NULL OR accuracy_meters >= 0",
            name="chk_track_points_accuracy",
        ),
        CheckConstraint(
            "speed_mps IS NULL OR speed_mps >= 0",
            name="chk_track_points_speed",
        ),
        CheckConstraint(
            "heading_degrees IS NULL OR (heading_degrees >= 0 AND heading_degrees <= 360)",
            name="chk_track_points_heading",
        ),
        Index("idx_track_points_track_recorded", "track_id", "recorded_at"),
        Index("idx_track_points_coords", "latitude", "longitude"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    track_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("tracks.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    latitude: Mapped[float] = mapped_column(Numeric(9, 6), nullable=False)
    longitude: Mapped[float] = mapped_column(Numeric(9, 6), nullable=False)
    accuracy_meters: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
    speed_mps: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
    altitude_meters: Mapped[float | None] = mapped_column(Numeric(8, 2), nullable=True)
    heading_degrees: Mapped[float | None] = mapped_column(Numeric(6, 2), nullable=True)
    recorded_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now
    )
    created_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now
    )

    track: Mapped["Track"] = relationship("Track", back_populates="points")

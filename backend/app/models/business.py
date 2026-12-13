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

LOCATION_SOURCE_ENUM = ("gps", "manual", "imported")
BUSINESS_STATUS_ENUM = ("pending", "visited", "verified", "to_verify")


class Business(db.Model):
    __tablename__ = "businesses"
    __table_args__ = (
        CheckConstraint(
            "latitude >= -90 AND latitude <= 90",
            name="chk_businesses_latitude",
        ),
        CheckConstraint(
            "longitude >= -180 AND longitude <= 180",
            name="chk_businesses_longitude",
        ),
        CheckConstraint("version >= 1", name="chk_businesses_version"),
        Index("idx_businesses_status_deleted", "status", "deleted_at"),
        Index("idx_businesses_coords", "latitude", "longitude"),
        Index("idx_businesses_updated", "updated_at"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(80), nullable=False)
    address: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    phone: Mapped[str] = mapped_column(String(30), nullable=False, default="")
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    latitude: Mapped[float] = mapped_column(Numeric(9, 6), nullable=False)
    longitude: Mapped[float] = mapped_column(Numeric(9, 6), nullable=False)
    location_source: Mapped[str] = mapped_column(
        Enum(*LOCATION_SOURCE_ENUM, name="location_source_enum"),
        nullable=False,
        default="manual",
    )
    status: Mapped[str] = mapped_column(
        Enum(*BUSINESS_STATUS_ENUM, name="business_status_enum"),
        nullable=False,
        default="pending",
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    created_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now
    )
    updated_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now, onupdate=utc_now
    )
    deleted_at: Mapped[object | None] = mapped_column(
        DateTime(timezone=False), nullable=True
    )

    photos: Mapped[list["BusinessPhoto"]] = relationship(
        "BusinessPhoto",
        back_populates="business",
        cascade="all, delete-orphan",
        lazy="selectin",
    )
    visits: Mapped[list["Visit"]] = relationship(  # type: ignore[name-defined]
        "Visit",
        back_populates="business",
        cascade="all, delete-orphan",
        lazy="select",
    )


class BusinessPhoto(db.Model):
    __tablename__ = "business_photos"
    __table_args__ = (
        CheckConstraint("size_bytes > 0", name="chk_business_photos_size"),
        Index("idx_business_photos_business_deleted", "business_id", "deleted_at"),
    )

    id: Mapped[str] = mapped_column(
        String(36), primary_key=True, default=lambda: str(uuid.uuid4())
    )
    business_id: Mapped[str] = mapped_column(
        String(36),
        ForeignKey("businesses.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    file_path: Mapped[str] = mapped_column(String(512), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    size_bytes: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now
    )
    updated_at: Mapped[object] = mapped_column(
        DateTime(timezone=False), nullable=False, default=utc_now, onupdate=utc_now
    )
    deleted_at: Mapped[object | None] = mapped_column(
        DateTime(timezone=False), nullable=True
    )

    business: Mapped["Business"] = relationship("Business", back_populates="photos")

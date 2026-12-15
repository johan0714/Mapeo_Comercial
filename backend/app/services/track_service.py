import math
import uuid
from datetime import datetime
from flask import abort

from app.extensions import db
from app.models import Track, TrackPoint
from app.utils.time import parse_iso_utc, utc_now


def haversine_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calcula la distancia geodésica aproximada en metros entre dos coordenadas WGS84."""
    earth_radius = 6_371_000.0
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lambda = math.radians(lng2 - lng1)

    a = (
        math.sin(d_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lambda / 2) ** 2
    )
    return 2 * earth_radius * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def list_tracks(
    status: str | None = None,
    from_date: datetime | None = None,
    to_date: datetime | None = None,
) -> list[Track]:
    query = db.session.query(Track).filter(Track.deleted_at.is_(None))
    if status:
        query = query.filter(Track.status == status)
    if from_date is not None:
        query = query.filter(Track.started_at >= parse_iso_utc(from_date))
    if to_date is not None:
        query = query.filter(Track.started_at <= parse_iso_utc(to_date))
    return query.order_by(Track.started_at.desc()).all()


def create_track(data: dict) -> Track:
    track_id = data.get("id") or str(uuid.uuid4())
    existing = db.session.get(Track, track_id)
    if existing is not None:
        abort(409, message="Ya existe un recorrido con ese UUID.")

    now = utc_now()
    track = Track(
        id=track_id,
        mode=data.get("mode", "manual"),
        status=data.get("status", "recording"),
        started_at=parse_iso_utc(data.get("started_at")) or now,
        duration_seconds=0,
        distance_meters=0.0,
        point_count=0,
        color=(data.get("color") or "").strip() or None,
        notes=(data.get("notes") or "").strip() or None,
        created_at=now,
        updated_at=now,
    )
    db.session.add(track)
    db.session.commit()
    return track


def update_track(track_id: str, data: dict) -> Track:
    track = db.session.get(Track, track_id)
    if track is None:
        abort(404, message="Recorrido no encontrado.")

    if "status" in data:
        track.status = data["status"]
    if "ended_at" in data:
        track.ended_at = parse_iso_utc(data["ended_at"])
    if "duration_seconds" in data:
        track.duration_seconds = data["duration_seconds"]
    if "distance_meters" in data:
        track.distance_meters = data["distance_meters"]
    if "color" in data:
        color_val = data["color"]
        track.color = color_val.strip() if isinstance(color_val, str) and color_val.strip() else None
    if "notes" in data:
        value = data["notes"]
        track.notes = value.strip() if isinstance(value, str) and value.strip() else None
    if "deleted_at" in data:
        track.deleted_at = parse_iso_utc(data["deleted_at"])

    if track.status == "completed" and track.ended_at is None:
        track.ended_at = utc_now()

    track.updated_at = utc_now()
    db.session.commit()
    return track


def recalculate_track_metrics(track: Track) -> None:
    points = (
        db.session.query(TrackPoint)
        .filter(TrackPoint.track_id == track.id)
        .order_by(TrackPoint.recorded_at.asc())
        .all()
    )
    total_distance = 0.0
    for idx in range(1, len(points)):
        prev = points[idx - 1]
        curr = points[idx]
        total_distance += haversine_meters(
            float(prev.latitude),
            float(prev.longitude),
            float(curr.latitude),
            float(curr.longitude),
        )

    track.point_count = len(points)
    track.distance_meters = round(total_distance, 2)
    track.updated_at = utc_now()


def ingest_track_points(track_id: str, points_data: list[dict]) -> dict:
    """Inserta puntos GPS inmutables deduplicando por UUID y actualiza métricas del recorrido."""
    track = db.session.get(Track, track_id)
    if track is None or track.deleted_at is not None:
        abort(404, message="Recorrido no encontrado.")

    candidate_ids = [p["id"] for p in points_data if p.get("id")]
    existing_ids: set[str] = set()
    if candidate_ids:
        rows = (
            db.session.query(TrackPoint.id)
            .filter(TrackPoint.id.in_(candidate_ids))
            .all()
        )
        existing_ids = {row[0] for row in rows}

    seen_in_batch: set[str] = set()
    inserted = 0
    duplicates_ignored = 0
    now = utc_now()

    for item in points_data:
        point_id = item.get("id") or str(uuid.uuid4())
        if point_id in existing_ids or point_id in seen_in_batch:
            duplicates_ignored += 1
            continue

        seen_in_batch.add(point_id)
        point = TrackPoint(
            id=point_id,
            track_id=track_id,
            latitude=item["latitude"],
            longitude=item["longitude"],
            accuracy_meters=item.get("accuracy_meters"),
            speed_mps=item.get("speed_mps"),
            altitude_meters=item.get("altitude_meters"),
            heading_degrees=item.get("heading_degrees"),
            recorded_at=parse_iso_utc(item.get("recorded_at")) or now,
            created_at=now,
        )
        db.session.add(point)
        inserted += 1

    db.session.flush()
    recalculate_track_metrics(track)
    db.session.commit()

    return {
        "track_id": track.id,
        "inserted": inserted,
        "duplicates_ignored": duplicates_ignored,
        "point_count": track.point_count,
        "distance_meters": float(track.distance_meters),
    }

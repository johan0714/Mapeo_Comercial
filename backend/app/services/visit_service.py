import uuid
from flask import abort

from app.extensions import db
from app.models import Business, Track, Visit
from app.utils.time import parse_iso_utc, utc_now


def list_visits(
    business_id: str | None = None,
    track_id: str | None = None,
) -> list[Visit]:
    query = db.session.query(Visit).filter(Visit.deleted_at.is_(None))
    if business_id:
        query = query.filter(Visit.business_id == business_id)
    if track_id:
        query = query.filter(Visit.track_id == track_id)
    return query.order_by(Visit.visited_at.desc()).all()


def create_visit(data: dict) -> Visit:
    business = db.session.get(Business, data["business_id"])
    if business is None or business.deleted_at is not None:
        abort(404, message="El establecimiento asociado a la visita no existe.")

    track_id = data.get("track_id")
    if track_id:
        track = db.session.get(Track, track_id)
        if track is None or track.deleted_at is not None:
            abort(404, message="El recorrido asociado a la visita no existe.")

    visit_id = data.get("id") or str(uuid.uuid4())
    existing = db.session.get(Visit, visit_id)
    if existing is not None:
        abort(409, message="Ya existe una visita con ese UUID.")

    now = utc_now()
    visit = Visit(
        id=visit_id,
        business_id=business.id,
        track_id=track_id,
        visited_at=parse_iso_utc(data.get("visited_at")) or now,
        latitude=data.get("latitude"),
        longitude=data.get("longitude"),
        notes=(data.get("notes") or "").strip() or None,
        created_at=now,
        updated_at=now,
    )
    db.session.add(visit)
    db.session.commit()
    return visit

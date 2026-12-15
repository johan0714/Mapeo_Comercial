from typing import Any

from app.extensions import db
from app.models import Business, SyncReceipt, Track, TrackPoint, Visit
from app.services.track_service import recalculate_track_metrics
from app.utils.time import format_iso_utc, parse_iso_utc, utc_now


def _pick(payload: dict[str, Any], *keys: str, default: Any = None) -> Any:
    """Lee un campo aceptando tanto snake_case como camelCase desde la Outbox."""
    for key in keys:
        if key in payload:
            return payload[key]
    return default


def _apply_business_operation(op: dict[str, Any]) -> tuple[str, str, int | None, str | None, dict]:
    entity_id = op["entity_id"]
    action = op["action"]
    payload = op["payload"]
    now = utc_now()

    existing = db.session.get(Business, entity_id)

    if action == "create":
        if existing is not None:
            return (
                "duplicate",
                "Establecimiento ya existía en el servidor.",
                existing.version,
                format_iso_utc(existing.updated_at),
                {"reason": "existing_entity"},
            )

        business = Business(
            id=entity_id,
            name=str(_pick(payload, "name", default="Sin nombre")).strip(),
            category=str(_pick(payload, "category", default="Repuestos generales")).strip(),
            address=str(_pick(payload, "address", default="")).strip(),
            phone=str(_pick(payload, "phone", default="")).strip(),
            description=(str(_pick(payload, "description", default="")).strip() or None),
            latitude=float(_pick(payload, "latitude")),
            longitude=float(_pick(payload, "longitude")),
            location_source=str(_pick(payload, "location_source", "locationSource", default="manual")),
            status=str(_pick(payload, "status", default="pending")),
            version=1,
            created_at=parse_iso_utc(_pick(payload, "created_at", "createdAt")) or now,
            updated_at=parse_iso_utc(_pick(payload, "updated_at", "updatedAt")) or now,
            deleted_at=parse_iso_utc(_pick(payload, "deleted_at", "deletedAt")),
        )
        db.session.add(business)
        db.session.flush()
        return (
            "applied",
            "Establecimiento creado correctamente.",
            business.version,
            format_iso_utc(business.updated_at),
            {"version": business.version},
        )

    if existing is None:
        return ("rejected", "Establecimiento no encontrado en el servidor.", None, None, {"reason": "not_found"})

    if action == "delete":
        deleted_at = parse_iso_utc(_pick(payload, "deleted_at", "deletedAt")) or now
        existing.deleted_at = deleted_at
        existing.updated_at = max(existing.updated_at, deleted_at)
        existing.version += 1
        db.session.flush()
        return (
            "applied",
            "Borrado lógico aplicado.",
            existing.version,
            format_iso_utc(existing.updated_at),
            {"deleted_at": format_iso_utc(deleted_at), "version": existing.version},
        )

    if action == "update":
        base_version = _pick(payload, "base_version", "baseVersion")
        client_updated_at = parse_iso_utc(_pick(payload, "updated_at", "updatedAt")) or now

        # Precedencia de borrado lógico: una edición previa no revive un registro borrado
        if existing.deleted_at is not None and client_updated_at <= existing.deleted_at:
            return (
                "conflict_resolved",
                "Se mantuvo el borrado lógico del servidor por precedencia temporal.",
                existing.version,
                format_iso_utc(existing.updated_at),
                {
                    "strategy": "soft_delete_precedence",
                    "server_version": existing.version,
                },
            )

        is_conflict = base_version is not None and int(base_version) < existing.version
        if is_conflict and client_updated_at < existing.updated_at:
            return (
                "conflict_resolved",
                "Conflicto resuelto por LWW: prevaleció la versión más reciente del servidor.",
                existing.version,
                format_iso_utc(existing.updated_at),
                {
                    "strategy": "lww_server_won",
                    "base_version": base_version,
                    "server_version": existing.version,
                },
            )

        previous_snapshot = {
            "name": existing.name,
            "status": existing.status,
            "version": existing.version,
            "updated_at": format_iso_utc(existing.updated_at),
        }

        field_map = [
            ("name", ("name",)),
            ("category", ("category",)),
            ("address", ("address",)),
            ("phone", ("phone",)),
            ("description", ("description",)),
            ("latitude", ("latitude",)),
            ("longitude", ("longitude",)),
            ("location_source", ("location_source", "locationSource")),
            ("status", ("status",)),
        ]
        for attr, keys in field_map:
            value = _pick(payload, *keys, default=None)
            if value is not None:
                if attr in ("latitude", "longitude"):
                    setattr(existing, attr, float(value))
                elif isinstance(value, str):
                    cleaned = value.strip()
                    setattr(existing, attr, cleaned if (cleaned or attr != "description") else None)
                else:
                    setattr(existing, attr, value)

        existing.version += 1
        existing.updated_at = min(now, client_updated_at)
        db.session.flush()

        if is_conflict:
            return (
                "conflict_resolved",
                "Conflicto resuelto por LWW: prevaleció el cambio más reciente del cliente.",
                existing.version,
                format_iso_utc(existing.updated_at),
                {
                    "strategy": "lww_client_won",
                    "base_version": base_version,
                    "previous_snapshot": previous_snapshot,
                    "new_version": existing.version,
                },
            )

        return (
            "applied",
            "Establecimiento actualizado.",
            existing.version,
            format_iso_utc(existing.updated_at),
            {"version": existing.version},
        )

    return ("rejected", f"Acción no soportada para business: {action}", None, None, {"reason": "unsupported_action"})


def _apply_visit_operation(op: dict[str, Any]) -> tuple[str, str, int | None, str | None, dict]:
    entity_id = op["entity_id"]
    payload = op["payload"]
    now = utc_now()

    existing = db.session.get(Visit, entity_id)
    if existing is not None:
        return ("duplicate", "Visita ya registrada.", None, format_iso_utc(existing.updated_at), {})

    business_id = _pick(payload, "business_id", "businessId")
    if not business_id or db.session.get(Business, business_id) is None:
        return ("rejected", "Establecimiento de la visita no existe.", None, None, {"reason": "missing_business"})

    track_id = _pick(payload, "track_id", "trackId")
    if track_id and db.session.get(Track, track_id) is None:
        track_id = None

    visit = Visit(
        id=entity_id,
        business_id=business_id,
        track_id=track_id,
        visited_at=parse_iso_utc(_pick(payload, "visited_at", "visitedAt")) or now,
        latitude=_pick(payload, "latitude"),
        longitude=_pick(payload, "longitude"),
        notes=(str(_pick(payload, "notes", default="")).strip() or None),
        created_at=parse_iso_utc(_pick(payload, "created_at", "createdAt")) or now,
        updated_at=now,
    )
    db.session.add(visit)
    db.session.flush()
    return ("applied", "Visita sincronizada.", None, format_iso_utc(visit.updated_at), {})


def _apply_track_operation(op: dict[str, Any]) -> tuple[str, str, int | None, str | None, dict]:
    entity_id = op["entity_id"]
    action = op["action"]
    payload = op["payload"]
    now = utc_now()

    existing = db.session.get(Track, entity_id)

    if action == "create":
        if existing is not None:
            return ("duplicate", "Recorrido ya registrado.", None, format_iso_utc(existing.updated_at), {})

        track = Track(
            id=entity_id,
            mode=str(_pick(payload, "mode", default="manual")),
            status=str(_pick(payload, "status", default="recording")),
            started_at=parse_iso_utc(_pick(payload, "started_at", "startedAt")) or now,
            ended_at=parse_iso_utc(_pick(payload, "ended_at", "endedAt")),
            duration_seconds=int(_pick(payload, "duration_seconds", "durationSeconds", default=0)),
            distance_meters=float(_pick(payload, "distance_meters", "distanceMeters", default=0.0)),
            point_count=int(_pick(payload, "point_count", "pointCount", default=0)),
            color=(str(_pick(payload, "color", default="") or "").strip() or None),
            notes=(str(_pick(payload, "notes", default="")).strip() or None),
            created_at=parse_iso_utc(_pick(payload, "created_at", "createdAt")) or now,
            updated_at=now,
        )
        db.session.add(track)
        db.session.flush()
        return ("applied", "Recorrido creado.", None, format_iso_utc(track.updated_at), {})

    if existing is None:
        return ("rejected", "Recorrido no encontrado.", None, None, {"reason": "not_found"})

    if action == "delete":
        existing.deleted_at = parse_iso_utc(_pick(payload, "deleted_at", "deletedAt")) or now
        existing.updated_at = now
        db.session.flush()
        return ("applied", "Recorrido marcado como eliminado.", None, format_iso_utc(existing.updated_at), {})

    if action == "update":
        if _pick(payload, "status") is not None:
            existing.status = str(_pick(payload, "status"))
        if _pick(payload, "ended_at", "endedAt") is not None:
            existing.ended_at = parse_iso_utc(_pick(payload, "ended_at", "endedAt"))
        if _pick(payload, "duration_seconds", "durationSeconds") is not None:
            existing.duration_seconds = int(_pick(payload, "duration_seconds", "durationSeconds"))
        if _pick(payload, "distance_meters", "distanceMeters") is not None:
            existing.distance_meters = float(_pick(payload, "distance_meters", "distanceMeters"))
        if "color" in payload:
            raw_color = payload.get("color")
            existing.color = str(raw_color).strip() if isinstance(raw_color, str) and raw_color.strip() else None
        if _pick(payload, "notes") is not None:
            existing.notes = str(_pick(payload, "notes")).strip() or None
        existing.updated_at = now
        db.session.flush()
        return ("applied", "Recorrido actualizado.", None, format_iso_utc(existing.updated_at), {})

    return ("rejected", f"Acción no soportada para track: {action}", None, None, {})


def _apply_track_point_operation(
    op: dict[str, Any],
    existing_point_ids: set[str],
    track_cache: dict[str, Track | None],
    touched_track_ids: set[str],
) -> tuple[str, str, int | None, str | None, dict]:
    entity_id = op["entity_id"]
    payload = op["payload"]
    now = utc_now()

    if entity_id in existing_point_ids:
        return ("duplicate", "Punto GPS inmutable ya registrado.", None, None, {})

    track_id = _pick(payload, "track_id", "trackId")
    if not track_id:
        return ("rejected", "Recorrido asociado al punto GPS no existe.", None, None, {"reason": "missing_track"})

    if track_id not in track_cache:
        track_cache[track_id] = db.session.get(Track, track_id)
    track = track_cache[track_id]
    if track is None:
        return ("rejected", "Recorrido asociado al punto GPS no existe.", None, None, {"reason": "missing_track"})

    point = TrackPoint(
        id=entity_id,
        track_id=track.id,
        latitude=float(_pick(payload, "latitude")),
        longitude=float(_pick(payload, "longitude")),
        accuracy_meters=_pick(payload, "accuracy_meters", "accuracy"),
        speed_mps=_pick(payload, "speed_mps", "speed"),
        altitude_meters=_pick(payload, "altitude_meters", "altitude"),
        heading_degrees=_pick(payload, "heading_degrees", "heading"),
        recorded_at=parse_iso_utc(_pick(payload, "recorded_at", "recordedAt")) or now,
        created_at=now,
    )
    db.session.add(point)
    existing_point_ids.add(entity_id)
    touched_track_ids.add(track.id)
    return ("applied", "Punto GPS sincronizado.", None, format_iso_utc(now), {})


def process_sync_batch(operations: list[dict[str, Any]]) -> dict[str, Any]:
    """
    Procesa un lote de operaciones de la cola Outbox garantizando idempotencia por operation_id.
    Optimizado para lotes grandes de puntos GPS (evita N+1 y recalcula métricas una sola vez por recorrido).
    """
    results: list[dict[str, Any]] = []
    counts = {"applied": 0, "duplicate": 0, "conflict_resolved": 0, "rejected": 0}

    # Precarga en una sola consulta los recibos y puntos GPS ya existentes en este lote
    op_ids = [op["operation_id"] for op in operations]
    existing_receipts_map: dict[str, SyncReceipt] = {}
    if op_ids:
        rows = (
            db.session.query(SyncReceipt)
            .filter(SyncReceipt.operation_id.in_(op_ids))
            .all()
        )
        existing_receipts_map = {row.operation_id: row for row in rows}

    point_ids = [
        op["entity_id"] for op in operations if op.get("entity_type") == "track_point"
    ]
    existing_point_ids: set[str] = set()
    if point_ids:
        pt_rows = (
            db.session.query(TrackPoint.id)
            .filter(TrackPoint.id.in_(point_ids))
            .all()
        )
        existing_point_ids = {row[0] for row in pt_rows}

    track_cache: dict[str, Track | None] = {}
    touched_track_ids: set[str] = set()

    for op in operations:
        operation_id = op["operation_id"]
        entity_type = op["entity_type"]
        entity_id = op["entity_id"]
        action = op["action"]

        existing_receipt = existing_receipts_map.get(operation_id)
        if existing_receipt is not None:
            counts["duplicate"] += 1
            results.append(
                {
                    "operation_id": operation_id,
                    "entity_type": entity_type,
                    "entity_id": entity_id,
                    "action": action,
                    "status": "duplicate",
                    "message": "Operación ya procesada previamente (idempotente).",
                    "server_version": (existing_receipt.response_summary or {}).get("version"),
                    "server_updated_at": format_iso_utc(existing_receipt.processed_at),
                }
            )
            continue

        try:
            if entity_type == "track_point":
                # Ruta rápida sin SAVEPOINT ni recálculo O(N²) por punto
                status, message, version, updated_at, summary = _apply_track_point_operation(
                    op, existing_point_ids, track_cache, touched_track_ids
                )
                if status != "rejected":
                    now = utc_now()
                    receipt = SyncReceipt(
                        operation_id=operation_id,
                        entity_type=entity_type,
                        entity_id=entity_id,
                        action=action,
                        status=status,
                        response_summary=summary,
                        processed_at=now,
                        created_at=now,
                    )
                    db.session.add(receipt)
                    existing_receipts_map[operation_id] = receipt
            else:
                with db.session.begin_nested():
                    if entity_type == "business":
                        status, message, version, updated_at, summary = _apply_business_operation(op)
                    elif entity_type == "visit":
                        status, message, version, updated_at, summary = _apply_visit_operation(op)
                    elif entity_type == "track":
                        status, message, version, updated_at, summary = _apply_track_operation(op)
                        # Mantener caché sincronizada cuando un recorrido se crea en el mismo lote
                        track_cache[entity_id] = db.session.get(Track, entity_id)
                    else:
                        status, message, version, updated_at, summary = (
                            "rejected",
                            "Las fotografías deben sincronizarse por POST /api/v1/businesses/{id}/photos.",
                            None,
                            None,
                            {"reason": "use_multipart_endpoint"},
                        )

                    if status != "rejected":
                        now = utc_now()
                        receipt = SyncReceipt(
                            operation_id=operation_id,
                            entity_type=entity_type,
                            entity_id=entity_id,
                            action=action,
                            status=status,
                            response_summary=summary,
                            processed_at=now,
                            created_at=now,
                        )
                        db.session.add(receipt)
                        existing_receipts_map[operation_id] = receipt
        except Exception as exc:
            status = "rejected"
            message = f"Error al procesar operación: {exc}"
            version = None
            updated_at = None

        counts[status] += 1
        results.append(
            {
                "operation_id": operation_id,
                "entity_type": entity_type,
                "entity_id": entity_id,
                "action": action,
                "status": status,
                "message": message,
                "server_version": version,
                "server_updated_at": updated_at,
            }
        )

    # Flush de los puntos nuevos y recálculo de métricas UNA sola vez por recorrido afectado
    if touched_track_ids:
        db.session.flush()
        for tid in touched_track_ids:
            track = track_cache.get(tid) or db.session.get(Track, tid)
            if track is not None:
                recalculate_track_metrics(track)

    db.session.commit()

    return {
        "processed": len(results),
        "applied": counts["applied"],
        "duplicates": counts["duplicate"],
        "conflicts_resolved": counts["conflict_resolved"],
        "rejected": counts["rejected"],
        "results": results,
        "server_time": format_iso_utc(utc_now()),
    }

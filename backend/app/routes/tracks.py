from flask import request
from flask.views import MethodView
from flask_smorest import Blueprint, abort
from marshmallow import ValidationError

from app.schemas import (
    TrackCreateSchema,
    TrackListResponseSchema,
    TrackPointInputSchema,
    TrackPointsBatchSchema,
    TrackPointsIngestResponseSchema,
    TrackQuerySchema,
    TrackSummarySchema,
    TrackUpdateSchema,
)
from app.services import track_service
from app.utils import require_api_token

tracks_blp = Blueprint(
    "tracks",
    __name__,
    url_prefix="/api/v1/tracks",
    description="Seguimiento de recorridos GPS y carga de puntos inmutables",
)

_single_point_schema = TrackPointInputSchema()
_batch_points_schema = TrackPointsBatchSchema()


def _serialize_track_for_response(track, include_points: bool) -> dict:
    item = {
        "id": track.id,
        "mode": track.mode,
        "status": track.status,
        "started_at": track.started_at,
        "ended_at": track.ended_at,
        "duration_seconds": track.duration_seconds,
        "distance_meters": float(track.distance_meters),
        "point_count": track.point_count,
        "color": track.color,
        "notes": track.notes,
        "created_at": track.created_at,
        "updated_at": track.updated_at,
        "deleted_at": track.deleted_at,
    }
    if include_points:
        item["points"] = sorted(track.points, key=lambda p: p.recorded_at)
    return item


@tracks_blp.route("")
class TrackCollectionResource(MethodView):
    @require_api_token
    @tracks_blp.arguments(TrackQuerySchema, location="query")
    @tracks_blp.response(200, TrackListResponseSchema)
    def get(self, query_args):
        """Consulta el historial de recorridos GPS con filtros por estado y fecha."""
        include_points = query_args.get("include_points", False)
        tracks = track_service.list_tracks(
            status=query_args.get("status"),
            from_date=query_args.get("from_date"),
            to_date=query_args.get("to_date"),
        )
        items = [
            _serialize_track_for_response(track, include_points) for track in tracks
        ]
        return {"items": items, "total": len(items)}

    @require_api_token
    @tracks_blp.arguments(TrackCreateSchema)
    @tracks_blp.response(201, TrackSummarySchema)
    def post(self, payload):
        """Inicia o registra un nuevo recorrido GPS."""
        return track_service.create_track(payload)


@tracks_blp.route("/<string:track_id>")
class TrackItemResource(MethodView):
    @require_api_token
    @tracks_blp.arguments(TrackUpdateSchema)
    @tracks_blp.response(200, TrackSummarySchema)
    def patch(self, payload, track_id: str):
        """Actualiza estado, duración, distancia, notas o borrado lógico de un recorrido."""
        return track_service.update_track(track_id, payload)


@tracks_blp.route("/<string:track_id>/points")
class TrackPointsResource(MethodView):
    @require_api_token
    @tracks_blp.response(201, TrackPointsIngestResponseSchema)
    def post(self, track_id: str):
        """Inserta uno o varios puntos GPS inmutables deduplicando por UUID."""
        raw_body = request.get_json(silent=True)
        if not isinstance(raw_body, dict):
            abort(400, message="El cuerpo de la petición debe ser un objeto JSON válido.")

        try:
            if "points" in raw_body:
                validated = _batch_points_schema.load(raw_body)
                points = validated["points"]
            else:
                points = [_single_point_schema.load(raw_body)]
        except ValidationError as exc:
            abort(422, message="Error de validación en puntos GPS.", errors=exc.messages)

        return track_service.ingest_track_points(track_id, points)

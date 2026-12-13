from flask.views import MethodView
from flask_smorest import Blueprint

from app.schemas.visit import (
    VisitCreateSchema,
    VisitListResponseSchema,
    VisitQuerySchema,
    VisitSchema,
)
from app.services import visit_service
from app.utils import require_api_token

visits_blp = Blueprint(
    "visits",
    __name__,
    url_prefix="/api/v1/visits",
    description="Registro y consulta de visitas comerciales a establecimientos",
)


@visits_blp.route("")
class VisitCollectionResource(MethodView):
    @require_api_token
    @visits_blp.arguments(VisitQuerySchema, location="query")
    @visits_blp.response(200, VisitListResponseSchema)
    def get(self, query_args):
        """Consulta visitas registradas filtrables por establecimiento o recorrido."""
        items = visit_service.list_visits(
            business_id=query_args.get("business_id"),
            track_id=query_args.get("track_id"),
        )
        return {"items": items, "total": len(items)}

    @require_api_token
    @visits_blp.arguments(VisitCreateSchema)
    @visits_blp.response(201, VisitSchema)
    def post(self, payload):
        """Registra una visita comercial a un establecimiento."""
        return visit_service.create_visit(payload)

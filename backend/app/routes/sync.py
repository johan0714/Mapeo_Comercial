from flask.views import MethodView
from flask_smorest import Blueprint

from app.schemas import SyncRequestSchema, SyncResponseSchema
from app.services import sync_service
from app.utils import require_api_token

sync_blp = Blueprint(
    "sync",
    __name__,
    url_prefix="/api/v1",
    description="Sincronización offline por lotes con idempotencia y resolución de conflictos",
)


@sync_blp.route("/sync")
class SyncResource(MethodView):
    @require_api_token
    @sync_blp.arguments(SyncRequestSchema)
    @sync_blp.response(200, SyncResponseSchema)
    def post(self, payload):
        """Procesa operaciones pendientes desde la cola Outbox del dispositivo."""
        return sync_service.process_sync_batch(payload["operations"])

from datetime import datetime, timezone
from flask.views import MethodView
from flask_smorest import Blueprint
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from app.extensions import db
from app.schemas.health import HealthResponseSchema

health_blp = Blueprint(
    "health",
    __name__,
    url_prefix="/api/v1",
    description="Diagnóstico del servicio y verificación de conexión a base de datos",
)


@health_blp.route("/health")
class HealthResource(MethodView):
    @health_blp.response(200, HealthResponseSchema)
    @health_blp.alt_response(503, schema=HealthResponseSchema)
    def get(self):
        """Verifica que la API Flask esté activa y comprueba la conexión con MySQL 8."""
        engine_name = db.engine.dialect.name
        now_iso = datetime.now(timezone.utc).isoformat()

        try:
            db.session.execute(text("SELECT 1"))
            return {
                "status": "ok",
                "service": "mapa-comercial-moto-backend",
                "database": "connected",
                "engine": engine_name,
                "timestamp": now_iso,
            }, 200
        except SQLAlchemyError:
            db.session.rollback()
            return {
                "status": "degraded",
                "service": "mapa-comercial-moto-backend",
                "database": "unreachable",
                "engine": engine_name,
                "timestamp": now_iso,
            }, 503

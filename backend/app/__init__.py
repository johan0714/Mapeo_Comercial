import os
from pathlib import Path
from flask import Flask, jsonify
from werkzeug.middleware.proxy_fix import ProxyFix

from app.config import CONFIG_BY_NAME
from app.extensions import api, cors, db, migrate
from app.routes import (
    businesses_blp,
    health_blp,
    sync_blp,
    tracks_blp,
    visits_blp,
)


def create_app(config_name: str | None = None) -> Flask:
    env_name = config_name or os.getenv("FLASK_ENV", "development")
    config_class = CONFIG_BY_NAME.get(env_name, CONFIG_BY_NAME["development"])

    app = Flask(__name__)
    app.config.from_object(config_class)

    if env_name == "production":
        _validate_production_config(app)
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)  # type: ignore[method-assign]

    # Asegura la existencia de la carpeta para archivos de fotos fuera de MySQL
    Path(app.config["UPLOAD_FOLDER"]).mkdir(parents=True, exist_ok=True)

    db.init_app(app)
    # Importa los modelos para que SQLAlchemy y Alembic detecten las 6 tablas
    from app import models as _models  # noqa: F401

    migrate.init_app(app, db)
    api.init_app(app)
    cors.init_app(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})

    api.register_blueprint(health_blp)
    api.register_blueprint(businesses_blp)
    api.register_blueprint(visits_blp)
    api.register_blueprint(tracks_blp)
    api.register_blueprint(sync_blp)

    _register_security_headers(app)
    _register_error_handlers(app)
    return app


def _validate_production_config(app: Flask) -> None:
    if app.config.get("SECRET_KEY") in ("", "dev-only-change-me-in-env"):
        raise RuntimeError(
            "SECRET_KEY debe configurarse explícitamente en variables de entorno para producción."
        )
    if not app.config.get("API_AUTH_TOKEN"):
        raise RuntimeError(
            "API_AUTH_TOKEN debe configurarse en variables de entorno para producción."
        )
    if not os.getenv("DATABASE_URL"):
        raise RuntimeError(
            "DATABASE_URL debe configurarse en variables de entorno para producción."
        )


def _register_security_headers(app: Flask) -> None:
    @app.after_request
    def apply_security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault(
            "Referrer-Policy", "strict-origin-when-cross-origin"
        )
        return response


def _register_error_handlers(app: Flask) -> None:
    @app.errorhandler(404)
    def handle_not_found(_error):
        return (
            jsonify(
                {
                    "error": "not_found",
                    "message": "El recurso solicitado no existe.",
                }
            ),
            404,
        )

    @app.errorhandler(500)
    def handle_internal_error(_error):
        return (
            jsonify(
                {
                    "error": "internal_server_error",
                    "message": "Ocurrió un error interno en el servidor.",
                }
            ),
            500,
        )

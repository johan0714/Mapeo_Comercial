import os
import ssl
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


_CAPACITOR_MOBILE_ORIGINS = (
    "https://localhost",
    "capacitor://localhost",
    "http://localhost",
)


def _parse_cors_origins(raw: str) -> list[str]:
    origins = [origin.strip().rstrip("/") for origin in raw.split(",") if origin.strip()]
    for mobile_origin in _CAPACITOR_MOBILE_ORIGINS:
        if mobile_origin not in origins:
            origins.append(mobile_origin)
    return origins


def normalize_database_url(raw_url: str) -> tuple[str, dict]:
    """
    Normaliza URLs de MySQL 8 administrado (ej. Aiven, Railway, DigitalOcean):
    - Convierte `mysql://` en `mysql+pymysql://`.
    - Asegura `charset=utf8mb4` en conexiones MySQL.
    - Extrae `ssl-mode` / `ssl_mode` de la query string (que PyMySQL no acepta
      como argumento directo) y configura `connect_args={"ssl": ...}` para TLS.
    """
    url = raw_url.strip()
    if url.startswith("mysql://"):
        url = "mysql+pymysql://" + url[len("mysql://") :]

    engine_options: dict = {
        "pool_pre_ping": True,
        "pool_recycle": 280,
    }

    if not url.startswith("mysql+pymysql://"):
        return url, engine_options

    parts = urlsplit(url)
    query_items = parse_qsl(parts.query, keep_blank_values=True)
    cleaned_query: list[tuple[str, str]] = []
    requires_ssl = os.getenv("DATABASE_SSL", "").lower() in ("1", "true", "yes", "required")
    has_charset = False

    for key, value in query_items:
        lower_key = key.lower()
        if lower_key in ("ssl-mode", "ssl_mode", "sslmode"):
            if value.lower() not in ("disabled", "disable", "false", "0", "none"):
                requires_ssl = True
            continue
        if lower_key == "charset":
            has_charset = True
        cleaned_query.append((key, value))

    if not has_charset:
        cleaned_query.append(("charset", "utf8mb4"))

    normalized_url = urlunsplit(
        (
            parts.scheme,
            parts.netloc,
            parts.path,
            urlencode(cleaned_query),
            parts.fragment,
        )
    )

    if requires_ssl:
        ssl_ctx = ssl.create_default_context()
        ssl_ctx.check_hostname = False
        ssl_ctx.verify_mode = ssl.CERT_NONE
        engine_options["connect_args"] = {"ssl": ssl_ctx}

    return normalized_url, engine_options


_RAW_DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "mysql+pymysql://root:@127.0.0.1:3306/mapa_moto?charset=utf8mb4",
)
_NORMALIZED_DB_URL, _DB_ENGINE_OPTIONS = normalize_database_url(_RAW_DATABASE_URL)


class BaseConfig:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-me-in-env")
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_DATABASE_URI = _NORMALIZED_DB_URL
    SQLALCHEMY_ENGINE_OPTIONS = _DB_ENGINE_OPTIONS

    # Configuración Flask-Smorest / OpenAPI 3
    API_TITLE = "Mapa Comercial de Repuestos para Motos API"
    API_VERSION = "1.0.0"
    OPENAPI_VERSION = "3.0.3"
    OPENAPI_URL_PREFIX = "/api/v1"
    OPENAPI_SWAGGER_UI_PATH = "/docs"
    OPENAPI_SWAGGER_UI_URL = "https://cdn.jsdelivr.net/npm/swagger-ui-dist/"
    API_SPEC_OPTIONS = {
        "components": {
            "securitySchemes": {
                "BearerAuth": {
                    "type": "http",
                    "scheme": "bearer",
                }
            }
        }
    }

    # Seguridad y archivos
    CORS_ORIGINS = _parse_cors_origins(
        os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
    )
    API_AUTH_TOKEN = os.getenv("API_AUTH_TOKEN", "")
    UPLOAD_FOLDER = str(BASE_DIR / os.getenv("UPLOAD_FOLDER", "uploads"))
    MAX_CONTENT_LENGTH = int(os.getenv("MAX_CONTENT_LENGTH_MB", "10")) * 1024 * 1024


class DevelopmentConfig(BaseConfig):
    DEBUG = True


class ProductionConfig(BaseConfig):
    DEBUG = False


class TestingConfig(BaseConfig):
    TESTING = True
    DEBUG = False
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_ENGINE_OPTIONS = {}
    API_AUTH_TOKEN = "test-api-token"


CONFIG_BY_NAME = {
    "development": DevelopmentConfig,
    "production": ProductionConfig,
    "testing": TestingConfig,
}

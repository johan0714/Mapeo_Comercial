import hmac
from functools import wraps
from flask import current_app, jsonify, request


def require_api_token(view_func):
    """Protege endpoints REST mediante encabezado Authorization: Bearer <token>."""

    @wraps(view_func)
    def wrapped(*args, **kwargs):
        expected_token = current_app.config.get("API_AUTH_TOKEN", "")
        if not expected_token:
            return (
                jsonify(
                    {
                        "error": "auth_not_configured",
                        "message": "El servidor no tiene configurado API_AUTH_TOKEN.",
                    }
                ),
                503,
            )

        auth_header = request.headers.get("Authorization", "")
        prefix = "Bearer "
        if not auth_header.startswith(prefix):
            return (
                jsonify(
                    {
                        "error": "unauthorized",
                        "message": "Falta el token de autenticación Bearer.",
                    }
                ),
                401,
            )

        provided_token = auth_header[len(prefix) :].strip()
        if not provided_token or not hmac.compare_digest(provided_token, expected_token):
            return (
                jsonify(
                    {
                        "error": "unauthorized",
                        "message": "Token de autenticación inválido.",
                    }
                ),
                401,
            )

        return view_func(*args, **kwargs)

    return wrapped

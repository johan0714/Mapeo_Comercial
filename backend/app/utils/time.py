from datetime import datetime, timezone


def utc_now() -> datetime:
    """Retorna fecha/hora UTC naive compatible con DATETIME(3) de MySQL 8."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


def parse_iso_utc(value: str | datetime | None) -> datetime | None:
    """Convierte una cadena ISO 8601 a datetime UTC naive."""
    if value is None:
        return None
    if isinstance(value, datetime):
        if value.tzinfo is not None:
            return value.astimezone(timezone.utc).replace(tzinfo=None)
        return value

    normalized = value.strip()
    if not normalized:
        return None
    if normalized.endswith("Z"):
        normalized = normalized[:-1] + "+00:00"

    parsed = datetime.fromisoformat(normalized)
    if parsed.tzinfo is not None:
        return parsed.astimezone(timezone.utc).replace(tzinfo=None)
    return parsed


def format_iso_utc(value: datetime | None) -> str | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")
    return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")

# Documentación de la API REST (`/api/v1`)

API REST construida con **Python + Flask + Flask-Smorest + SQLAlchemy**.
Documentación interactiva OpenAPI 3 disponible en: `GET /api/v1/docs` y `GET /api/v1/openapi.json`.

---

## Autenticación y seguridad

Todos los endpoints de negocio requieren el encabezado:

```http
Authorization: Bearer <API_AUTH_TOKEN>
```

- Excepciones públicas de diagnóstico: `GET /api/v1/health`, `GET /api/v1/openapi.json`, `GET /api/v1/docs`.
- El token se compara en tiempo constante (`hmac.compare_digest`) contra la variable de entorno `API_AUTH_TOKEN`.
- En producción (Render), todas las comunicaciones se sirven bajo **HTTPS**.

---

## Endpoints

### Diagnóstico

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Verifica estado del servidor y conectividad con MySQL (`SELECT 1`). |

### Establecimientos

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/v1/businesses` | Lista establecimientos activos. Parámetros query opcionales: `status`, `search`, `include_deleted`. |
| `POST` | `/api/v1/businesses` | Registra un establecimiento (acepta `id` UUID v4 generado offline). |
| `PATCH` | `/api/v1/businesses/{id}` | Actualiza campos parcialmente o aplica borrado lógico (`deleted_at`). Incrementa `version`. |
| `POST` | `/api/v1/businesses/{id}/photos` | Sube una fotografía (`multipart/form-data`, campo `file`, opcional `photo_id` y cabecera `X-Operation-Id` para idempotencia). Guarda el archivo en disco y solo su ruta/metadatos en MySQL. |

### Visitas

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/v1/visits` | Consulta visitas activas. Query opcional: `business_id`, `track_id`. |
| `POST` | `/api/v1/visits` | Registra una visita a un establecimiento (`business_id`, `visited_at`, `latitude`, `longitude`, `notes`, `track_id` opcional). |

### Recorridos GPS

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/api/v1/tracks` | Consulta historial de recorridos. Query opcional: `status`, `from_date`, `to_date`, `include_points`. |
| `POST` | `/api/v1/tracks` | Crea un recorrido (`manual` o `automatic`). |
| `POST` | `/api/v1/tracks/{id}/points` | Inserta uno o varios puntos GPS inmutables (`{"points": [...]}` o punto único), deduplicando por `id` y recalculando distancia (Haversine) y `point_count`. |
| `PATCH` | `/api/v1/tracks/{id}` | Actualiza estado (`recording`, `paused`, `completed`), `ended_at`, `duration_seconds`, `distance_meters`, `notes` o `deleted_at`. |

### Sincronización offline

| Método | Ruta | Descripción |
| --- | --- | --- |
| `POST` | `/api/v1/sync` | Procesa lotes de la cola Outbox garantizando idempotencia por `operation_id` en `sync_receipts`. |

#### Ejemplo de petición `POST /api/v1/sync`

```json
{
  "device_id": "mobile-android-01",
  "operations": [
    {
      "operation_id": "8d32710a-80c6-415e-a42c-e9dd15b9bb10",
      "entity_type": "business",
      "entity_id": "84917b3f-9d12-4321-a910-550112233445",
      "action": "create",
      "payload": {
        "name": "Motorepuestos El Petrolero",
        "category": "Repuestos generales",
        "address": "Calle 52 # 18-45",
        "phone": "315 400 1122",
        "latitude": 7.0653,
        "longitude": -73.8547,
        "locationSource": "gps",
        "status": "pending"
      }
    }
  ]
}
```

#### Estados posibles por operación en la respuesta

- `applied`: operación aplicada correctamente y registrada en `sync_receipts`.
- `duplicate`: `operation_id` (o entidad inmutable) ya procesado previamente; se confirma sin duplicar datos.
- `conflict_resolved`: conflicto concurrente resuelto mediante LWW (`updated_at` UTC) o precedencia de borrado lógico, registrado en auditoría.
- `rejected`: la operación no pudo aplicarse (ej. entidad padre inexistente o datos inválidos).

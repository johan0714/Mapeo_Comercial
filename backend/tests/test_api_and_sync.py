import io
import uuid

import pytest

from app import create_app
from app.extensions import db

AUTH_HEADERS = {"Authorization": "Bearer test-api-token"}


@pytest.fixture
def app(tmp_path):
    application = create_app("testing")
    application.config["UPLOAD_FOLDER"] = str(tmp_path / "uploads")
    with application.app_context():
        db.create_all()
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def test_endpoints_require_valid_bearer_token(client):
    assert client.get("/api/v1/businesses").status_code == 401
    assert (
        client.get(
            "/api/v1/businesses",
            headers={"Authorization": "Bearer wrong-token"},
        ).status_code
        == 401
    )
    assert client.get("/api/v1/businesses", headers=AUTH_HEADERS).status_code == 200


def test_business_crud_filters_and_soft_delete(client):
    business_id = str(uuid.uuid4())
    create_resp = client.post(
        "/api/v1/businesses",
        headers=AUTH_HEADERS,
        json={
            "id": business_id,
            "name": "Motorepuestos Santander",
            "category": "Repuestos generales",
            "address": "Calle 52 # 18-45",
            "phone": "315 400 1122",
            "description": "Originales y genéricos",
            "latitude": 7.0653,
            "longitude": -73.8547,
            "location_source": "gps",
            "status": "pending",
        },
    )
    assert create_resp.status_code == 201
    created = create_resp.get_json()
    assert created["id"] == business_id
    assert created["version"] == 1

    # Filtro por estado y búsqueda
    list_resp = client.get(
        "/api/v1/businesses?status=pending&search=Santander",
        headers=AUTH_HEADERS,
    )
    assert list_resp.status_code == 200
    assert list_resp.get_json()["total"] == 1

    # Actualización parcial
    patch_resp = client.patch(
        f"/api/v1/businesses/{business_id}",
        headers=AUTH_HEADERS,
        json={"status": "visited", "name": "Motorepuestos Santander VIP"},
    )
    assert patch_resp.status_code == 200
    updated = patch_resp.get_json()
    assert updated["status"] == "visited"
    assert updated["version"] == 2

    # Borrado lógico
    delete_resp = client.patch(
        f"/api/v1/businesses/{business_id}",
        headers=AUTH_HEADERS,
        json={"deleted_at": "2026-12-12T22:10:00Z"},
    )
    assert delete_resp.status_code == 200
    assert delete_resp.get_json()["deleted_at"] is not None

    active_list = client.get("/api/v1/businesses", headers=AUTH_HEADERS).get_json()
    assert active_list["total"] == 0


def test_business_photo_upload_and_idempotency(client):
    business_id = str(uuid.uuid4())
    client.post(
        "/api/v1/businesses",
        headers=AUTH_HEADERS,
        json={
            "id": business_id,
            "name": "Taller La Refinería",
            "category": "Taller y repuestos",
            "latitude": 7.066,
            "longitude": -73.855,
        },
    )

    photo_id = str(uuid.uuid4())
    op_id = str(uuid.uuid4())
    fake_jpg = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x00\x00\x01\x00\x01\x00\x00"

    upload_resp = client.post(
        f"/api/v1/businesses/{business_id}/photos",
        headers={**AUTH_HEADERS, "X-Operation-Id": op_id},
        data={
            "photo_id": photo_id,
            "file": (io.BytesIO(fake_jpg), "fachada.jpg", "image/jpeg"),
        },
        content_type="multipart/form-data",
    )
    assert upload_resp.status_code == 201
    photo = upload_resp.get_json()
    assert photo["id"] == photo_id
    assert photo["file_path"].endswith(f"{photo_id}.jpg")
    assert photo["size_bytes"] == len(fake_jpg)

    # Reintento con el mismo X-Operation-Id debe ser idempotente (200)
    retry_resp = client.post(
        f"/api/v1/businesses/{business_id}/photos",
        headers={**AUTH_HEADERS, "X-Operation-Id": op_id},
        data={
            "photo_id": photo_id,
            "file": (io.BytesIO(fake_jpg), "fachada.jpg", "image/jpeg"),
        },
        content_type="multipart/form-data",
    )
    assert retry_resp.status_code == 200
    assert retry_resp.get_json()["id"] == photo_id


def test_tracks_immutable_points_dedup_and_visits(client):
    business_id = str(uuid.uuid4())
    client.post(
        "/api/v1/businesses",
        headers=AUTH_HEADERS,
        json={
            "id": business_id,
            "name": "Llantas Moto Barranca",
            "category": "Llantas y frenos",
            "latitude": 7.068,
            "longitude": -73.853,
        },
    )

    track_id = str(uuid.uuid4())
    track_resp = client.post(
        "/api/v1/tracks",
        headers=AUTH_HEADERS,
        json={"id": track_id, "mode": "manual", "notes": "Sector comercial centro"},
    )
    assert track_resp.status_code == 201

    p1 = str(uuid.uuid4())
    p2 = str(uuid.uuid4())
    points_resp = client.post(
        f"/api/v1/tracks/{track_id}/points",
        headers=AUTH_HEADERS,
        json={
            "points": [
                {
                    "id": p1,
                    "latitude": 7.0653,
                    "longitude": -73.8547,
                    "accuracy_meters": 6.0,
                    "recorded_at": "2026-12-12T15:00:00Z",
                },
                {
                    "id": p2,
                    "latitude": 7.0663,
                    "longitude": -73.8547,
                    "accuracy_meters": 5.0,
                    "recorded_at": "2026-12-12T15:00:15Z",
                },
                # Duplicado intencional del punto p2
                {
                    "id": p2,
                    "latitude": 7.0663,
                    "longitude": -73.8547,
                    "accuracy_meters": 5.0,
                    "recorded_at": "2026-12-12T15:00:15Z",
                },
            ]
        },
    )
    assert points_resp.status_code == 201
    ingest = points_resp.get_json()
    assert ingest["inserted"] == 2
    assert ingest["duplicates_ignored"] == 1
    assert ingest["point_count"] == 2
    assert ingest["distance_meters"] > 100  # ~111m por 0.001 grados de latitud

    patch_track = client.patch(
        f"/api/v1/tracks/{track_id}",
        headers=AUTH_HEADERS,
        json={"status": "completed", "duration_seconds": 900},
    )
    assert patch_track.status_code == 200
    assert patch_track.get_json()["status"] == "completed"

    list_tracks = client.get(
        "/api/v1/tracks?include_points=true", headers=AUTH_HEADERS
    )
    assert list_tracks.status_code == 200
    assert len(list_tracks.get_json()["items"][0]["points"]) == 2

    visit_resp = client.post(
        "/api/v1/visits",
        headers=AUTH_HEADERS,
        json={
            "business_id": business_id,
            "track_id": track_id,
            "latitude": 7.068,
            "longitude": -73.853,
            "notes": "Se presentó catálogo de repuestos",
        },
    )
    assert visit_resp.status_code == 201
    assert visit_resp.get_json()["track_id"] == track_id

    list_visits = client.get(
        f"/api/v1/visits?business_id={business_id}", headers=AUTH_HEADERS
    )
    assert list_visits.status_code == 200
    assert list_visits.get_json()["total"] == 1


def test_sync_outbox_idempotency_and_conflict_resolution(client):
    business_id = str(uuid.uuid4())
    op_create = str(uuid.uuid4())
    op_update_1 = str(uuid.uuid4())

    batch = {
        "device_id": "test-android",
        "operations": [
            {
                "operation_id": op_create,
                "entity_type": "business",
                "entity_id": business_id,
                "action": "create",
                "payload": {
                    "name": "Moto Partes Oriente",
                    "category": "Repuestos generales",
                    "latitude": 7.067,
                    "longitude": -73.851,
                    "locationSource": "gps",
                    "status": "pending",
                    "updatedAt": "2026-12-12T10:00:00Z",
                },
            },
            {
                "operation_id": op_update_1,
                "entity_type": "business",
                "entity_id": business_id,
                "action": "update",
                "payload": {
                    "name": "Moto Partes Oriente Editado",
                    "status": "visited",
                    "baseVersion": 1,
                    "updatedAt": "2026-12-12T10:05:00Z",
                },
            },
        ],
    }

    sync_resp = client.post("/api/v1/sync", headers=AUTH_HEADERS, json=batch)
    assert sync_resp.status_code == 200
    data = sync_resp.get_json()
    assert data["applied"] == 2
    assert data["duplicates"] == 0

    # Reenvío idéntico debe marcarse como duplicado sin alterar versión
    retry_resp = client.post("/api/v1/sync", headers=AUTH_HEADERS, json=batch)
    assert retry_resp.status_code == 200
    retry_data = retry_resp.get_json()
    assert retry_data["duplicates"] == 2
    assert retry_data["applied"] == 0

    # Conflicto concurrente con baseVersion desactualizada pero timestamp más reciente (cliente gana por LWW)
    op_conflict_newer = str(uuid.uuid4())
    conflict_resp = client.post(
        "/api/v1/sync",
        headers=AUTH_HEADERS,
        json={
            "operations": [
                {
                    "operation_id": op_conflict_newer,
                    "entity_type": "business",
                    "entity_id": business_id,
                    "action": "update",
                    "payload": {
                        "status": "verified",
                        "baseVersion": 1,
                        "updatedAt": "2026-12-12T10:30:00Z",
                    },
                }
            ]
        },
    )
    assert conflict_resp.status_code == 200
    conflict_data = conflict_resp.get_json()
    assert conflict_data["conflicts_resolved"] == 1
    assert conflict_data["results"][0]["server_version"] == 3


def test_security_headers_and_production_guard(client, monkeypatch):
    resp = client.get("/api/v1/health")
    assert resp.headers.get("X-Content-Type-Options") == "nosniff"
    assert resp.headers.get("X-Frame-Options") == "DENY"
    assert resp.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"

    monkeypatch.delenv("DATABASE_URL", raising=False)
    with pytest.raises(RuntimeError):
        create_app("production")


def test_normalize_aiven_mysql_ssl_url():
    from app.config import normalize_database_url

    url, opts = normalize_database_url(
        "mysql://avnadmin:secret@mysql-demo.aivencloud.com:24156/defaultdb?ssl-mode=REQUIRED"
    )
    assert url == "mysql+pymysql://avnadmin:secret@mysql-demo.aivencloud.com:24156/defaultdb?charset=utf8mb4"
    assert "connect_args" in opts
    assert "ssl" in opts["connect_args"]


def test_cors_allows_capacitor_android_origin(client):
    resp = client.options(
        "/api/v1/sync",
        headers={
            "Origin": "https://localhost",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("Access-Control-Allow-Origin") == "https://localhost"


def test_sync_large_gps_track_batch_and_replay(client):
    track_id = str(uuid.uuid4())
    operations = [
        {
            "operation_id": str(uuid.uuid4()),
            "entity_type": "track",
            "entity_id": track_id,
            "action": "create",
            "payload": {
                "mode": "automatic",
                "status": "recording",
                "startedAt": "2026-12-14T14:00:00Z",
                "color": "#C62828",
                "notes": "Recorrido real Barrancabermeja",
            },
        }
    ]
    for i in range(150):
        operations.append(
            {
                "operation_id": str(uuid.uuid4()),
                "entity_type": "track_point",
                "entity_id": str(uuid.uuid4()),
                "action": "create",
                "payload": {
                    "trackId": track_id,
                    "latitude": 7.0600 + i * 0.00015,
                    "longitude": -73.8550 + i * 0.00005,
                    "accuracy": 8.0,
                    "recordedAt": f"2026-12-14T14:{(i // 6):02d}:{(i % 6) * 10:02d}Z",
                },
            }
        )

    first = client.post(
        "/api/v1/sync",
        headers=AUTH_HEADERS,
        json={"device_id": "android-apk", "operations": operations},
    )
    assert first.status_code == 200
    body = first.get_json()
    assert body["applied"] == 151
    assert body["rejected"] == 0

    # Reenvío idempotente debe marcar todo como duplicado sin fallar
    replay = client.post(
        "/api/v1/sync",
        headers=AUTH_HEADERS,
        json={"device_id": "android-apk", "operations": operations},
    )
    assert replay.status_code == 200
    assert replay.get_json()["duplicates"] == 151

    # Consulta GET /api/v1/tracks?include_points=true devuelve los 150 puntos completos
    tracks_resp = client.get(
        "/api/v1/tracks?include_points=true",
        headers=AUTH_HEADERS,
    )
    assert tracks_resp.status_code == 200
    items = tracks_resp.get_json()["items"]
    matched = [t for t in items if t["id"] == track_id]
    assert len(matched) == 1
    assert matched[0]["point_count"] == 150
    assert len(matched[0]["points"]) == 150
    assert matched[0]["distance_meters"] > 2000
    assert matched[0]["color"] == "#C62828"


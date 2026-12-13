import uuid

import pytest
from sqlalchemy import inspect

from app import create_app
from app.extensions import db
from app.models import (
    Business,
    BusinessPhoto,
    SyncReceipt,
    Track,
    TrackPoint,
    Visit,
)
from app.utils.time import utc_now


@pytest.fixture
def app():
    application = create_app("testing")
    with application.app_context():
        db.create_all()
        yield application
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


def test_health_endpoint_returns_ok(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200

    payload = response.get_json()
    assert payload["status"] == "ok"
    assert payload["database"] == "connected"
    assert payload["service"] == "mapa-comercial-moto-backend"


def test_openapi_spec_is_exposed(client):
    response = client.get("/api/v1/openapi.json")
    assert response.status_code == 200
    spec = response.get_json()
    assert "/api/v1/health" in spec["paths"]


def test_all_six_required_tables_exist(app):
    with app.app_context():
        tables = set(inspect(db.engine).get_table_names())
        expected = {
            "businesses",
            "business_photos",
            "tracks",
            "track_points",
            "visits",
            "sync_receipts",
        }
        assert expected.issubset(tables)


def test_models_relationships_uuid_and_soft_delete(app):
    with app.app_context():
        business = Business(
            id=str(uuid.uuid4()),
            name="Motorepuestos Barranca",
            category="Repuestos generales",
            address="Calle 52 # 18-45",
            phone="3154001122",
            latitude=7.065300,
            longitude=-73.854700,
            location_source="gps",
            status="pending",
        )
        photo = BusinessPhoto(
            id=str(uuid.uuid4()),
            business=business,
            file_path="uploads/businesses/foto1.jpg",
            original_filename="foto1.jpg",
            mime_type="image/jpeg",
            size_bytes=204800,
        )
        track = Track(
            id=str(uuid.uuid4()),
            mode="manual",
            status="recording",
            distance_meters=1250.50,
            point_count=1,
        )
        point = TrackPoint(
            id=str(uuid.uuid4()),
            track=track,
            latitude=7.065400,
            longitude=-73.854800,
            accuracy_meters=8.5,
            speed_mps=6.2,
            altitude_meters=75.0,
            heading_degrees=180.0,
        )
        visit = Visit(
            id=str(uuid.uuid4()),
            business=business,
            track=track,
            latitude=7.065300,
            longitude=-73.854700,
            notes="Primera visita comercial",
        )
        receipt = SyncReceipt(
            operation_id=str(uuid.uuid4()),
            entity_type="business",
            entity_id=business.id,
            action="create",
            status="applied",
            response_summary={"version": 1},
        )

        db.session.add_all([business, photo, track, point, visit, receipt])
        db.session.commit()

        saved_business = db.session.get(Business, business.id)
        assert saved_business is not None
        assert len(saved_business.photos) == 1
        assert saved_business.photos[0].file_path == "uploads/businesses/foto1.jpg"
        assert len(saved_business.visits) == 1
        assert saved_business.visits[0].track_id == track.id

        # Verifica borrado lógico
        saved_business.deleted_at = utc_now()
        db.session.commit()
        assert db.session.get(Business, business.id).deleted_at is not None

        # Verifica recibo idempotente
        saved_receipt = db.session.get(SyncReceipt, receipt.operation_id)
        assert saved_receipt is not None
        assert saved_receipt.status == "applied"

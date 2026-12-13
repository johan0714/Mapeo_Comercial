import mimetypes
import uuid
from pathlib import Path
from flask import abort
from sqlalchemy import or_
from werkzeug.datastructures import FileStorage
from werkzeug.utils import secure_filename

from app.extensions import db
from app.models import Business, BusinessPhoto, SyncReceipt
from app.utils.time import parse_iso_utc, utc_now

ALLOWED_IMAGE_MIMES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/heic": ".heic",
    "image/heif": ".heif",
}


def list_businesses(
    status: str | None = None,
    search: str | None = None,
    include_deleted: bool = False,
) -> list[Business]:
    query = db.session.query(Business)
    if not include_deleted:
        query = query.filter(Business.deleted_at.is_(None))
    if status:
        query = query.filter(Business.status == status)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Business.name.ilike(pattern),
                Business.category.ilike(pattern),
                Business.address.ilike(pattern),
                Business.phone.ilike(pattern),
            )
        )
    return query.order_by(Business.created_at.desc()).all()


def create_business(data: dict) -> Business:
    business_id = data.get("id") or str(uuid.uuid4())
    existing = db.session.get(Business, business_id)
    if existing is not None:
        abort(409, message="Ya existe un establecimiento con ese UUID.")

    now = utc_now()
    business = Business(
        id=business_id,
        name=data["name"].strip(),
        category=data["category"].strip(),
        address=(data.get("address") or "").strip(),
        phone=(data.get("phone") or "").strip(),
        description=(data.get("description") or "").strip() or None,
        latitude=data["latitude"],
        longitude=data["longitude"],
        location_source=data.get("location_source", "manual"),
        status=data.get("status", "pending"),
        version=1,
        created_at=now,
        updated_at=now,
    )
    db.session.add(business)
    db.session.commit()
    return business


def update_business(business_id: str, data: dict) -> Business:
    business = db.session.get(Business, business_id)
    if business is None:
        abort(404, message="Establecimiento no encontrado.")

    updatable_fields = (
        "name",
        "category",
        "address",
        "phone",
        "description",
        "latitude",
        "longitude",
        "location_source",
        "status",
    )
    for field in updatable_fields:
        if field in data:
            value = data[field]
            if isinstance(value, str):
                value = value.strip()
                if field == "description" and value == "":
                    value = None
            setattr(business, field, value)

    if "deleted_at" in data:
        business.deleted_at = parse_iso_utc(data["deleted_at"])

    business.version += 1
    business.updated_at = utc_now()
    db.session.commit()
    return business


def save_business_photo(
    business_id: str,
    file_storage: FileStorage | None,
    upload_folder: str,
    photo_id: str | None = None,
    operation_id: str | None = None,
) -> tuple[BusinessPhoto, bool]:
    """
    Almacena el archivo de imagen en disco (fuera de MySQL) y guarda sus metadatos.
    Retorna (photo, was_duplicate).
    """
    if operation_id:
        existing_receipt = db.session.get(SyncReceipt, operation_id)
        if existing_receipt is not None:
            existing_photo = db.session.get(BusinessPhoto, existing_receipt.entity_id)
            if existing_photo is not None:
                return existing_photo, True

    business = db.session.get(Business, business_id)
    if business is None:
        abort(404, message="Establecimiento no encontrado.")

    if file_storage is None or not file_storage.filename:
        abort(400, message="Debe adjuntar un archivo de imagen en el campo 'file'.")

    mime_type = (file_storage.mimetype or "").lower()
    if mime_type not in ALLOWED_IMAGE_MIMES:
        guessed, _ = mimetypes.guess_type(file_storage.filename)
        if guessed and guessed.lower() in ALLOWED_IMAGE_MIMES:
            mime_type = guessed.lower()
        else:
            abort(
                400,
                message="Formato de imagen no soportado. Usa JPG, PNG, WEBP o HEIC.",
            )

    resolved_photo_id = photo_id or str(uuid.uuid4())
    existing_photo = db.session.get(BusinessPhoto, resolved_photo_id)
    if existing_photo is not None:
        return existing_photo, True

    safe_original_name = secure_filename(file_storage.filename) or f"{resolved_photo_id}.jpg"
    ext = ALLOWED_IMAGE_MIMES[mime_type]

    target_dir = Path(upload_folder) / "businesses" / business_id
    target_dir.mkdir(parents=True, exist_ok=True)
    target_path = target_dir / f"{resolved_photo_id}{ext}"

    file_storage.save(str(target_path))
    size_bytes = target_path.stat().st_size
    if size_bytes <= 0:
        target_path.unlink(missing_ok=True)
        abort(400, message="El archivo de imagen está vacío.")

    relative_path = f"uploads/businesses/{business_id}/{resolved_photo_id}{ext}"
    now = utc_now()
    photo = BusinessPhoto(
        id=resolved_photo_id,
        business_id=business_id,
        file_path=relative_path,
        original_filename=safe_original_name,
        mime_type=mime_type,
        size_bytes=size_bytes,
        created_at=now,
        updated_at=now,
    )
    db.session.add(photo)

    if operation_id:
        receipt = SyncReceipt(
            operation_id=operation_id,
            entity_type="business_photo",
            entity_id=resolved_photo_id,
            action="upload_photo",
            status="applied",
            response_summary={"file_path": relative_path, "size_bytes": size_bytes},
            processed_at=now,
            created_at=now,
        )
        db.session.add(receipt)

    db.session.commit()
    return photo, False

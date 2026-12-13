from flask import current_app, request
from flask.views import MethodView
from flask_smorest import Blueprint

from app.schemas import (
    BusinessCreateSchema,
    BusinessListResponseSchema,
    BusinessPhotoSchema,
    BusinessQuerySchema,
    BusinessSchema,
    BusinessUpdateSchema,
)
from app.services import business_service
from app.utils import require_api_token

businesses_blp = Blueprint(
    "businesses",
    __name__,
    url_prefix="/api/v1/businesses",
    description="Gestión de establecimientos de repuestos para motos y sus fotografías",
)


@businesses_blp.route("")
class BusinessCollectionResource(MethodView):
    @require_api_token
    @businesses_blp.arguments(BusinessQuerySchema, location="query")
    @businesses_blp.response(200, BusinessListResponseSchema)
    def get(self, query_args):
        """Lista los establecimientos registrados con filtros opcionales."""
        items = business_service.list_businesses(
            status=query_args.get("status"),
            search=query_args.get("search"),
            include_deleted=query_args.get("include_deleted", False),
        )
        return {"items": items, "total": len(items)}

    @require_api_token
    @businesses_blp.arguments(BusinessCreateSchema)
    @businesses_blp.response(201, BusinessSchema)
    def post(self, payload):
        """Crea un nuevo establecimiento comercial."""
        return business_service.create_business(payload)


@businesses_blp.route("/<string:business_id>")
class BusinessItemResource(MethodView):
    @require_api_token
    @businesses_blp.arguments(BusinessUpdateSchema)
    @businesses_blp.response(200, BusinessSchema)
    def patch(self, payload, business_id: str):
        """Actualiza parcialmente un establecimiento o aplica borrado lógico."""
        return business_service.update_business(business_id, payload)


@businesses_blp.route("/<string:business_id>/photos")
class BusinessPhotoResource(MethodView):
    @require_api_token
    @businesses_blp.response(201, BusinessPhotoSchema)
    def post(self, business_id: str):
        """Carga una fotografía como archivo en disco y registra sus metadatos."""
        file_storage = request.files.get("file")
        photo_id = request.form.get("photo_id") or None
        operation_id = request.headers.get("X-Operation-Id") or None

        photo, was_duplicate = business_service.save_business_photo(
            business_id=business_id,
            file_storage=file_storage,
            upload_folder=current_app.config["UPLOAD_FOLDER"],
            photo_id=photo_id,
            operation_id=operation_id,
        )
        status_code = 200 if was_duplicate else 201
        return photo, status_code

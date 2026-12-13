from marshmallow import Schema, fields, validate

from app.models.business import BUSINESS_STATUS_ENUM, LOCATION_SOURCE_ENUM


class BusinessPhotoSchema(Schema):
    id = fields.String(required=True)
    business_id = fields.String(required=True)
    file_path = fields.String(required=True)
    original_filename = fields.String(required=True)
    mime_type = fields.String(required=True)
    size_bytes = fields.Integer(required=True)
    created_at = fields.DateTime(format="iso", required=True)


class BusinessSchema(Schema):
    id = fields.String(required=True)
    name = fields.String(required=True)
    category = fields.String(required=True)
    address = fields.String(required=True)
    phone = fields.String(required=True)
    description = fields.String(allow_none=True)
    latitude = fields.Float(required=True)
    longitude = fields.Float(required=True)
    location_source = fields.String(required=True)
    status = fields.String(required=True)
    version = fields.Integer(required=True)
    created_at = fields.DateTime(format="iso", required=True)
    updated_at = fields.DateTime(format="iso", required=True)
    deleted_at = fields.DateTime(format="iso", allow_none=True)
    photos = fields.List(fields.Nested(BusinessPhotoSchema), dump_default=[])


class BusinessQuerySchema(Schema):
    status = fields.String(validate=validate.OneOf(BUSINESS_STATUS_ENUM))
    search = fields.String(validate=validate.Length(max=120))
    include_deleted = fields.Boolean(load_default=False)


class BusinessCreateSchema(Schema):
    id = fields.String(validate=validate.Length(min=36, max=36))
    name = fields.String(required=True, validate=validate.Length(min=2, max=120))
    category = fields.String(required=True, validate=validate.Length(min=2, max=80))
    address = fields.String(load_default="", validate=validate.Length(max=200))
    phone = fields.String(load_default="", validate=validate.Length(max=30))
    description = fields.String(
        load_default=None, allow_none=True, validate=validate.Length(max=1000)
    )
    latitude = fields.Float(required=True, validate=validate.Range(min=-90, max=90))
    longitude = fields.Float(required=True, validate=validate.Range(min=-180, max=180))
    location_source = fields.String(
        load_default="manual", validate=validate.OneOf(LOCATION_SOURCE_ENUM)
    )
    status = fields.String(
        load_default="pending", validate=validate.OneOf(BUSINESS_STATUS_ENUM)
    )


class BusinessUpdateSchema(Schema):
    name = fields.String(validate=validate.Length(min=2, max=120))
    category = fields.String(validate=validate.Length(min=2, max=80))
    address = fields.String(validate=validate.Length(max=200))
    phone = fields.String(validate=validate.Length(max=30))
    description = fields.String(allow_none=True, validate=validate.Length(max=1000))
    latitude = fields.Float(validate=validate.Range(min=-90, max=90))
    longitude = fields.Float(validate=validate.Range(min=-180, max=180))
    location_source = fields.String(validate=validate.OneOf(LOCATION_SOURCE_ENUM))
    status = fields.String(validate=validate.OneOf(BUSINESS_STATUS_ENUM))
    deleted_at = fields.DateTime(format="iso", allow_none=True)


class BusinessListResponseSchema(Schema):
    items = fields.List(fields.Nested(BusinessSchema), required=True)
    total = fields.Integer(required=True)

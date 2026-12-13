from marshmallow import Schema, fields, validate

from app.models.sync_receipt import SYNC_ACTION_ENUM, SYNC_ENTITY_ENUM


class SyncOperationInputSchema(Schema):
    operation_id = fields.String(required=True, validate=validate.Length(min=36, max=36))
    entity_type = fields.String(required=True, validate=validate.OneOf(SYNC_ENTITY_ENUM))
    entity_id = fields.String(required=True, validate=validate.Length(min=36, max=36))
    action = fields.String(required=True, validate=validate.OneOf(SYNC_ACTION_ENUM))
    payload = fields.Dict(required=True)
    created_at = fields.DateTime(format="iso", load_default=None, allow_none=True)


class SyncRequestSchema(Schema):
    device_id = fields.String(load_default="web-client", validate=validate.Length(max=120))
    operations = fields.List(
        fields.Nested(SyncOperationInputSchema),
        required=True,
        validate=validate.Length(min=1, max=500),
    )


class SyncReceiptResultSchema(Schema):
    operation_id = fields.String(required=True)
    entity_type = fields.String(required=True)
    entity_id = fields.String(required=True)
    action = fields.String(required=True)
    status = fields.String(required=True)
    message = fields.String(required=True)
    server_version = fields.Integer(allow_none=True)
    server_updated_at = fields.String(allow_none=True)


class SyncResponseSchema(Schema):
    processed = fields.Integer(required=True)
    applied = fields.Integer(required=True)
    duplicates = fields.Integer(required=True)
    conflicts_resolved = fields.Integer(required=True)
    rejected = fields.Integer(required=True)
    results = fields.List(fields.Nested(SyncReceiptResultSchema), required=True)
    server_time = fields.String(required=True)

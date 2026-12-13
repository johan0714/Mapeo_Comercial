from marshmallow import Schema, fields, validate


class VisitCreateSchema(Schema):
    id = fields.String(validate=validate.Length(min=36, max=36))
    business_id = fields.String(required=True, validate=validate.Length(min=36, max=36))
    track_id = fields.String(
        load_default=None, allow_none=True, validate=validate.Length(min=36, max=36)
    )
    visited_at = fields.DateTime(format="iso", load_default=None, allow_none=True)
    latitude = fields.Float(
        load_default=None, allow_none=True, validate=validate.Range(min=-90, max=90)
    )
    longitude = fields.Float(
        load_default=None, allow_none=True, validate=validate.Range(min=-180, max=180)
    )
    notes = fields.String(
        load_default=None, allow_none=True, validate=validate.Length(max=2000)
    )


class VisitSchema(Schema):
    id = fields.String(required=True)
    business_id = fields.String(required=True)
    track_id = fields.String(allow_none=True)
    visited_at = fields.DateTime(format="iso", required=True)
    latitude = fields.Float(allow_none=True)
    longitude = fields.Float(allow_none=True)
    notes = fields.String(allow_none=True)
    created_at = fields.DateTime(format="iso", required=True)
    updated_at = fields.DateTime(format="iso", required=True)
    deleted_at = fields.DateTime(format="iso", allow_none=True)


class VisitQuerySchema(Schema):
    business_id = fields.String(validate=validate.Length(min=36, max=36))
    track_id = fields.String(validate=validate.Length(min=36, max=36))


class VisitListResponseSchema(Schema):
    items = fields.List(fields.Nested(VisitSchema), required=True)
    total = fields.Integer(required=True)

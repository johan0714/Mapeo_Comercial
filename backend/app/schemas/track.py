from marshmallow import Schema, fields, validate

from app.models.track import TRACK_MODE_ENUM, TRACK_STATUS_ENUM


class TrackPointInputSchema(Schema):
    id = fields.String(validate=validate.Length(min=36, max=36))
    latitude = fields.Float(required=True, validate=validate.Range(min=-90, max=90))
    longitude = fields.Float(required=True, validate=validate.Range(min=-180, max=180))
    accuracy_meters = fields.Float(
        load_default=None, allow_none=True, validate=validate.Range(min=0)
    )
    speed_mps = fields.Float(
        load_default=None, allow_none=True, validate=validate.Range(min=0)
    )
    altitude_meters = fields.Float(load_default=None, allow_none=True)
    heading_degrees = fields.Float(
        load_default=None, allow_none=True, validate=validate.Range(min=0, max=360)
    )
    recorded_at = fields.DateTime(format="iso", load_default=None, allow_none=True)


class TrackPointsBatchSchema(Schema):
    points = fields.List(
        fields.Nested(TrackPointInputSchema),
        required=True,
        validate=validate.Length(min=1, max=1000),
    )


class TrackPointSchema(Schema):
    id = fields.String(required=True)
    track_id = fields.String(required=True)
    latitude = fields.Float(required=True)
    longitude = fields.Float(required=True)
    accuracy_meters = fields.Float(allow_none=True)
    speed_mps = fields.Float(allow_none=True)
    altitude_meters = fields.Float(allow_none=True)
    heading_degrees = fields.Float(allow_none=True)
    recorded_at = fields.DateTime(format="iso", required=True)
    created_at = fields.DateTime(format="iso", required=True)


HEX_COLOR_VALIDATOR = validate.Regexp(
    r"^#[0-9A-Fa-f]{6}$",
    error="El color debe tener formato hexadecimal #RRGGBB.",
)


class TrackCreateSchema(Schema):
    id = fields.String(validate=validate.Length(min=36, max=36))
    mode = fields.String(
        load_default="manual", validate=validate.OneOf(TRACK_MODE_ENUM)
    )
    status = fields.String(
        load_default="recording", validate=validate.OneOf(TRACK_STATUS_ENUM)
    )
    started_at = fields.DateTime(format="iso", load_default=None, allow_none=True)
    color = fields.String(
        load_default=None, allow_none=True, validate=HEX_COLOR_VALIDATOR
    )
    notes = fields.String(
        load_default=None, allow_none=True, validate=validate.Length(max=2000)
    )


class TrackUpdateSchema(Schema):
    status = fields.String(validate=validate.OneOf(TRACK_STATUS_ENUM))
    ended_at = fields.DateTime(format="iso", allow_none=True)
    duration_seconds = fields.Integer(validate=validate.Range(min=0))
    distance_meters = fields.Float(validate=validate.Range(min=0))
    color = fields.String(allow_none=True, validate=HEX_COLOR_VALIDATOR)
    notes = fields.String(allow_none=True, validate=validate.Length(max=2000))
    deleted_at = fields.DateTime(format="iso", allow_none=True)


class TrackQuerySchema(Schema):
    status = fields.String(validate=validate.OneOf(TRACK_STATUS_ENUM))
    from_date = fields.DateTime(format="iso")
    to_date = fields.DateTime(format="iso")
    include_points = fields.Boolean(load_default=False)


class TrackSummarySchema(Schema):
    id = fields.String(required=True)
    mode = fields.String(required=True)
    status = fields.String(required=True)
    started_at = fields.DateTime(format="iso", required=True)
    ended_at = fields.DateTime(format="iso", allow_none=True)
    duration_seconds = fields.Integer(required=True)
    distance_meters = fields.Float(required=True)
    point_count = fields.Integer(required=True)
    color = fields.String(allow_none=True)
    notes = fields.String(allow_none=True)
    created_at = fields.DateTime(format="iso", required=True)
    updated_at = fields.DateTime(format="iso", required=True)
    deleted_at = fields.DateTime(format="iso", allow_none=True)


class TrackSchema(TrackSummarySchema):
    points = fields.List(fields.Nested(TrackPointSchema))


class TrackListResponseSchema(Schema):
    items = fields.List(fields.Nested(TrackSchema), required=True)
    total = fields.Integer(required=True)


class TrackPointsIngestResponseSchema(Schema):
    track_id = fields.String(required=True)
    inserted = fields.Integer(required=True)
    duplicates_ignored = fields.Integer(required=True)
    point_count = fields.Integer(required=True)
    distance_meters = fields.Float(required=True)

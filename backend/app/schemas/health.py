from marshmallow import Schema, fields


class HealthResponseSchema(Schema):
    status = fields.String(required=True)
    service = fields.String(required=True)
    database = fields.String(required=True)
    engine = fields.String(required=True)
    timestamp = fields.String(required=True)

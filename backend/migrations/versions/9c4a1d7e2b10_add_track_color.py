"""add color column to tracks

Revision ID: 9c4a1d7e2b10
Revises: fe2b28de228c
Create Date: 2026-12-14 20:02:00.000000

"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = '9c4a1d7e2b10'
down_revision = 'fe2b28de228c'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('tracks', schema=None) as batch_op:
        batch_op.add_column(sa.Column('color', sa.String(length=16), nullable=True))


def downgrade():
    with op.batch_alter_table('tracks', schema=None) as batch_op:
        batch_op.drop_column('color')

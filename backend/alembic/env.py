"""Runs migrations on the database in the ORION settings, or on a connection passed in by a test."""

from alembic import context
from orion.db import Base, get_engine


def run(connection) -> None:
    context.configure(connection=connection, target_metadata=Base.metadata)
    with context.begin_transaction():
        context.run_migrations()


given = context.config.attributes.get("connection")
if given is not None:
    run(given)
else:
    with get_engine().connect() as connection:
        run(connection)

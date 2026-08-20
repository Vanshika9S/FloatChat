from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.config import settings

# Read-write engine: only used by ingestion/ETL scripts, never by the chat pipeline
engine_rw = create_engine(settings.database_url, pool_pre_ping=True)
SessionRW = sessionmaker(bind=engine_rw, autoflush=False, autocommit=False)

# Read-only engine: the ONLY connection the NL->SQL pipeline is allowed to use
engine_ro = create_engine(settings.database_url_readonly, pool_pre_ping=True)
SessionRO = sessionmaker(bind=engine_ro, autoflush=False, autocommit=False)


def run_readonly_query(sql: str, params: dict | None = None) -> list[dict]:
    """Execute a validated, read-only SQL statement and return rows as dicts."""
    with engine_ro.connect() as conn:
        result = conn.execute(text(sql), params or {})
        cols = result.keys()
        return [dict(zip(cols, row)) for row in result.fetchall()]
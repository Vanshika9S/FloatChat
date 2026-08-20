from fastapi import APIRouter, HTTPException

from app.config import settings
from app.db import run_readonly_query
from app.schemas import ChatRequest, ChatResponse
from app.services.nl_to_sql import generate_sql
from app.services.sql_guard import SQLValidationError, validate_and_cap
from app.services.summarizer import summarize_results

router = APIRouter(prefix="/api/chat", tags=["chat"])


@router.post("", response_model=ChatResponse)
def chat(req: ChatRequest):
    history = [{"role": m.role, "content": m.content} for m in req.history]

    try:
        raw_sql = generate_sql(req.message, history)
        safe_sql = validate_and_cap(raw_sql, max_rows=settings.max_query_rows)
    except SQLValidationError as e:
        raise HTTPException(status_code=422, detail=f"Generated query was rejected: {e}")

    try:
        rows = run_readonly_query(safe_sql)
    except Exception as e:
        # Surface a clean error rather than a raw DB traceback
        raise HTTPException(status_code=400, detail=f"Query failed: {e}")

    row_cap_hit = len(rows) >= settings.max_query_rows
    answer = summarize_results(req.message, rows, row_cap_hit)

    floats = _extract_floats(rows)
    profile = _extract_profile(rows)

    return ChatResponse(
        answer=answer,
        sql=safe_sql,
        row_count=len(rows),
        rows=rows,
        floats=floats,
        profile=profile,
    )


def _extract_floats(rows: list[dict]) -> list[dict]:
    if not rows or "float_id" not in rows[0]:
        return []
    seen = {}
    for r in rows:
        fid = r.get("float_id")
        if fid and fid not in seen and "lat" in r and "lon" in r:
            seen[fid] = {"float_id": fid, "lat": r["lat"], "lon": r["lon"]}
    return list(seen.values())


def _extract_profile(rows: list[dict]) -> list[dict]:
    if not rows:
        return []
    depth_keys = {"depth", "pressure", "temperature", "salinity"}
    if not depth_keys.intersection(rows[0].keys()):
        return []
    sortable = [r for r in rows if r.get("depth") is not None or r.get("pressure") is not None]
    return sorted(sortable, key=lambda r: r.get("depth") or r.get("pressure") or 0)
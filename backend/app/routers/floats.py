from fastapi import APIRouter, Query

from app.db import run_readonly_query

router = APIRouter(prefix="/api/floats", tags=["floats"])


@router.get("")
def list_floats(
    region: str | None = None,
    status: str | None = None,
    is_bgc: bool | None = None,
    limit: int = Query(100, le=500),
):
    sql = """
        SELECT float_id, last_lat AS lat, last_lon AS lon, region, status,
               last_report, is_bgc
        FROM argo_floats
        WHERE (:region IS NULL OR region = :region)
          AND (:status IS NULL OR status = :status)
          AND (:is_bgc IS NULL OR is_bgc = :is_bgc)
        ORDER BY last_report DESC NULLS LAST
        LIMIT :limit
    """
    return run_readonly_query(
        sql, {"region": region, "status": status, "is_bgc": is_bgc, "limit": limit}
    )


@router.get("/{float_id}/profile")
def float_profile(float_id: str, cycle_number: int | None = None):
    sql = """
        SELECT cycle_number, cycle_date, depth, pressure, temperature, salinity,
               oxygen, chlorophyll_a, ph, nitrate
        FROM argo_profiles
        WHERE float_id = :float_id
          AND qc_flag IN ('1','2')
          AND (:cycle_number IS NULL OR cycle_number = :cycle_number)
        ORDER BY cycle_number DESC, depth ASC
        LIMIT 500
    """
    return run_readonly_query(sql, {"float_id": float_id, "cycle_number": cycle_number})


@router.get("/{float_id}/trajectory")
def float_trajectory(float_id: str):
    sql = """
        SELECT DISTINCT cycle_number, cycle_date, lat, lon
        FROM argo_profiles
        WHERE float_id = :float_id
        ORDER BY cycle_number ASC
    """
    return run_readonly_query(sql, {"float_id": float_id})
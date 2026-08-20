"""
Flattens an xarray Dataset of Argo profiles into rows for argo_profiles /
argo_floats, applying Argo QC-flag filtering, and upserts into Postgres.

QC flags follow the Argo QC manual: keep 1 (good) and 2 (probably good);
drop everything else (bad, missing, not evaluated).
"""
import pandas as pd
from sqlalchemy import text

from app.db import SessionRW

GOOD_QC_FLAGS = {"1", "2"}


def load_dataset(ds, region_label: str | None = None) -> None:
    df = ds.to_dataframe().reset_index()
    df = _standardize_columns(df)
    df = _apply_qc_filter(df)

    if df.empty:
        print("No rows passed QC filtering; nothing to load.")
        return

    floats_df = _build_floats_frame(df, region_label)
    _upsert_floats(floats_df)
    _upsert_profiles(df)


def _standardize_columns(df: pd.DataFrame) -> pd.DataFrame:
    """argopy/ERDDAP column names -> our schema names."""
    rename = {
        "PLATFORM_NUMBER": "float_id",
        "CYCLE_NUMBER": "cycle_number",
        "TIME": "cycle_date",
        "LATITUDE": "lat",
        "LONGITUDE": "lon",
        "PRES": "pressure",
        "TEMP": "temperature",
        "PSAL": "salinity",
        "DOXY": "oxygen",
        "CHLA": "chlorophyll_a",
        "PH_IN_SITU_TOTAL": "ph",
        "NITRATE": "nitrate",
        "PRES_QC": "qc_flag",
    }
    df = df.rename(columns={k: v for k, v in rename.items() if k in df.columns})
    df["float_id"] = df["float_id"].astype(str).str.strip()
    if "qc_flag" not in df.columns:
        df["qc_flag"] = "1"
    df["qc_flag"] = df["qc_flag"].astype(str).str.strip()
    df["depth"] = df["pressure"]  # dbar ~= metres near-surface; fine for a demo-scale system
    return df


def _apply_qc_filter(df: pd.DataFrame) -> pd.DataFrame:
    before = len(df)
    df = df[df["qc_flag"].isin(GOOD_QC_FLAGS)].copy()
    df = df.dropna(subset=["float_id", "cycle_number", "cycle_date", "lat", "lon"])
    print(f"QC filter kept {len(df)}/{before} rows.")
    return df


def _build_floats_frame(df: pd.DataFrame, region_label: str | None) -> pd.DataFrame:
    latest = (
        df.sort_values("cycle_date")
        .groupby("float_id")
        .agg(
            last_report=("cycle_date", "max"),
            last_lat=("lat", "last"),
            last_lon=("lon", "last"),
            is_bgc=("chlorophyll_a", lambda s: s.notna().any()),
        )
        .reset_index()
    )
    latest["region"] = region_label
    latest["status"] = "active"
    return latest


def _upsert_floats(floats_df: pd.DataFrame) -> None:
    session = SessionRW()
    try:
        for row in floats_df.to_dict(orient="records"):
            session.execute(
                text(
                    """
                    INSERT INTO argo_floats (float_id, last_report, last_lat, last_lon, is_bgc, region, status)
                    VALUES (:float_id, :last_report, :last_lat, :last_lon, :is_bgc, :region, :status)
                    ON CONFLICT (float_id) DO UPDATE SET
                        last_report = EXCLUDED.last_report,
                        last_lat = EXCLUDED.last_lat,
                        last_lon = EXCLUDED.last_lon,
                        is_bgc = EXCLUDED.is_bgc,
                        region = COALESCE(EXCLUDED.region, argo_floats.region)
                    """
                ),
                row,
            )
        session.commit()
        print(f"Upserted {len(floats_df)} floats.")
    finally:
        session.close()


def _upsert_profiles(df: pd.DataFrame) -> None:
    cols = [
        "float_id", "cycle_number", "cycle_date", "lat", "lon", "pressure",
        "depth", "temperature", "salinity", "oxygen", "chlorophyll_a", "ph",
        "nitrate", "qc_flag",
    ]
    for c in cols:
        if c not in df.columns:
            df[c] = None

    session = SessionRW()
    try:
        records = df[cols].where(pd.notnull(df[cols]), None).to_dict(orient="records")
        # Chunked insert to avoid one giant statement on large fetches
        chunk_size = 5000
        for i in range(0, len(records), chunk_size):
            chunk = records[i : i + chunk_size]
            session.execute(
                text(
                    """
                    INSERT INTO argo_profiles
                        (float_id, cycle_number, cycle_date, lat, lon, pressure, depth,
                         temperature, salinity, oxygen, chlorophyll_a, ph, nitrate, qc_flag)
                    VALUES
                        (:float_id, :cycle_number, :cycle_date, :lat, :lon, :pressure, :depth,
                         :temperature, :salinity, :oxygen, :chlorophyll_a, :ph, :nitrate, :qc_flag)
                    """
                ),
                chunk,
            )
        session.commit()
        print(f"Inserted {len(records)} profile rows.")
    finally:
        session.close()
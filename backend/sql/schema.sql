-- FloatChat schema: PostgreSQL + PostGIS
-- Run once against a fresh database: psql -f schema.sql

CREATE EXTENSION IF NOT EXISTS postgis;

-- One row per float (from *_meta.nc)
CREATE TABLE IF NOT EXISTS argo_floats (
    float_id        TEXT PRIMARY KEY,        -- WMO number, e.g. '2902264'
    dac             TEXT,                    -- data assembly centre, e.g. 'incois'
    project_name    TEXT,
    platform_type   TEXT,
    is_bgc          BOOLEAN DEFAULT FALSE,
    deploy_date     TIMESTAMPTZ,
    deploy_lat      DOUBLE PRECISION,
    deploy_lon      DOUBLE PRECISION,
    status          TEXT DEFAULT 'active',   -- active | idle | dead
    last_report     TIMESTAMPTZ,
    last_lat        DOUBLE PRECISION,
    last_lon        DOUBLE PRECISION,
    last_position   GEOGRAPHY(POINT, 4326),
    region          TEXT                     -- coarse label, e.g. 'Arabian Sea'
);

-- One row per (float, cycle, depth level) measurement (from *_prof.nc / *_Sprof.nc)
CREATE TABLE IF NOT EXISTS argo_profiles (
    id              BIGSERIAL PRIMARY KEY,
    float_id        TEXT NOT NULL REFERENCES argo_floats(float_id),
    cycle_number    INTEGER NOT NULL,
    cycle_date      TIMESTAMPTZ NOT NULL,
    lat             DOUBLE PRECISION NOT NULL,
    lon             DOUBLE PRECISION NOT NULL,
    position        GEOGRAPHY(POINT, 4326),
    pressure        DOUBLE PRECISION,        -- dbar, proxy for depth
    depth           DOUBLE PRECISION,        -- derived, metres
    temperature     DOUBLE PRECISION,        -- deg C
    salinity        DOUBLE PRECISION,        -- PSU
    oxygen          DOUBLE PRECISION,        -- BGC, ml/L
    chlorophyll_a   DOUBLE PRECISION,        -- BGC, mg/m3
    ph              DOUBLE PRECISION,        -- BGC
    nitrate         DOUBLE PRECISION,        -- BGC
    qc_flag         TEXT DEFAULT '1'         -- Argo QC: 1=good, 2=probably good
);

CREATE INDEX IF NOT EXISTS idx_profiles_float   ON argo_profiles (float_id);
CREATE INDEX IF NOT EXISTS idx_profiles_date    ON argo_profiles (cycle_date);
CREATE INDEX IF NOT EXISTS idx_profiles_qc      ON argo_profiles (qc_flag);
CREATE INDEX IF NOT EXISTS idx_profiles_geo     ON argo_profiles USING GIST (position);
CREATE INDEX IF NOT EXISTS idx_floats_geo       ON argo_floats USING GIST (last_position);

-- Keep geography columns in sync with lat/lon on write
CREATE OR REPLACE FUNCTION set_profile_position() RETURNS trigger AS $$
BEGIN
  NEW.position := ST_SetSRID(ST_MakePoint(NEW.lon, NEW.lat), 4326)::geography;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_profile_position ON argo_profiles;
CREATE TRIGGER trg_profile_position
  BEFORE INSERT OR UPDATE ON argo_profiles
  FOR EACH ROW EXECUTE FUNCTION set_profile_position();

CREATE OR REPLACE FUNCTION set_float_position() RETURNS trigger AS $$
BEGIN
  IF NEW.last_lat IS NOT NULL AND NEW.last_lon IS NOT NULL THEN
    NEW.last_position := ST_SetSRID(ST_MakePoint(NEW.last_lon, NEW.last_lat), 4326)::geography;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_float_position ON argo_floats;
CREATE TRIGGER trg_float_position
  BEFORE INSERT OR UPDATE ON argo_floats
  FOR EACH ROW EXECUTE FUNCTION set_float_position();

-- Read-only role the NL->SQL pipeline connects as (defence in depth alongside app-level guardrails)
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'floatchat_readonly') THEN
    CREATE ROLE floatchat_readonly LOGIN PASSWORD 'changeme_readonly';
  END IF;
END $$;

GRANT CONNECT ON DATABASE floatchat TO floatchat_readonly;
GRANT USAGE ON SCHEMA public TO floatchat_readonly;
GRANT SELECT ON argo_floats, argo_profiles TO floatchat_readonly;
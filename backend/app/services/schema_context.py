"""Static schema description injected into every NL->SQL prompt.
This is the 'RAG grounding' the model needs so it doesn't hallucinate
column or table names. For a larger schema you'd retrieve only the
relevant chunk from the vector store (see app/rag/); at this scale a
static block is simpler and just as reliable.
"""

SCHEMA_DESCRIPTION = """
You can query exactly two tables in a PostgreSQL + PostGIS database:

TABLE argo_floats (one row per float)
  float_id       TEXT PRIMARY KEY   -- WMO id, e.g. '2902264'
  dac            TEXT               -- data assembly centre, e.g. 'incois'
  project_name   TEXT
  platform_type  TEXT
  is_bgc         BOOLEAN            -- true if float carries biogeochemical sensors
  deploy_date    TIMESTAMPTZ
  deploy_lat     DOUBLE PRECISION
  deploy_lon     DOUBLE PRECISION
  status         TEXT               -- 'active' | 'idle' | 'dead'
  last_report    TIMESTAMPTZ
  last_lat       DOUBLE PRECISION
  last_lon       DOUBLE PRECISION
  region         TEXT               -- e.g. 'Arabian Sea', 'Bay of Bengal', 'Equatorial Indian Ocean'

TABLE argo_profiles (one row per float + cycle + depth level)
  float_id       TEXT REFERENCES argo_floats(float_id)
  cycle_number   INTEGER
  cycle_date     TIMESTAMPTZ
  lat, lon       DOUBLE PRECISION
  pressure       DOUBLE PRECISION   -- dbar
  depth          DOUBLE PRECISION   -- metres
  temperature    DOUBLE PRECISION   -- deg C
  salinity       DOUBLE PRECISION   -- PSU
  oxygen         DOUBLE PRECISION   -- BGC only, ml/L
  chlorophyll_a  DOUBLE PRECISION   -- BGC only, mg/m3
  ph             DOUBLE PRECISION   -- BGC only
  nitrate        DOUBLE PRECISION   -- BGC only
  qc_flag        TEXT               -- Argo QC flag; '1' and '2' mean good/probably good

Rules:
- ALWAYS filter argo_profiles on qc_flag IN ('1','2') unless the user explicitly asks for raw/unfiltered data.
- Use ABS(lat) <= N for "near the equator" style phrasing.
- "near <region>" maps to the region column on argo_floats via a JOIN on float_id.
- Only write a single read-only SELECT statement. Never write INSERT/UPDATE/DELETE/DDL.
- Always include a LIMIT clause (500 rows max unless the user asks for fewer).
- Return ONLY the SQL, no markdown fences, no commentary.
"""

FEW_SHOT_EXAMPLES = [
    {
        "question": "Show me salinity near the equator in March 2023",
        "sql": (
            "SELECT float_id, lat, lon, salinity, cycle_date "
            "FROM argo_profiles "
            "WHERE ABS(lat) <= 2 "
            "AND cycle_date BETWEEN '2023-03-01' AND '2023-03-31' "
            "AND qc_flag IN ('1','2') "
            "LIMIT 500"
        ),
    },
    {
        "question": "Compare temperature profiles of floats 2902264 and 2902271",
        "sql": (
            "SELECT float_id, cycle_number, pressure, depth, temperature, cycle_date "
            "FROM argo_profiles "
            "WHERE float_id IN ('2902264','2902271') "
            "AND qc_flag IN ('1','2') "
            "ORDER BY float_id, depth "
            "LIMIT 500"
        ),
    },
    {
        "question": "BGC floats with chlorophyll above average in the Arabian Sea",
        "sql": (
            "SELECT p.float_id, p.cycle_date, p.chlorophyll_a, p.lat, p.lon "
            "FROM argo_profiles p "
            "JOIN argo_floats f ON f.float_id = p.float_id "
            "WHERE f.is_bgc = TRUE AND f.region = 'Arabian Sea' "
            "AND p.chlorophyll_a > (SELECT AVG(chlorophyll_a) FROM argo_profiles WHERE chlorophyll_a IS NOT NULL) "
            "AND p.qc_flag IN ('1','2') "
            "LIMIT 500"
        ),
    },
]
"""
Fetch Argo float data for a region/time window using argopy and hand it
off to etl.load_dataset() for parsing + loading into Postgres.

Usage:
    python -m app.ingestion.fetch_argo --region indian_ocean --years 3

Keeping scope tight (region + years) is what makes this feasible to run
in a hackathon timeframe instead of ingesting the global fleet.
"""
import argparse
import datetime as dt

from argopy import DataFetcher

from app.ingestion.etl import load_dataset

REGIONS = {
    # lon_min, lon_max, lat_min, lat_max, depth_min, depth_max
    "indian_ocean": [20, 120, -40, 30, 0, 2000],
    "arabian_sea": [50, 78, 5, 25, 0, 2000],
    "bay_of_bengal": [78, 100, 5, 22, 0, 2000],
    "equatorial_indian_ocean": [40, 100, -5, 5, 0, 2000],
}


def fetch(region: str, years: int) -> None:
    if region not in REGIONS:
        raise ValueError(f"Unknown region '{region}'. Choose from {list(REGIONS)}")

    box = REGIONS[region][:4]
    depth_range = REGIONS[region][4:]
    end = dt.date.today()
    start = end - dt.timedelta(days=365 * years)

    print(f"Fetching Argo floats for {region}, {start} -> {end} ...")
    fetcher = DataFetcher(src="erddap", mode="standard").region(
        box + depth_range + [start.isoformat(), end.isoformat()]
    )
    ds = fetcher.to_xarray()
    print(f"Fetched {ds.dims.get('N_POINTS', 'unknown')} points. Loading into Postgres...")
    load_dataset(ds, region_label=_region_label(region))
    print("Done.")


def _region_label(region: str) -> str:
    return {
        "indian_ocean": "Indian Ocean",
        "arabian_sea": "Arabian Sea",
        "bay_of_bengal": "Bay of Bengal",
        "equatorial_indian_ocean": "Equatorial Indian Ocean",
    }.get(region, region)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--region", default="indian_ocean", choices=list(REGIONS))
    parser.add_argument("--years", type=int, default=2)
    args = parser.parse_args()
    fetch(args.region, args.years)
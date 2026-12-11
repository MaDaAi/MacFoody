"""Command line entry point: ``python -m macfoody_ingest --days 3``."""

from __future__ import annotations

import argparse
import json
import logging
import sys
from pathlib import Path

from .hours import sync_hours
from .station_hours import sync_station_hours
from .pipeline import sync


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Synchronize McMaster menus into data/")
    ap.add_argument("--data-dir", default=str(Path(__file__).resolve().parents[2] / "data"))
    ap.add_argument("--days", type=int, default=1, help="number of days starting today (max 7)")
    ap.add_argument(
        "--allow-future",
        action="store_true",
        help="sync dated pages beyond today. Off by default: as of Dec 2026 the source returns the "
        "same station menus for every date, so future days would duplicate today's menu.",
    )
    ap.add_argument("--no-labels", action="store_true", help="skip ingredient/allergen labels")
    ap.add_argument("--location", help="only sync one location slug (proof of concept)")
    ap.add_argument("--max-labels", type=int, help="cap label requests this run")
    ap.add_argument("--skip-hours", action="store_true", help="do not refresh operating hours")
    ap.add_argument("-v", "--verbose", action="store_true")
    args = ap.parse_args(argv)

    logging.basicConfig(level=logging.INFO if args.verbose else logging.WARNING,
                        format="%(levelname)s %(message)s")
    run = sync(
        Path(args.data_dir),
        days=max(1, min(args.days, 7)) if args.allow_future else 1,
        fetch_labels=not args.no_labels,
        location_filter=args.location,
        max_labels=args.max_labels,
    )
    if not args.skip_hours:
        try:
            run["hoursLocations"] = sync_hours(Path(args.data_dir))
        except Exception as exc:  # hours are optional; keep previous file
            logging.warning("hours sync failed: %s", exc)
            run["hoursLocations"] = 0
        try:
            run["stationSchedules"] = sync_station_hours(Path(args.data_dir))
        except Exception as exc:  # optional; keep previous file
            logging.warning("station hours sync failed: %s", exc)
            run["stationSchedules"] = 0
    summary = {k: run.get(k) for k in ("status", "offerings", "newFoods", "labelsFetched", "requests", "hoursLocations", "stationSchedules")}
    summary["errors"] = len(run["errors"])
    print(json.dumps(summary))
    return 0 if run["status"] != "failed" else 1


if __name__ == "__main__":
    sys.exit(main())

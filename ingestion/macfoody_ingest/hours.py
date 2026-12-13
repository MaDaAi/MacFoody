"""Operating hours from the official Hospitality Services "Open Now" widget.

The hospitality.mcmaster.ca/maceats/open-now/ page loads its hours grid from a
public LibCal JSON endpoint. We store it as ``data/hours.json`` with times
normalized to 24-hour ``HH:MM`` strings in America/Toronto local time.
"""

from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import httpx

from . import provenance

from .client import USER_AGENT

HOURS_URL = "https://hospitality-mcmaster.libcal.com/widget/hours/grid?iid=4258&format=json&weeks={weeks}&systemTime=0"
SOURCE_PAGE = "https://hospitality.mcmaster.ca/maceats/open-now/"

# LibCal location names -> MacFoody location slugs (matched on the prefix
# before any parenthesised building code).
LIBCAL_SLUGS = {
    "bar lounge": "bar-lounge-amh",
    "bistro @ mkr": "bistro-mkr",
    "bistro-2-go": "bistro-2-go",
    "booster juice": "booster-juice-musc",
    "caffeine the elements": "caffeine-the-elements",
    "café on bay": "cafe-on-bay",
    "cafe on bay": "cafe-on-bay",
    "café one": "cafe-one",
    "cafe one": "cafe-one",
    "centro": "centro",
    "chopped leaf": "chopped-leaf",
    "e-café": "e-cafe",
    "e-cafe": "e-cafe",
    "ecobean": "ecobean",
    "fireball café": "fireball-cafe",
    "fireball cafe": "fireball-cafe",
    "iahs café": "iahs-cafe",
    "iahs cafe": "iahs-cafe",
    "la piazza": "la-piazza",
    "lah": "lincoln-alexander-hall",
    "math café": "math-cafe",
    "math cafe": "math-cafe",
    "reactor café": "reactor-cafe",
    "reactor cafe": "reactor-cafe",
    "refuelling station": "refuelling-station",
    "second cup": "second-cup-pgcll",
    "starbucks": "starbucks-musc",
    "teriyaki experience": "teriyaki-experience",
    "the buttery": "the-buttery",
    "tim hortons": "tim-hortons-musc",
}


def to_24h(text: str) -> Optional[str]:
    """'7:30am' -> '07:30', '12pm' -> '12:00', '12am' -> '00:00'."""
    m = re.fullmatch(r"\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\s*", text.lower())
    if not m:
        return None
    h, mins, ap = int(m.group(1)), int(m.group(2) or 0), m.group(3)
    if not (1 <= h <= 12 and 0 <= mins < 60):
        return None
    if ap == "am":
        h = 0 if h == 12 else h
    else:
        h = 12 if h == 12 else h + 12
    return f"{h:02d}:{mins:02d}"


def libcal_slug(name: str) -> str:
    base = re.sub(r"\s*\(.*?\)\s*", "", name).strip().lower()
    return LIBCAL_SLUGS.get(base, re.sub(r"[^a-z0-9]+", "-", base).strip("-"))


def parse_hours(payload: dict) -> dict:
    locations = {}
    for loc in payload.get("locations", []):
        slug = libcal_slug(loc["name"])
        days = {}
        for week in loc.get("weeks", []):
            for _weekday, info in week.items():
                d = info.get("date")
                if not d:
                    continue
                t = info.get("times") or {}
                status = t.get("status")
                ranges = []
                for r in t.get("hours") or []:
                    start, end = to_24h(r.get("from", "")), to_24h(r.get("to", ""))
                    if start and end:
                        ranges.append({"open": start, "close": end})
                if status == "24hours":
                    ranges = [{"open": "00:00", "close": "24:00"}]
                days[d] = {
                    "status": status or "unknown",
                    "ranges": ranges,
                    "text": info.get("rendered"),
                    "note": (t.get("note") or None),
                }
        locations[slug] = {"libcalId": loc.get("lid"), "officialName": loc["name"], "days": days}
    return locations


def fetch_hours(
    weeks: int = 2, transport: Optional[httpx.BaseTransport] = None, evidence_out: Optional[list] = None
) -> dict:
    with httpx.Client(timeout=30, headers={"User-Agent": USER_AGENT}, transport=transport) as c:
        r = c.get(HOURS_URL.format(weeks=weeks))
        r.raise_for_status()
        if evidence_out is not None:
            evidence_out.append(provenance.evidence(r))
        return r.json()


def sync_hours(data_dir: Path, weeks: int = 2) -> int:
    from .pipeline import atomic_write_json

    proof: list[dict] = []
    locations = parse_hours(fetch_hours(weeks, evidence_out=proof))
    if not locations:
        raise RuntimeError("hours feed returned no locations; keeping previous hours.json")
    atomic_write_json(Path(data_dir) / "hours.json", {
        "schemaVersion": 1,
        "timezone": "America/Toronto",
        "sourceUrl": SOURCE_PAGE,
        "fetchedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "retrieval": {**proof[0], "runUrl": provenance.run_url()} if proof else None,
        "locations": locations,
    })
    return len(locations)

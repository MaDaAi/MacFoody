"""Station and sub-menu schedules from the official Hospitality Services menu pages.

Location pages such as /locations/our-locations/centrocommons-menu/ list
sub-menus with their own times, e.g. "Late Night Favourites — Monday - Friday |
8:00 pm - 11:00 pm" or "Weekend Favourites — Saturday - Sunday | 12:00 pm -
Close". The LibCal feed only has whole-location hours, so these are parsed
here and written to data/station-hours.json.

Times are America/Toronto. A close of ``None`` means "until the location closes".
Days use 0 = Sunday ... 6 = Saturday.
"""

from __future__ import annotations

import html as html_lib
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import httpx

from . import provenance

from .client import USER_AGENT
from .hours import to_24h

BASE = "https://hospitality.mcmaster.ca/locations/our-locations/"

# MacFoody location slug -> official menu page slug
PAGES = {
    "centro": "centrocommons-menu",
    "la-piazza": "la-piazza-menu",
    "bistro-mkr": "bistromkr-menu",
    "bistro-2-go": "bistro-2-go-menu",
    "iahs-cafe": "iahs-cafe-menu",
    "cafe-one": "cafe-one-menu",
    "reactor-cafe": "the-reactor-cafe-menu",
    "ecobean": "ecobean-menu",
    "e-cafe": "e-cafe-menu",
    "teriyaki-experience": "teriyaki-menu",
}

DAY_NAMES = {
    "sun": 0, "sunday": 0, "sundays": 0,
    "mon": 1, "monday": 1, "mondays": 1,
    "tue": 2, "tues": 2, "tuesday": 2, "tuesdays": 2,
    "wed": 3, "wednesday": 3, "wednesdays": 3,
    "thu": 4, "thur": 4, "thurs": 4, "thursday": 4, "thursdays": 4,
    "fri": 5, "friday": 5, "fridays": 5,
    "sat": 6, "saturday": 6, "saturdays": 6,
}
ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]

TIME = r"\d{1,2}(?::\d{2})?\s*(?:am|pm|a\.m\.|p\.m\.)"
RANGE_RE = re.compile(rf"({TIME})\s*-\s*({TIME}|close)", re.I)


def _norm_dashes(s: str) -> str:
    return re.sub(r"[‐-―�]", "-", s)


def _time(text: str) -> Optional[str]:
    t = text.lower().replace(".", "").replace(" ", "")
    return to_24h(t)


def parse_days(text: str) -> list[int]:
    """'Monday - Friday' -> [1..5]; 'Mondays & Wednesday' -> [1, 3]; no days -> every day."""
    t = _norm_dashes(text).lower()
    words = re.findall(r"[a-z]+", t)
    found = [DAY_NAMES[w] for w in words if w in DAY_NAMES]
    if not found:
        if re.search(r"\bweekends?\b", t):
            return [0, 6]
        if re.search(r"\bweekdays?\b", t):
            return [1, 2, 3, 4, 5]
        return ALL_DAYS
    m = re.search(r"([a-z]+)\s*-\s*([a-z]+)", t)
    if m and m.group(1) in DAY_NAMES and m.group(2) in DAY_NAMES:
        a, b = DAY_NAMES[m.group(1)], DAY_NAMES[m.group(2)]
        days = []
        d = a
        while True:
            days.append(d)
            if d == b:
                break
            d = (d + 1) % 7
        return sorted(set(days))
    return sorted(set(found))


def parse_schedule(text: str) -> Optional[dict]:
    """Parse one schedule phrase into {days, open, close, text}. None if no time range."""
    clean = re.sub(r"\s+", " ", _norm_dashes(html_lib.unescape(text))).strip()
    m = RANGE_RE.search(clean)
    if not m:
        return None
    open_ = _time(m.group(1))
    close = None if m.group(2).lower() == "close" else _time(m.group(2))
    if not open_ or (m.group(2).lower() != "close" and not close):
        return None
    days_part = clean[: m.start()]
    return {"days": parse_days(days_part), "open": open_, "close": close, "text": clean}


def _lines(page_html: str) -> list[str]:
    m = re.search(r"<main.*?</main>", page_html, re.S)
    s = m.group(0) if m else page_html
    s = re.sub(r"<(script|style|svg|nav|footer)[^>]*>.*?</\1>", "", s, flags=re.S)
    s = re.sub(r"<h([1-6])[^>]*>", lambda mm: f"\n@@H{mm.group(1)} ", s)
    text = html_lib.unescape(re.sub(r"<[^>]+>", "\n", s))
    return [re.sub(r"\s+", " ", _norm_dashes(l)).strip() for l in text.split("\n") if l.strip()]


def parse_station_page(page_html: str) -> list[dict]:
    """Sections with their own schedule on an official location menu page."""
    lines = _lines(page_html)
    sections: list[dict] = []
    heading: Optional[str] = None
    level = 0
    for i, line in enumerate(lines):
        if line.startswith("@@H"):
            level = int(line[3])
            heading = line[4:].strip().rstrip(":")
            continue
        if heading is None or len(line) > 220 or not RANGE_RE.search(line):
            continue
        if level <= 2 and heading.lower().endswith("menu"):
            # Page title line: either whole-location hours (skip; LibCal is the
            # source for those) or "Breakfast: ... | Lunch: Monday - Friday, ..."
            for part in line.split("|"):
                mm = re.match(r"\s*([A-Za-z][A-Za-z &']{2,30}):\s*(.+)$", part)
                label_words = re.findall(r"[a-z]+", mm.group(1).lower()) if mm else []
                if mm and any(w in DAY_NAMES or w in {"weekend", "weekends", "weekday", "weekdays", "daily", "hours", "regular"} for w in label_words):
                    continue  # whole-location hours like "Friday: 11 am - 6 pm" (LibCal covers these)
                if mm and RANGE_RE.search(mm.group(2)):
                    sched = parse_schedule(mm.group(2))
                    if sched:
                        sections.append({"name": mm.group(1).strip(), **sched})
            continue
        # Sub-heading followed by its schedule line (only the first one counts).
        if sections and sections[-1]["name"] == heading:
            continue
        prev_heading_idx = max(j for j in range(i) if lines[j].startswith("@@H"))
        if i - prev_heading_idx > 2:
            continue
        sched = parse_schedule(line.replace("|", " "))
        if sched:
            sections.append({"name": heading, **sched})
    return sections


def fetch_station_hours(transport: Optional[httpx.BaseTransport] = None) -> dict:
    out: dict = {}
    with httpx.Client(timeout=30, headers={"User-Agent": USER_AGENT}, follow_redirects=True, transport=transport) as c:
        for slug, page in PAGES.items():
            url = BASE + page + "/"
            try:
                r = c.get(url)
                r.raise_for_status()
            except httpx.HTTPError:
                continue
            sections = parse_station_page(r.text)
            if sections:
                out[slug] = {"sourceUrl": url, "retrieval": provenance.evidence(r), "sections": sections}
    return out


def sync_station_hours(data_dir: Path) -> int:
    from .pipeline import atomic_write_json

    locations = fetch_station_hours()
    if not locations:
        raise RuntimeError("no station schedules found; keeping previous station-hours.json")
    atomic_write_json(Path(data_dir) / "station-hours.json", {
        "schemaVersion": 1,
        "timezone": "America/Toronto",
        "fetchedAt": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "runUrl": provenance.run_url(),
        "locations": locations,
    })
    return sum(len(v["sections"]) for v in locations.values())

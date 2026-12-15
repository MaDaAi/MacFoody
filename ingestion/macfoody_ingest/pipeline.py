"""Menu synchronization pipeline.

Writes a static, versioned dataset into ``data/`` that the web app reads:

* ``data/menus/YYYY-MM-DD.json``  one file per menu date (daily offerings)
* ``data/foods.json``             permanent food catalogue with labels and
                                   price history (separate from daily menus)
* ``data/ingestion-runs.json``    recent run log for the admin dashboard

If fetching a date fails, the previously written file for that date is left
untouched, so the app keeps serving the last successful dataset.
"""

from __future__ import annotations

import json
import logging
import os
import tempfile
from dataclasses import asdict
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Optional
from zoneinfo import ZoneInfo

from . import parser, provenance
from .client import MenuClient, page_url
from .normalize import (
    canonical_allergens,
    canonical_tags,
    clean_name,
    food_id,
    location_slug,
    slugify,
)

UNIVERSITY = "mcmaster"
TORONTO = ZoneInfo("America/Toronto")
SCHEMA_VERSION = 1
LABEL_MAX_AGE_DAYS = 14

log = logging.getLogger(__name__)


def now_utc_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def today_toronto() -> date:
    return datetime.now(TORONTO).date()


def atomic_write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=".tmp-", suffix=".json")
    with os.fdopen(fd, "w", encoding="utf-8") as fh:
        json.dump(payload, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write("\n")
    os.replace(tmp, path)


def load_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    with path.open(encoding="utf-8") as fh:
        return json.load(fh)


def build_offering(
    item: parser.ReportItem, station: parser.StationMenu, menu_date: date, source: str, fetched_at: str
) -> dict:
    loc = location_slug(station.location)
    name = clean_name(item.name)
    return {
        "foodId": food_id(UNIVERSITY, loc, name, item.serving_unit),
        "name": name,
        "date": menu_date.isoformat(),
        "locationSlug": loc,
        "locationName": station.location,
        "station": clean_name(station.station),
        "stationSlug": slugify(station.station),
        "course": item.course,
        "servingUnit": item.serving_unit,
        "priceCents": item.price_cents,
        "nutrition": item.nutrition,
        "nutritionBasis": "per_serving",
        "menuId": item.menu_id,
        "lineId": item.line_id,
        "sourceUrl": source,
        "fetchedAt": fetched_at,
    }


def merge_label(food: dict, label: parser.LabelInfo, fetched_at: str) -> None:
    raw_allergens = [a for a in label.allergens if a.strip().lower() != "none"]
    declared_none = bool(label.allergens) and not raw_allergens
    allergens, unknown_allergens = canonical_allergens(raw_allergens)
    tags, unknown_tags = canonical_tags([t for t in label.tags if t.strip().lower() != "none"])
    food["label"] = {
        "status": "official",
        # True only when the official label explicitly says "None".
        # An empty allergen list without this flag means "not declared" (unknown).
        "allergensDeclaredNone": declared_none,
        "servingText": label.serving_text,
        "ingredients": label.ingredients,
        "allergens": allergens,
        "rawAllergens": label.allergens,
        "unrecognizedAllergens": unknown_allergens,
        "dietaryTags": tags,
        "rawTags": label.tags,
        "unrecognizedTags": unknown_tags,
        "fetchedAt": fetched_at,
    }


def update_catalogue(foods: dict, offering: dict) -> tuple[dict, bool]:
    """Upsert the permanent food record for an offering. Returns (record, is_new)."""
    fid = offering["foodId"]
    rec = foods.get(fid)
    is_new = rec is None
    if rec is None:
        rec = {
            "id": fid,
            "name": offering["name"],
            "locationSlug": offering["locationSlug"],
            "servingUnit": offering["servingUnit"],
            "firstSeen": offering["date"],
            "lastSeen": offering["date"],
            "stations": [],
            "priceHistory": [],
            "label": None,
        }
        foods[fid] = rec
    rec["firstSeen"] = min(rec["firstSeen"], offering["date"])
    rec["lastSeen"] = max(rec["lastSeen"], offering["date"])
    rec["latestNutrition"] = offering["nutrition"]
    if offering["station"] not in rec["stations"]:
        rec["stations"].append(offering["station"])
    price = offering["priceCents"]
    hist = rec["priceHistory"]
    if price is not None and (not hist or hist[-1]["priceCents"] != price):
        # Only record a new point when the price actually changes.
        if not hist or hist[-1]["date"] <= offering["date"]:
            hist.append({"date": offering["date"], "priceCents": price})
    return rec, is_new


def label_is_fresh(rec: dict, today: date) -> bool:
    label = rec.get("label")
    if not label or label.get("status") != "official":
        return False
    fetched = datetime.fromisoformat(label["fetchedAt"]).date()
    return (today - fetched).days < LABEL_MAX_AGE_DAYS


def retrieval_record(fetched_at: str, src: str, page: Any, page_evidence: Optional[dict], others: list[dict]) -> dict:
    """What we can show to prove a menu file is a real pull from the official site."""
    reports = [e for e in others if "/GetReport/" in e["url"]]
    labels = [e for e in others if "/GetLabel/" in e["url"]]
    return {
        "fetchedAt": fetched_at,
        "sourceUrl": src,
        "finalUrl": page_evidence["url"] if page_evidence else None,
        "httpStatus": page_evidence["status"] if page_evidence else None,
        "serverDate": page_evidence["serverDate"] if page_evidence else None,
        "pageBytes": page_evidence["bytes"] if page_evidence else None,
        "pageSha256": page_evidence["sha256"] if page_evidence else None,
        "sourceMenuDate": page.menu_date.isoformat() if getattr(page, "menu_date", None) else None,
        "stationReports": len(reports),
        "stationReportsSha256": provenance.combined_sha256(reports),
        "labelsFetched": len(labels),
        "runUrl": provenance.run_url(),
    }


def sync(
    data_dir: Path,
    days: int = 1,
    fetch_labels: bool = True,
    client: Optional[MenuClient] = None,
    location_filter: Optional[str] = None,
    max_labels: Optional[int] = None,
) -> dict:
    """Synchronize ``days`` menu days starting today (America/Toronto)."""
    data_dir = Path(data_dir)
    foods_path = data_dir / "foods.json"
    runs_path = data_dir / "ingestion-runs.json"
    foods_doc = load_json(foods_path, {"schemaVersion": SCHEMA_VERSION, "foods": {}})
    foods: dict = foods_doc["foods"]
    owns_client = client is None
    client = client or MenuClient()

    run: dict[str, Any] = {
        "startedAt": now_utc_iso(),
        "status": "running",
        "dates": [],
        "errors": [],
        "newFoods": 0,
        "offerings": 0,
        "labelsFetched": 0,
        "requests": 0,
        "runUrl": provenance.run_url(),
    }
    today = today_toronto()
    labels_done = 0
    try:
        for offset in range(days):
            d = today + timedelta(days=offset)
            ymd = d.strftime("%Y%m%d")
            src = page_url(None if offset == 0 else ymd)
            fetched_at = now_utc_iso()
            first_response = len(client.responses)
            try:
                page = parser.parse_menu_page(client.menu_page(None if offset == 0 else ymd))
                page_evidence = client.responses[first_response] if len(client.responses) > first_response else None
                if page.menu_date and page.menu_date != d:
                    raise parser.SourceStructureError(
                        f"requested {d} but page shows {page.menu_date}")
                offerings: list[dict] = []
                station_errors: list[str] = []
                for st in page.stations:
                    if location_filter and location_slug(st.location) != location_filter:
                        continue
                    try:
                        items = parser.parse_report(client.report(st.menu_id))
                    except Exception as exc:  # keep going; record the failure
                        station_errors.append(f"{st.location}/{st.station}: {exc}")
                        continue
                    for it in items:
                        off = build_offering(it, st, d, src, fetched_at)
                        rec, is_new = update_catalogue(foods, off)
                        run["newFoods"] += int(is_new)
                        if fetch_labels and not label_is_fresh(rec, today) and (
                            max_labels is None or labels_done < max_labels
                        ):
                            try:
                                merge_label(rec, parser.parse_label(client.label(it.menu_id, it.line_id)), now_utc_iso())
                                labels_done += 1
                            except Exception as exc:
                                station_errors.append(f"label {off['name']}: {exc}")
                        offerings.append(off)
                if not offerings and station_errors:
                    raise RuntimeError("all stations failed: " + "; ".join(station_errors[:3]))
                menu_doc = {
                    "schemaVersion": SCHEMA_VERSION,
                    "university": UNIVERSITY,
                    "date": d.isoformat(),
                    "timezone": "America/Toronto",
                    "fetchedAt": fetched_at,
                    "sourceUrl": src,
                    "retrieval": retrieval_record(
                        fetched_at, src, page, page_evidence, client.responses[first_response + 1:]
                    ),
                    "stations": [asdict(s) | {"locationSlug": location_slug(s.location)} for s in page.stations],
                    "allergenOptions": page.allergen_options,
                    "tagOptions": page.tag_options,
                    "offerings": offerings,
                }
                atomic_write_json(data_dir / "menus" / f"{d.isoformat()}.json", menu_doc)
                run["offerings"] += len(offerings)
                run["dates"].append({"date": d.isoformat(), "offerings": len(offerings), "status": "ok"})
                run["errors"].extend(station_errors)
            except Exception as exc:
                log.exception("date %s failed", d)
                run["dates"].append({"date": d.isoformat(), "status": "failed", "error": str(exc)})
                run["errors"].append(f"{d}: {exc}")
        foods_doc["updatedAt"] = now_utc_iso()
        atomic_write_json(foods_path, foods_doc)
        ok = any(x["status"] == "ok" for x in run["dates"])
        run["status"] = "success" if ok and not run["errors"] else ("partial" if ok else "failed")
    finally:
        run["labelsFetched"] = labels_done
        run["requests"] = client.request_count
        run["finishedAt"] = now_utc_iso()
        if owns_client:
            client.close()
        runs = load_json(runs_path, {"runs": []})
        runs["runs"] = recent_runs([run] + runs["runs"], keep_hours=RUN_LOG_HOURS)
        atomic_write_json(runs_path, runs)
        prune_old_menus(data_dir / "menus", keep_days=14)
    return run


RUN_LOG_HOURS = 48


def recent_runs(runs: list[dict[str, Any]], keep_hours: int, now: datetime | None = None) -> list[dict[str, Any]]:
    """Runs started in the last ``keep_hours`` (newest first); always keeps the newest run."""
    cutoff = (now or datetime.now(timezone.utc)) - timedelta(hours=keep_hours)
    kept = []
    for i, r in enumerate(runs):
        try:
            started = datetime.fromisoformat(str(r.get("startedAt", "")).replace("Z", "+00:00"))
        except ValueError:
            started = None
        if i == 0 or (started is not None and started >= cutoff):
            kept.append(r)
    return kept[:60]


def prune_old_menus(menus_dir: Path, keep_days: int) -> None:
    """Keep the repository small: drop daily menu files older than keep_days.

    Long-term history (first/last seen, price history) lives in foods.json.
    """
    if not menus_dir.exists():
        return
    cutoff = today_toronto() - timedelta(days=keep_days)
    for f in menus_dir.glob("*.json"):
        try:
            if date.fromisoformat(f.stem) < cutoff:
                f.unlink()
        except ValueError:
            continue

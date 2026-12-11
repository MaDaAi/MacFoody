"""Parsers for the public McMaster MacNutrition "Service Menu Report" pages.

The site is an ASP.NET MVC + DevExpress application. The landing page embeds the
list of locations and station menus (each with a GUID) inside a base64-encoded
DevExpress state object. Each station menu's items are returned as an HTML
fragment by ``POST /Nutrition/ServiceMenuReport/GetReport/{menuId}`` and each
item's ingredients / allergens / dietary tags by
``POST /Nutrition/ServiceMenuReport/GetLabel/{menuId}/{lineId}``.

Every function here is pure (HTML in, plain data out) so it can be tested
against local fixtures without touching the live website.
"""

from __future__ import annotations

import base64
import html as html_lib
import re
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import Optional

from bs4 import BeautifulSoup

GUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)

# Column headers on the report -> normalized nutrient keys.
NUTRIENT_COLUMNS = {
    "calories": "calories",
    "fat (g)": "fat_g",
    "saturated fat (g)": "saturated_fat_g",
    "trans fat (g)": "trans_fat_g",
    "cholesterol (mg)": "cholesterol_mg",
    "sodium (mg)": "sodium_mg",
    "carbohydrate (g)": "carbohydrate_g",
    "total fibre (g)": "fibre_g",
    "fibre (g)": "fibre_g",
    "sugars (g)": "sugar_g",
    "protein (g)": "protein_g",
    "vitamin c (mg)": "vitamin_c_mg",
    "calcium (mg)": "calcium_mg",
    "iron (mg)": "iron_mg",
    "vitamin a (re)": "vitamin_a_re",
    "potassium (mg)": "potassium_mg",
}

# Allergens and tags offered by the official filter dialog.
OFFICIAL_ALLERGENS = [
    "Sesame", "Soy", "Peanuts", "Mustard", "Milk", "Wheat",
    "Fish", "Egg", "Nuts", "Gluten", "Shellfish", "Sulphites",
]
OFFICIAL_TAGS = ["Gluten Free", "Vegetarian", "Vegan", "Halal"]


@dataclass
class StationMenu:
    menu_id: str
    location: str
    station: str


@dataclass
class MenuPage:
    menu_date: Optional[date]
    upcoming_dates: list[date]
    stations: list[StationMenu]
    allergen_options: list[str]
    tag_options: list[str]


@dataclass
class ReportItem:
    name: str
    menu_id: str
    line_id: str
    course: Optional[str]
    serving_unit: Optional[str]
    price_cents: Optional[int]
    nutrition: dict[str, Optional[float]] = field(default_factory=dict)


@dataclass
class LabelInfo:
    serving_text: Optional[str]
    ingredients: Optional[str]
    allergens: list[str]
    tags: list[str]


class SourceStructureError(Exception):
    """Raised when the official page no longer looks like we expect."""


# ---------------------------------------------------------------------------
# Number helpers
# ---------------------------------------------------------------------------

def parse_number(text: Optional[str]) -> Optional[float]:
    """Parse '1,161' / '41.03' / '' / 'N/A' into a float or None. Never guesses."""
    if text is None:
        return None
    cleaned = text.strip().replace(",", "").replace("$", "")
    if cleaned in {"", "-", "--", "N/A", "n/a", "NA"}:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def parse_price_cents(text: Optional[str]) -> Optional[int]:
    """Convert a dollar string to integer cents without float rounding drift."""
    if text is None:
        return None
    cleaned = text.strip().replace(",", "").replace("$", "")
    m = re.fullmatch(r"(\d+)(?:\.(\d{1,2}))?", cleaned)
    if not m:
        return None
    dollars = int(m.group(1))
    cents = int((m.group(2) or "0").ljust(2, "0"))
    total = dollars * 100 + cents
    # A listed price of 0.00 on this site means "no price published".
    return total if total > 0 else None


# ---------------------------------------------------------------------------
# Landing page
# ---------------------------------------------------------------------------

def _read_varint(buf: bytes, pos: int) -> tuple[int, int]:
    result = shift = 0
    while True:
        b = buf[pos]
        pos += 1
        result |= (b & 0x7F) << shift
        if not b & 0x80:
            return result, pos
        shift += 7


_GUID_ENTRY_RE = re.compile(
    rb"\x02\x24([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\x02")


def guid_name_pairs_from_blob(items_info_b64: str) -> list[tuple[str, str]]:
    """Find every ``<guid><name>`` entry directly in the raw state bytes."""
    buf = base64.b64decode(items_info_b64)
    pairs = []
    for m in _GUID_ENTRY_RE.finditer(buf):
        length, start = _read_varint(buf, m.end())
        name = buf[start:start + length].decode("utf-8", errors="replace")
        pairs.append((m.group(1).decode().lower(), name.strip()))
    return pairs


def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", html_lib.unescape(s)).strip().lower()


def parse_menu_page(page_html: str) -> MenuPage:
    m = re.search(r"'navUnits'.*?'itemsInfo':'([A-Za-z0-9+/=]+)'", page_html, re.S)
    if not m:
        raise SourceStructureError("navUnits itemsInfo not found on menu page")
    pairs = guid_name_pairs_from_blob(m.group(1))

    soup = BeautifulSoup(page_html, "html.parser")
    nav = soup.find(id="navUnits")
    if nav is None:
        raise SourceStructureError("navUnits element missing")
    hierarchy: list[tuple[str, str]] = []
    for group in nav.select("li.dxnb-gr"):
        header = group.select_one(".dxnb-ghtext")
        if header is None:
            continue
        loc = header.get_text(strip=True)
        for item in group.select("li.dxnb-item .dx-vam"):
            hierarchy.append((loc, item.get_text(strip=True)))

    if len(hierarchy) != len(pairs):
        raise SourceStructureError(
            f"station count mismatch: {len(hierarchy)} rendered vs {len(pairs)} identifiers")
    stations: list[StationMenu] = []
    for (loc, name), (guid, state_name) in zip(hierarchy, pairs):
        if _norm(name) != _norm(state_name):
            raise SourceStructureError(f"station name mismatch: {name!r} vs {state_name!r}")
        stations.append(StationMenu(guid, loc, name))
    if not stations:
        raise SourceStructureError("no station menus found")

    menu_date: Optional[date] = None
    for h2 in soup.find_all("h2"):
        try:
            menu_date = datetime.strptime(h2.get_text(strip=True), "%A, %B %d, %Y").date()
            break
        except ValueError:
            continue

    upcoming = sorted({
        datetime.strptime(d, "%Y%m%d").date()
        for d in re.findall(r"GetDate\?dt=(\d{8})", page_html)
    })

    def checkbox_items(control: str) -> list[str]:
        mm = re.search(rf"'{control}'.*?'items':\[(.*?)\]\}}\);", page_html, re.S)
        if not mm:
            return []
        return [html_lib.unescape(x) for x in re.findall(r"\['([^']+)','", mm.group(1))]

    return MenuPage(
        menu_date=menu_date,
        upcoming_dates=upcoming,
        stations=stations,
        allergen_options=checkbox_items("chkAllergens") or OFFICIAL_ALLERGENS,
        tag_options=checkbox_items("chkTags") or OFFICIAL_TAGS,
    )


# ---------------------------------------------------------------------------
# Station report fragment
# ---------------------------------------------------------------------------

_CLICK_RE = re.compile(r"MenuItemClick\(this,'(.*?)','([0-9a-fA-F-]{36})','([0-9a-fA-F-]{36})'\)", re.S)


def _header_key(text: str) -> Optional[str]:
    t = re.sub(r"\s+", " ", text).strip().lower().replace("}", ")")
    return NUTRIENT_COLUMNS.get(t)


def parse_report(fragment_html: str) -> list[ReportItem]:
    soup = BeautifulSoup(fragment_html, "html.parser")
    table = soup.select_one("div.nutritionReport table")
    if table is None:
        # An empty station returns no table; that's legitimate.
        if "nutritionReport" not in fragment_html and fragment_html.strip():
            text = soup.get_text(" ", strip=True).lower()
            if "no " in text or not text:
                return []
        return []

    rows = table.find_all("tr")
    if not rows:
        return []
    headers = [th.get_text(" ", strip=True) for th in rows[0].find_all("th")]
    if not headers or headers[0].lower() != "menu item":
        raise SourceStructureError(f"unexpected report header: {headers[:3]}")

    # Map column index -> field
    col_fields: list[Optional[str]] = []
    for h in headers:
        hl = h.lower()
        if hl == "menu item":
            col_fields.append("name")
        elif hl == "serving size":
            col_fields.append("serving")
        elif hl == "price":
            col_fields.append("price")
        else:
            col_fields.append(_header_key(h))

    items: list[ReportItem] = []
    course: Optional[str] = None
    for tr in rows[1:]:
        tds = tr.find_all("td")
        if len(tds) == 1 and "courseHeader" in (tds[0].get("class") or []):
            course = tds[0].get_text(" ", strip=True) or None
            continue
        if not tds or "description" not in (tds[0].get("class") or []):
            continue
        onclick = tds[0].get("onclick", "")
        m = _CLICK_RE.search(onclick)
        if not m:
            raise SourceStructureError("menu item without MenuItemClick identifiers")
        name = re.sub(r"\s+", " ", tds[0].get_text(" ", strip=True))
        nutrition: dict[str, Optional[float]] = {}
        serving_unit = None
        price_cents = None
        for idx, td in enumerate(tds):
            if idx >= len(col_fields):
                break
            key = col_fields[idx]
            val = td.get_text(" ", strip=True)
            if key == "serving":
                serving_unit = val or None
            elif key == "price":
                price_cents = parse_price_cents(val)
            elif key and key != "name":
                nutrition[key] = parse_number(val)
        items.append(ReportItem(
            name=name,
            menu_id=m.group(2).lower(),
            line_id=m.group(3).lower(),
            course=course,
            serving_unit=serving_unit,
            price_cents=price_cents,
            nutrition=nutrition,
        ))
    return items


# ---------------------------------------------------------------------------
# Nutrition label fragment
# ---------------------------------------------------------------------------

def _split_list(text: Optional[str]) -> list[str]:
    if not text:
        return []
    return [p.strip() for p in text.split(",") if p.strip()]


def parse_label(fragment_html: str) -> LabelInfo:
    soup = BeautifulSoup(fragment_html, "html.parser")
    text = soup.get_text("\n", strip=True)
    lines = [l.strip() for l in text.split("\n") if l.strip()]

    def after(label: str) -> Optional[str]:
        for i, line in enumerate(lines):
            if line.rstrip(":").lower() == label.lower():
                nxt = lines[i + 1] if i + 1 < len(lines) else None
                if nxt and nxt.rstrip(":").lower() in {"allergens", "tags", "ingredients"}:
                    return None
                return nxt
            if line.lower().startswith(label.lower() + ":") and len(line) > len(label) + 1:
                return line[len(label) + 1:].strip() or None
        return None

    serving = None
    for line in lines:
        if line.lower().startswith("per "):
            serving = line[4:].strip()
            break

    return LabelInfo(
        serving_text=serving,
        ingredients=after("Ingredients"),
        allergens=_split_list(after("Allergens")),
        tags=_split_list(after("Tags")),
    )

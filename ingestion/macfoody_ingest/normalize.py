"""Normalization helpers: stable identifiers, slugs and name clean-up."""

from __future__ import annotations

import hashlib
import re
import unicodedata
from typing import Optional

# Official MacNutrition location names -> MacFoody location slugs.
LOCATION_SLUGS = {
    "bistro 2 go": "bistro-2-go",
    "café one": "cafe-one",
    "cafe one": "cafe-one",
    "centro": "centro",
    "eco bean - mumc": "ecobean",
    "iahs café": "iahs-cafe",
    "iahs cafe": "iahs-cafe",
    "la piazza": "la-piazza",
    "lincoln alexander hall": "lincoln-alexander-hall",
    "reactor café and lounge": "reactor-cafe",
    "reactor cafe and lounge": "reactor-cafe",
    "the bistro @ mkr": "bistro-mkr",
}

# Allergen names from the source -> canonical keys used across the app.
ALLERGEN_KEYS = {
    "sesame": "sesame",
    "soy": "soy",
    "peanuts": "peanuts",
    "peanut": "peanuts",
    "mustard": "mustard",
    "milk": "milk",
    "wheat": "wheat",
    "fish": "fish",
    "egg": "eggs",
    "eggs": "eggs",
    "nuts": "tree_nuts",
    "tree nuts": "tree_nuts",
    "gluten": "gluten",
    "shellfish": "shellfish",
    "sulphites": "sulphites",
    "sulfites": "sulphites",
}

TAG_KEYS = {
    "gluten free": "gluten_free",
    "vegetarian": "vegetarian",
    "vegan": "vegan",
    "halal": "halal",
    "kosher": "kosher",
}


def slugify(text: str) -> str:
    text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode()
    text = text.lower().replace("&", " and ").replace("@", " at ")
    text = re.sub(r"[^a-z0-9]+", "-", text).strip("-")
    return text or "item"


def clean_name(name: str) -> str:
    """Collapse whitespace and fix obvious casing issues without changing meaning."""
    name = re.sub(r"\s+", " ", name).strip()
    if name.isupper() and len(name) > 3:
        name = name.title()
    return name


def location_slug(official_name: str) -> str:
    key = re.sub(r"\s+", " ", official_name).strip().lower()
    return LOCATION_SLUGS.get(key, slugify(official_name))


def name_key(name: str) -> str:
    """Key used to match the same dish across days (case/spacing-insensitive)."""
    return re.sub(r"[^a-z0-9]+", " ", clean_name(name).lower()).strip()


def food_id(university: str, loc_slug: str, name: str, serving_unit: Optional[str]) -> str:
    """Stable identifier for a recurring dish at a location.

    Station names rotate frequently, so they are deliberately excluded. The
    serving unit is included so that variants (e.g. 'Small' vs 'Large') stay
    separate records.
    """
    unit = (serving_unit or "").strip().lower()
    digest = hashlib.sha1(f"{university}|{loc_slug}|{name_key(name)}|{unit}".encode()).hexdigest()[:8]
    return f"{loc_slug}-{slugify(name)[:60]}-{digest}"


def canonical_allergens(values: list[str]) -> tuple[list[str], list[str]]:
    """Return (known canonical keys, unrecognized raw values)."""
    known, unknown = [], []
    for v in values:
        k = ALLERGEN_KEYS.get(v.strip().lower())
        (known if k else unknown).append(k or v.strip())
    return sorted(set(known)), unknown


def canonical_tags(values: list[str]) -> tuple[list[str], list[str]]:
    known, unknown = [], []
    for v in values:
        k = TAG_KEYS.get(v.strip().lower())
        (known if k else unknown).append(k or v.strip())
    return sorted(set(known)), unknown

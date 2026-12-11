from datetime import date
from pathlib import Path

import pytest

from macfoody_ingest import parser

FIX = Path(__file__).parent / "fixtures"


def read(name: str) -> str:
    return (FIX / name).read_text(encoding="utf-8")


# --- landing page --------------------------------------------------------

def test_menu_page_locations_and_stations():
    page = parser.parse_menu_page(read("today.html"))
    assert page.menu_date == date(2026, 12, 10)
    assert len(page.stations) == 47
    locations = {s.location for s in page.stations}
    assert {"Centro", "La Piazza", "Bistro 2 Go", "The Bistro @ MKR"} <= locations
    steeltown = [s for s in page.stations if s.station == "Steeltown Grill"]
    assert steeltown[0].location == "Centro"
    assert steeltown[0].menu_id == "b653cb4c-ddce-4c31-9a35-5b8c892d8ef2"


def test_menu_page_future_dates_and_filters():
    page = parser.parse_menu_page(read("today.html"))
    assert page.upcoming_dates[0] == date(2026, 12, 11)
    assert len(page.upcoming_dates) == 6
    assert "Sulphites" in page.allergen_options and len(page.allergen_options) == 12
    assert page.tag_options == ["Gluten Free", "Vegetarian", "Vegan", "Halal"]


def test_changed_source_structure_is_detected():
    with pytest.raises(parser.SourceStructureError):
        parser.parse_menu_page("<html><body>maintenance</body></html>")


def test_station_mismatch_is_detected():
    src = read("today.html")
    nav = src.index('id="navUnits"')
    html = src[:nav] + src[nav:].replace(">Steeltown Grill<", ">Renamed Grill<", 1)
    with pytest.raises(parser.SourceStructureError):
        parser.parse_menu_page(html)


# --- report --------------------------------------------------------------

def test_report_items_prices_and_nutrition():
    items = parser.parse_report(read("report_centro_steeltown.html"))
    assert len(items) == 31
    burrito = next(i for i in items if i.name == "Centro Plant Based Breakfast Burrito")
    assert burrito.price_cents == 879
    assert burrito.serving_unit == "portion"
    assert burrito.course == "Breakfast"
    assert burrito.nutrition["calories"] == 773
    assert burrito.nutrition["sodium_mg"] == 1161  # thousands separator handled
    assert burrito.nutrition["protein_g"] == pytest.approx(24.90)
    assert burrito.nutrition["saturated_fat_g"] == pytest.approx(12.746)
    assert burrito.line_id == "01738299-29a6-4a6e-88c8-699a963263fb"


def test_report_courses_assigned():
    items = parser.parse_report(read("report_centro_steeltown.html"))
    assert {i.course for i in items} >= {"Breakfast"}
    assert all(i.course for i in items)


def test_empty_report_returns_no_items():
    assert parser.parse_report("") == []
    assert parser.parse_report("<div>No items</div>") == []


def test_unexpected_report_header_raises():
    bad = '<div class="nutritionReport"><table><tr><th>Dish</th></tr></table></div>'
    with pytest.raises(parser.SourceStructureError):
        parser.parse_report(bad)


def test_missing_values_are_null_not_zero():
    frag = read("report_centro_steeltown.html").replace(
        '<td class="nutCellOdd">773</td>', '<td class="nutCellOdd"></td>', 1)
    frag = frag.replace('<td align="center" class="itemPrice">8.79</td>',
                        '<td align="center" class="itemPrice"></td>', 1)
    burrito = next(i for i in parser.parse_report(frag) if "Burrito" in i.name)
    assert burrito.nutrition["calories"] is None
    assert burrito.price_cents is None


# --- label ---------------------------------------------------------------

def test_label_ingredients_allergens_tags():
    label = parser.parse_label(read("label_burrito.html"))
    assert label.allergens == ["Gluten", "Soy", "Wheat"]
    assert label.tags == ["Vegetarian", "Vegan"]
    assert label.ingredients.startswith("12-inch Flour Tortilla")


def test_label_without_allergens():
    label = parser.parse_label("<div>Ingredients:</div><div>Water</div>")
    assert label.allergens == [] and label.tags == []
    assert label.ingredients == "Water"


# --- number helpers --------------------------------------------------------

@pytest.mark.parametrize("text,cents", [
    ("8.99", 899), ("12", 1200), ("$1,234.5", 123450), ("0.00", None), ("", None), ("abc", None), (None, None),
])
def test_price_parsing(text, cents):
    assert parser.parse_price_cents(text) == cents


@pytest.mark.parametrize("text,val", [("1,161", 1161.0), ("0.0", 0.0), ("N/A", None), ("", None)])
def test_number_parsing(text, val):
    assert parser.parse_number(text) == val

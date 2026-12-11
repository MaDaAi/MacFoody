from pathlib import Path

import pytest

from macfoody_ingest.station_hours import parse_days, parse_schedule, parse_station_page

FIX = Path(__file__).parent / "fixtures"


def page(name):
    return (FIX / f"hosp_{name}.html").read_text(encoding="utf-8", errors="replace")


def by_name(sections):
    return {s["name"]: s for s in sections}


def test_centro_sub_menus():
    s = by_name(parse_station_page(page("centro")))
    assert (s["Late Night Favourites"]["days"], s["Late Night Favourites"]["open"], s["Late Night Favourites"]["close"]) == ([1, 2, 3, 4, 5], "20:00", "23:00")
    assert (s["Weekend Favourites"]["days"], s["Weekend Favourites"]["open"], s["Weekend Favourites"]["close"]) == ([0, 6], "12:00", None)
    assert s["Brunch"]["close"] == "14:30"
    assert s["Smash House Burgers"]["days"] == [1, 3]
    assert s["Fried Chicken House"]["days"] == [2]
    assert s["Perogie House"]["days"] == [4]


def test_la_piazza_breakfast_and_mkr_meals():
    assert by_name(parse_station_page(page("la_piazza")))["Breakfast"]["days"] == [1, 2, 3, 4, 5]
    mkr = by_name(parse_station_page(page("bistro_mkr")))
    assert (mkr["Lunch"]["days"], mkr["Lunch"]["open"], mkr["Lunch"]["close"]) == ([1, 2, 3, 4, 5], "11:00", "15:00")
    assert mkr["Dinner"]["days"] == [0, 1, 2, 3, 4]


def test_top_level_section_heading():
    b2g = by_name(parse_station_page(page("bistro_2_go")))
    assert (b2g["BREAKFAST"]["open"], b2g["BREAKFAST"]["close"]) == ("08:00", "11:00")


@pytest.mark.parametrize("text,days", [
    ("Monday - Friday", [1, 2, 3, 4, 5]),
    ("Saturday - Sunday", [0, 6]),
    ("Friday - Monday", [0, 1, 5, 6]),
    ("Only available Mondays & Wednesday", [1, 3]),
    ("Tuesdays", [2]),
    ("Weekends", [0, 6]),
    ("Available from", [0, 1, 2, 3, 4, 5, 6]),
])
def test_parse_days(text, days):
    assert parse_days(text) == days


def test_parse_schedule_rejects_text_without_times():
    assert parse_schedule("Monday - Friday") is None
    assert parse_schedule("8:00 pm - Close")["close"] is None


def test_location_hours_lines_are_not_stations():
    html = "<main><h2>Teriyaki Menu</h2><p>Monday - Thursday: 11:00 am - 8:00 pm | Friday: 11:00 am - 6:00 pm</p></main>"
    assert parse_station_page(html) == []

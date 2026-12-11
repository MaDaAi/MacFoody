import json
from pathlib import Path

import pytest

from macfoody_ingest import hours

FIX = Path(__file__).parent / "fixtures" / "libcal_hours.json"


@pytest.mark.parametrize("text,out", [
    ("7:30am", "07:30"), ("12pm", "12:00"), ("12am", "00:00"), ("11pm", "23:00"),
    ("8:30 pm", "20:30"), ("25pm", None), ("noon", None),
])
def test_to_24h(text, out):
    assert hours.to_24h(text) == out


def test_parse_official_hours_fixture():
    data = hours.parse_hours(json.loads(FIX.read_text(encoding="utf-8")))
    assert len(data) == 23
    centro = data["centro"]["days"]["2026-12-10"]
    assert centro["ranges"] == [{"open": "07:00", "close": "23:00"}]
    mkr = data["bistro-mkr"]["days"]["2026-12-10"]
    assert len(mkr["ranges"]) == 2  # split service
    assert data["fireball-cafe"]["days"]["2026-12-10"]["ranges"] == [{"open": "00:00", "close": "24:00"}]
    assert data["math-cafe"]["days"]["2026-12-10"]["status"] == "closed"
    assert data["lincoln-alexander-hall"]["officialName"] == "LAH"

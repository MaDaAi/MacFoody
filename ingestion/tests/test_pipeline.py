import json
from pathlib import Path

import httpx
import pytest

from macfoody_ingest import normalize, pipeline
from macfoody_ingest.client import FetchError, MenuClient

FIX = Path(__file__).parent / "fixtures"
TODAY = (FIX / "today.html").read_text(encoding="utf-8")
REPORT = (FIX / "report_centro_steeltown.html").read_text(encoding="utf-8")
LABEL = (FIX / "label_burrito.html").read_text(encoding="utf-8")
STEELTOWN = "b653cb4c-ddce-4c31-9a35-5b8c892d8ef2"


def fake_site(fail_today: bool = False, fail_reports: bool = False):
    calls = {"n": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        path = request.url.path
        if path.endswith("/Today"):
            return httpx.Response(503 if fail_today else 200, text=TODAY, headers={"Date": "Thu, 10 Dec 2026 05:07:12 GMT"})
        if "/GetReport/" in path:
            if fail_reports:
                return httpx.Response(500)
            # Only the Steeltown fixture has items; other stations are empty.
            return httpx.Response(200, text=REPORT if path.endswith(STEELTOWN) else "")
        if "/GetLabel/" in path:
            return httpx.Response(200, text=LABEL)
        return httpx.Response(404)

    return httpx.MockTransport(handler), calls


def make_client(transport):
    return MenuClient(transport=transport, min_interval=0, max_retries=2, sleep=lambda s: None)


@pytest.fixture
def frozen_today(monkeypatch):
    from datetime import date
    monkeypatch.setattr(pipeline, "today_toronto", lambda: date(2026, 12, 10))


def test_sync_writes_menu_and_catalogue(tmp_path, frozen_today):
    transport, _ = fake_site()
    run = pipeline.sync(tmp_path, days=1, client=make_client(transport))
    assert run["status"] == "success"
    menu = json.loads((tmp_path / "menus" / "2026-12-10.json").read_text(encoding="utf-8"))
    assert menu["timezone"] == "America/Toronto"
    assert len(menu["offerings"]) == 31
    foods = json.loads((tmp_path / "foods.json").read_text(encoding="utf-8"))["foods"]
    burrito = next(f for f in foods.values() if f["name"] == "Centro Plant Based Breakfast Burrito")
    assert burrito["label"]["allergens"] == ["gluten", "soy", "wheat"]
    assert burrito["label"]["dietaryTags"] == ["vegan", "vegetarian"]
    assert burrito["priceHistory"] == [{"date": "2026-12-10", "priceCents": 879}]


def test_sync_is_idempotent_no_duplicates(tmp_path, frozen_today):
    transport, _ = fake_site()
    pipeline.sync(tmp_path, days=1, client=make_client(transport))
    first = json.loads((tmp_path / "foods.json").read_text(encoding="utf-8"))["foods"]
    run2 = pipeline.sync(tmp_path, days=1, client=make_client(transport))
    second = json.loads((tmp_path / "foods.json").read_text(encoding="utf-8"))["foods"]
    assert set(first) == set(second)
    assert run2["newFoods"] == 0
    assert run2["labelsFetched"] == 0  # labels are cached while fresh
    for rec in second.values():
        assert len(rec["priceHistory"]) <= 1


def test_price_change_is_recorded(tmp_path, frozen_today, monkeypatch):
    transport, _ = fake_site()
    pipeline.sync(tmp_path, days=1, client=make_client(transport))
    from datetime import date
    monkeypatch.setattr(pipeline, "today_toronto", lambda: date(2026, 12, 11))
    changed = REPORT.replace('class="itemPrice">8.79<', 'class="itemPrice">9.29<')

    def handler(request):
        p = request.url.path
        if "GetDate" in str(request.url) or p.endswith("/Today"):
            return httpx.Response(200, text=TODAY.replace("Thursday, December 10, 2026", "Friday, December 11, 2026"))
        if "/GetReport/" in p:
            return httpx.Response(200, text=changed if p.endswith(STEELTOWN) else "")
        return httpx.Response(200, text=LABEL)

    pipeline.sync(tmp_path, days=1, client=make_client(httpx.MockTransport(handler)))
    foods = json.loads((tmp_path / "foods.json").read_text(encoding="utf-8"))["foods"]
    burrito = next(f for f in foods.values() if f["name"] == "Centro Plant Based Breakfast Burrito")
    assert [p["priceCents"] for p in burrito["priceHistory"]] == [879, 929]


def test_source_outage_preserves_last_dataset(tmp_path, frozen_today):
    transport, _ = fake_site()
    pipeline.sync(tmp_path, days=1, client=make_client(transport))
    menu_path = tmp_path / "menus" / "2026-12-10.json"
    before = menu_path.read_text(encoding="utf-8")
    bad, _ = fake_site(fail_today=True)
    run = pipeline.sync(tmp_path, days=1, client=make_client(bad))
    assert run["status"] == "failed"
    assert menu_path.read_text(encoding="utf-8") == before
    runs = json.loads((tmp_path / "ingestion-runs.json").read_text(encoding="utf-8"))["runs"]
    assert runs[0]["status"] == "failed" and runs[1]["status"] == "success"


def test_all_reports_failing_does_not_overwrite(tmp_path, frozen_today):
    transport, _ = fake_site()
    pipeline.sync(tmp_path, days=1, client=make_client(transport))
    bad, _ = fake_site(fail_reports=True)
    run = pipeline.sync(tmp_path, days=1, client=make_client(bad))
    assert run["status"] == "failed"
    menu = json.loads((tmp_path / "menus" / "2026-12-10.json").read_text(encoding="utf-8"))
    assert len(menu["offerings"]) == 31


def test_client_retries_then_gives_up():
    attempts = {"n": 0}

    def handler(request):
        attempts["n"] += 1
        return httpx.Response(503)

    client = make_client(httpx.MockTransport(handler))
    with pytest.raises(FetchError):
        client.menu_page()
    assert attempts["n"] == 3  # 1 try + 2 retries


def test_client_does_not_retry_404():
    attempts = {"n": 0}

    def handler(request):
        attempts["n"] += 1
        return httpx.Response(404)

    with pytest.raises(FetchError):
        make_client(httpx.MockTransport(handler)).report("x")
    assert attempts["n"] == 1


def test_stable_ids_and_variants():
    a = normalize.food_id("mcmaster", "centro", "Beyond  Meat Burger", "Each")
    b = normalize.food_id("mcmaster", "centro", "beyond meat burger", "each")
    c = normalize.food_id("mcmaster", "centro", "Beyond Meat Burger", "Large")
    assert a == b and a != c
    assert a.startswith("centro-beyond-meat-burger-")


def test_canonical_allergens_and_location_slugs():
    known, unknown = normalize.canonical_allergens(["Egg", "Nuts", "Gluten", "Mystery"])
    assert known == ["eggs", "gluten", "tree_nuts"] and unknown == ["Mystery"]
    assert normalize.location_slug("The Bistro @ MKR") == "bistro-mkr"
    assert normalize.location_slug("Café One") == "cafe-one"


def test_declared_none_allergens_flag():
    from macfoody_ingest.parser import LabelInfo
    rec = {}
    pipeline.merge_label(rec, LabelInfo(None, "Water", ["None"], []), "2026-12-10T00:00:00+00:00")
    assert rec["label"]["allergens"] == [] and rec["label"]["allergensDeclaredNone"] is True
    rec2 = {}
    pipeline.merge_label(rec2, LabelInfo(None, None, [], []), "2026-12-10T00:00:00+00:00")
    assert rec2["label"]["allergensDeclaredNone"] is False


def test_menu_file_records_proof_of_retrieval(tmp_path, frozen_today, monkeypatch):
    import hashlib

    monkeypatch.setenv("GITHUB_SERVER_URL", "https://github.com")
    monkeypatch.setenv("GITHUB_REPOSITORY", "owner/repo")
    monkeypatch.setenv("GITHUB_RUN_ID", "42")
    transport, _ = fake_site()
    run = pipeline.sync(tmp_path, days=1, client=make_client(transport))
    menu = json.loads((tmp_path / "menus" / "2026-12-10.json").read_text(encoding="utf-8"))
    proof = menu["retrieval"]
    assert proof["httpStatus"] == 200
    assert proof["serverDate"] == "2026-12-10T05:07:12+00:00"  # the source server's own clock
    assert proof["finalUrl"].endswith("/ServiceMenuReport/Today")
    assert proof["pageSha256"] == hashlib.sha256(TODAY.encode()).hexdigest()
    assert proof["pageBytes"] == len(TODAY.encode())
    assert proof["sourceMenuDate"] == "2026-12-10"
    assert proof["stationReports"] > 0 and len(proof["stationReportsSha256"]) == 64
    assert proof["runUrl"] == "https://github.com/owner/repo/actions/runs/42"
    assert run["runUrl"] == proof["runUrl"]


def test_missing_server_date_is_recorded_as_unknown(tmp_path, frozen_today):
    from macfoody_ingest.provenance import server_date

    assert server_date(httpx.Response(200)) is None
    assert server_date(httpx.Response(200, headers={"Date": "not a date"})) is None

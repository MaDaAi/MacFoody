from datetime import datetime, timezone

from macfoody_ingest.pipeline import recent_runs

NOW = datetime(2026, 12, 15, 12, 0, tzinfo=timezone.utc)


def test_keeps_only_last_two_days():
    runs = [
        {"startedAt": "2026-12-15T11:00:00+00:00"},
        {"startedAt": "2026-12-14T13:00:00+00:00"},
        {"startedAt": "2026-12-13T11:59:00+00:00"},
        {"startedAt": "2026-12-01T05:00:00+00:00"},
    ]
    kept = recent_runs(runs, keep_hours=48, now=NOW)
    assert [r["startedAt"][:10] for r in kept] == ["2026-12-15", "2026-12-14"]


def test_always_keeps_newest_run_even_if_old_or_malformed():
    assert recent_runs([{"startedAt": "garbage"}], keep_hours=48, now=NOW) == [{"startedAt": "garbage"}]
    assert len(recent_runs([{"startedAt": "2026-01-01T00:00:00+00:00"}], keep_hours=48, now=NOW)) == 1

# macfoody_ingest

Synchronizes McMaster's public MacNutrition menu report and Hospitality Services hours into `../data`.

```bash
python -m venv .venv
.venv/bin/pip install -r requirements.txt -r requirements-dev.txt
.venv/bin/python -m macfoody_ingest --data-dir ../data          # today's menus + hours
.venv/bin/python -m macfoody_ingest --location centro --verbose  # one location (proof of concept)
.venv/bin/python -m pytest                                      # fixture-based tests, no network
```

Options: `--no-labels` (skip ingredient/allergen labels), `--max-labels N`, `--skip-hours`, `--allow-future --days N` (see docs/DATA_SOURCES.md for why future dates are off by default).

Outputs:

| File | Contents |
| --- | --- |
| `data/menus/YYYY-MM-DD.json` | That day's offerings (14 days kept) |
| `data/foods.json` | Permanent catalogue: first/last seen, stations, price history, official label |
| `data/hours.json` | Official hours per location and date |
| `data/ingestion-runs.json` | Last 60 runs with counts and errors |

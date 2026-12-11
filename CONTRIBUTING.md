# Contributing to MacFoody

Thanks for helping students eat better. Bug reports, data corrections, design ideas and code are all welcome.

## Ground rules

1. **Never fabricate data.** No made-up prices, nutrition values, reviews, ratings, photos or usernames, including in fixtures shown in the UI. Missing values stay `null`.
2. **Never infer dietary status from a name.** Only official labels count.
3. **Don't hammer McMaster's site.** Tests must use fixtures in `ingestion/tests/fixtures/`. Keep the client's rate limits.
4. **Private data stays private.** Don't add analytics or send tracker data to a server.
5. Not affiliated with McMaster: don't use official university logos or branding.

## Development

```bash
npm install
npm run dev            # http://localhost:3000
npm run lint && npm run typecheck && npm test
npm run build && npm run test:e2e

cd ingestion
python -m venv .venv && .venv/bin/pip install -r requirements.txt -r requirements-dev.txt
.venv/bin/python -m pytest
```

## Pull requests

- One focused change per PR, with tests for logic changes (`src/lib` is fully unit-testable).
- Money is integer cents. Use `parseDollars`/`formatCents`.
- Use the existing design tokens (`bg-surface`, `text-muted`, `bg-primary`, …) and components in `src/components/ui.tsx`.
- Keep pages accessible: labelled inputs, keyboard support, visible focus, one `h1`.
- If the source HTML changes, update the parser **and** add a fixture that reproduces the new structure.
- Use clear commit messages (`feat:`, `fix:`, `docs:`, `chore:`, `test:`).

## Reporting wrong data

Use **Report an issue** on a dish page, or open a "Data correction" issue. Allergen corrections are checked with Hospitality Services before anything official changes.

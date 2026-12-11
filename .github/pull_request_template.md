## What does this change?

## Why?

## How was it tested?

- [ ] `npm run lint && npm run typecheck && npm test`
- [ ] `npm run build && npm run test:e2e` (UI changes)
- [ ] `cd ingestion && python -m pytest` (ingestion changes)

## Checklist

- [ ] No fabricated data (prices, nutrition, reviews, photos)
- [ ] No dietary/allergen status inferred from names
- [ ] Money handled as integer cents
- [ ] Accessible: labels, keyboard, focus, contrast
- [ ] Docs updated if behaviour changed

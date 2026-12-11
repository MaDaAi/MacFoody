# Security policy

## Reporting a vulnerability

Please **don't open a public issue** for security problems. Use GitHub's private vulnerability reporting (Security tab → "Report a vulnerability"). Include steps to reproduce and the impact. You'll get a response within a week.

## What MacFoody protects

- **No university credentials.** MacFoody never asks for MacID passwords and never automates access to MacCard or other student accounts.
- **Private data stays on the device.** Balances, transactions, food diary, goals and dietary profile are stored in the browser, never on our servers.
- **Community data** is protected by PostgreSQL Row Level Security on every table. Emails are never exposed through public views.

## Controls in place

| Area | Control |
| --- | --- |
| Authorization | Supabase RLS on all tables; role/status changes blocked for non-admins by trigger; moderation actions audited; `/admin` returns 404 to non-staff (checked in the proxy and the page) |
| Authentication | Google OAuth or email magic links (no passwords stored); confirmed email required; session refresh limited to community routes |
| Input | Length/range `check` constraints in the DB; ID/slug regex validation in routes; parameterized queries via Supabase client |
| XSS | React escaping; no `dangerouslySetInnerHTML` except the static theme boot script; CSP with `object-src 'none'`, `frame-ancestors 'none'` |
| CSRF | State-changing route handlers check `Origin`; Supabase writes use bearer tokens, not ambient cookies |
| Rate limits | DB triggers (reviews, photos, reports per hour); per-IP limits on public APIs; limits on account export/deletion |
| Uploads | Client re-encodes images (strips EXIF/GPS), bucket restricted to JPEG/WebP ≤ 5 MB, storage path bound to the uploader's ID |
| Secrets | Only `NEXT_PUBLIC_*` values reach the browser; service-role key is server-only; `.env*` is git-ignored |
| CSV | Exports neutralize spreadsheet formula injection |
| Dependencies | Dependabot for npm, pip and Actions; `npm audit` in CI; Actions pinned to commit SHAs; exact Python pins |
| Redirects | Post-login redirects restricted to same-origin paths |
| Monitoring | Scheduled workflow checks uptime, menu freshness, admin exposure and security headers |

## Pre-launch checklist

- [ ] Supabase: email confirmation on, redirect URLs restricted to your domains
- [ ] Service-role key only in server environment variables
- [ ] At least one admin and one moderator account
- [ ] `npm audit --omit=dev` and `pip-audit -r ingestion/requirements.txt` clean or triaged
- [ ] Review RLS with the Supabase advisor
- [ ] Privacy policy reviewed for your deployment (PIPEDA)

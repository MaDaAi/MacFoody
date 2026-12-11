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

## If something goes wrong

The maintainer is responsible for incident response. For any suspected breach of personal information (for example an exposed key, a database policy mistake or unauthorized account access):

1. **Contain** it: rotate the affected keys in Vercel/Supabase, revoke sessions, fix or roll back the deployment.
2. **Assess** what personal information was involved, how many people, and whether there's a real risk of significant harm (identity, financial, reputational or physical harm, or harassment).
3. **Record** every breach, even minor ones, in the private breach register (date, what happened, data and people affected, risk assessment, actions taken) and keep it for at least 24 months.
4. **Notify** affected users as soon as feasible when there's a real risk of significant harm, through the app and by email, saying what happened, what data was involved, what we've done and what they can do. Where PIPEDA applies, also report to the Office of the Privacy Commissioner of Canada.
5. **Review** the cause and add a test or monitor so it can't recur.

Copyright complaints about user posts are handled through the "copyright" report type: valid notices are forwarded to the poster, the complainant is told, and a record is kept for six months, as the Copyright Act's notice-and-notice rules require.

## Pre-launch checklist

- [ ] Supabase: email confirmation on, redirect URLs restricted to your domains
- [ ] Service-role key only in server environment variables
- [ ] At least one admin and one moderator account
- [ ] `npm audit --omit=dev` and `pip-audit -r ingestion/requirements.txt` clean or triaged
- [ ] Review RLS with the Supabase advisor
- [ ] Privacy policy reviewed for your deployment (PIPEDA)

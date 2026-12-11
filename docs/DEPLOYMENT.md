# Deployment

MacFoody runs on free tiers: any Node 20+ host for the app (Vercel recommended), Supabase for community features, and GitHub Actions for the daily menu sync.

## 1. Host the app (Vercel)

1. Import the GitHub repository in Vercel. Framework preset: Next.js. No build settings to change.
2. Add environment variables (Production and Preview):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only, needed for account deletion)
3. Deploy. Every push to `main`, including the bot's data commits, redeploys with fresh menus.

Any other host works with `npm ci && npm run build && npm start`. The `data/` directory must ship with the app (it's included via `outputFileTracingIncludes`).

## 2. Supabase

1. Create a project (free tier is enough to start).
2. With the CLI: `supabase link` then `supabase db push --remote` (applies every file in `supabase/migrations/` in order). Run `supabase db advisors --remote --type security` afterwards; it should report no findings.
3. Authentication → Providers → Email: enable, require email confirmation.
4. Authentication → URL configuration: site URL = your domain; add `https://<your-domain>/auth/callback` (and `http://localhost:3000/auth/callback` for development) to redirect URLs.
5. Storage: the migration creates the public `review-photos` bucket (JPEG/WebP, 5 MB).
6. Promote yourself: `update public.profiles set role = 'admin' where username = '…';`
7. Google sign-in (optional):
   1. Google Cloud Console → APIs & Services → OAuth consent screen: create an **External** app named MacFoody, add your support email, scopes `email`, `profile`, `openid`, then publish it.
   2. Credentials → Create credentials → OAuth client ID → **Web application**.
      - Authorized JavaScript origins: `https://<your-domain>`
      - Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`
   3. Supabase → Authentication → Sign In / Providers → Google: enable, paste the client ID and client secret, save.

The admin page returns 404 unless the signed-in user's profile role is `moderator` or `admin`.

## 3. Scheduled menu sync

`.github/workflows/sync-menus.yml` runs at 05:07, 11:07 and 16:07 UTC (12:07 am, 6:07 am and 11:07 am in Toronto in winter; an hour later in summer) and on manual dispatch. McMaster switches to the new day's menu at midnight, so the first run picks it up. It installs the Python requirements, runs the sync, runs the ingestion tests, and commits changes in `data/` back to `main`.

Requirements:

- Repository → Settings → Actions → General → Workflow permissions: **Read and write**.
- If `main` is protected, allow GitHub Actions to push, or change the workflow to open a pull request.

If the source is down, the job fails without touching the last good data, and the admin page shows the failed run.

## 4. Before going public

- [ ] Run the security checklist in [SECURITY.md](../SECURITY.md).
- [ ] Review the privacy policy (`/privacy`) for your deployment (hosting region, contact method).
- [ ] Confirm the community guidelines and appoint at least one moderator.
- [ ] Re-verify meal-plan policy figures for the current academic year.
- [ ] Check `npm audit` and `pip-audit` output.

# Deployment Guide

Production deployment for the FUMES SBFP Monitoring System.

| Layer | Local | Production |
|---|---|---|
| Database / Auth / Realtime | `supabase` CLI on Docker | Hosted Supabase project |
| SPA | `vite` on `localhost:5373` | Vercel / Netlify / Cloudflare Pages |
| Cron | `pg_cron` in the local Postgres | `pg_cron` on the hosted Supabase Postgres |

The architecture is the same in both environments — only the URLs and keys change.

---

## 1. Create the hosted Supabase project

1. Sign in at <https://supabase.com> → **New project**.
2. Pick **Region IV-B (Southeast Asia)** for the closest latency to Puerto Princesa.
3. Generate a strong DB password and store it in your password manager.
4. Wait for the project to provision (~2 min).

### Link the local repo to the cloud project

```bash
supabase link --project-ref <YOUR-PROJECT-REF>
```

The project ref is in the dashboard URL (`app.supabase.com/project/<ref>`).

### Apply migrations

```bash
# Push every migration in supabase/migrations/ to the hosted DB
supabase db push

# Verify
supabase migration list --linked
```

> **Do not** run `supabase db reset` against a linked project — it drops and re-seeds the live database.

### Seed reference data

The local `supabase/seed.sql` includes demo users (`head@fumes.local` etc.) — **do not push these to production**. Instead:

```bash
# Push only the reference rows (grade levels, school year, inventory)
psql "$(supabase status -o env | grep DB_URL | cut -d= -f2)" \
  -c "$(grep -v -E 'auth\.(users|identities)' supabase/seed.sql)"
```

Or, easier, run the relevant `INSERT` blocks via Studio's SQL editor.

### Bootstrap the first school_head

There are no admin RPCs that work without an existing school_head, so seed one manually via Studio → **Authentication → Users → Add user** with email/password. Then in **Table Editor → profiles**, set the `role` column on that user to `school_head`. From there, all subsequent users can be invited via `/admin/users` in the app.

### Enable pg_cron

In Studio → **Database → Extensions**, enable `pg_cron`. Migration `20260509000009_phase6_notifications.sql` is best-effort — it tries to schedule the daily checks but won't error out if the extension isn't ready. Re-apply by running:

```sql
select cron.schedule('fumes-daily-absence-check', '0 22 * * *',
  $$ select public.run_absence_check(); $$);
select cron.schedule('fumes-daily-expiry-check', '15 22 * * *',
  $$ select public.run_expiry_check(); $$);
```

Verify: `select * from cron.job;`

### Realtime publication

In Studio → **Database → Replication**, ensure the `notifications` table is part of the `supabase_realtime` publication. The migration handles this idempotently.

---

## 2. Deploy the SPA

The recommended host is **Vercel** (zero-config Vite support).

### Vercel

1. `npm install -g vercel` (or use the web UI).
2. From the repo root: `vercel`.
3. Set environment variables in the Vercel project:

   | Key | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `VITE_SUPABASE_ANON_KEY` | the **anon / publishable** key from Supabase → Settings → API |

4. Build command: `npm run build` (auto-detected).
5. Output directory: `dist` (auto-detected).

### Netlify

Same approach — configure the same env vars.

### Cloudflare Pages

Build command: `npm run build`, output: `dist`. Add the same env vars under **Settings → Environment variables**.

### Custom domain

Point your DNS to the host's CNAME. SSL is automatic on all three providers.

---

## 3. CORS

Add the production URL to Supabase **Settings → API → URL Configuration**:

- **Site URL:** `https://fumes-feeding.example.org`
- **Redirect URLs:** the password-reset return URL: `https://fumes-feeding.example.org/reset-password`

---

## 4. Smoke test the deploy

1. Sign in as the school_head you bootstrapped in step 1.
2. Visit each module (Dashboard, Students, Attendance, Inventory, Reports, Notifications, Admin) — confirm no console errors.
3. Invite a coordinator and a teacher via **Admin → Users**, then sign in as each role and verify the navigation matches PHASES.md.
4. Trigger a low-stock alert (Inventory → Adjust → waste enough to cross threshold) and confirm a notification arrives via Realtime in another tab.
5. Run **Reports → SBFP Form 1** and download the Excel file.

---

## 5. Day-2 operations

| Task | Where |
|---|---|
| View production logs | Supabase → Logs (Postgres, Auth, Realtime) |
| Manage users | App → `/admin/users` |
| Apply schema changes | `supabase db push` after committing a new migration |
| Restore from backup | See [RUNBOOK.md](RUNBOOK.md) |
| Update the SPA | Push to main; Vercel/Netlify auto-deploy |

---

## 6. Production hardening checklist

- [ ] Service-role key is **never** in the SPA build (only `VITE_SUPABASE_ANON_KEY`).
- [ ] Storage buckets (if you add them later) are set to **private** by default.
- [ ] All `SECURITY DEFINER` functions are reviewed — they bypass RLS.
- [ ] Daily DB backup runbook tested at least once. ([RUNBOOK.md](RUNBOOK.md))
- [ ] Rate limits on `/auth/v1/token` reviewed in Supabase → Auth → Rate limits.
- [ ] Tracker for Supabase invoice — free tier covers ~50k MAU but ensure the school's projected usage stays within budget.

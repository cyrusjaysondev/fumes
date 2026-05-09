# Operations Runbook

Procedures the school IT lead runs against the production FUMES system.

---

## Daily

| Task | When | How |
|---|---|---|
| Review unread notifications | First thing each morning | Open `/notifications` as `school_head` |
| Verify cron ran overnight | 06:30 PHT | `select jobname, last_run_started_at, status from cron.job_run_details order by last_run_started_at desc limit 4;` |
| Check Realtime health | Anytime | Supabase Dashboard → Realtime → status should be **green** |

---

## Backups

### What

`pg_dump` of the entire `postgres` database (schema + data, no roles).

### Schedule

Supabase paid plans run daily backups automatically (retained 7 days). For an extra layer (recommended for the capstone deployment because the school operates on a free tier), run a nightly dump from a small VPS or a GitHub Action.

### Manual one-shot backup

```bash
# 1. grab the connection string from Supabase → Settings → Database → URI (Direct connection)
DB_URL="postgresql://postgres.<project>:<password>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres"

# 2. dump
pg_dump --no-owner --no-acl --clean --if-exists \
  -F c \
  -f "fumes-$(date +%Y%m%d-%H%M).dump" \
  "$DB_URL"
```

Store the dump somewhere outside Supabase (Google Drive, school NAS, etc.).

### Automated nightly via GitHub Actions

`.github/workflows/backup.yml`:

```yaml
name: Nightly DB backup
on:
  schedule:
    - cron: '0 18 * * *'  # 02:00 PHT (UTC+8)
  workflow_dispatch:
jobs:
  dump:
    runs-on: ubuntu-latest
    steps:
      - run: sudo apt-get update && sudo apt-get install -y postgresql-client
      - name: pg_dump
        env:
          DB_URL: ${{ secrets.SUPABASE_DB_URL }}
        run: |
          ts=$(date -u +%Y%m%d-%H%M)
          pg_dump --no-owner --no-acl --clean --if-exists -F c \
            -f "fumes-${ts}.dump" "$DB_URL"
      - uses: actions/upload-artifact@v4
        with:
          name: fumes-dump
          path: fumes-*.dump
          retention-days: 30
```

Set `SUPABASE_DB_URL` as a repo secret.

---

## Restore

### Worst case — full DB lost

```bash
# 1. Create a fresh Supabase project (or restore the same one).
# 2. Apply migrations to set up schemas
supabase db push

# 3. Restore data from the latest dump (NOTE: --clean drops conflicting objects;
#    the schema is already created by the migrations, but a full restore from a
#    "schema + data" dump will recreate them — that's fine, --if-exists makes
#    DROPs idempotent).
pg_restore --no-owner --no-acl --clean --if-exists \
  -d "$DB_URL" fumes-YYYYMMDD-HHMM.dump
```

### Single-table corruption

If only one table is bad (e.g. `students`):

```bash
pg_restore --no-owner --no-acl --data-only \
  -t students \
  -d "$DB_URL" fumes-YYYYMMDD-HHMM.dump
```

Truncate the bad table first if you want a clean replace; otherwise the restore will append.

### Rolling back a bad migration

`supabase db push` is one-way. If a migration causes problems:

1. Author a new migration that reverses or fixes the bad change (idempotent).
2. Push it.

Never edit an already-applied migration file.

---

## Common incidents

### "School staff can't log in"

1. **Check Supabase status:** <https://status.supabase.com>.
2. **Check Auth logs:** Supabase → Logs → Auth.
3. If a specific user: in `/admin/users` confirm `is_active=true`. Reset their password via the **Forgot?** link on /login (Mailpit in dev, real email in prod).

### "Notifications don't appear in real time"

1. Studio → Replication: confirm `notifications` is in `supabase_realtime`.
2. Browser console: look for `WebSocket` errors against `<project>.supabase.co/realtime/v1/...`.
3. Each browser session subscribes via `useNotifications`; an opened tab must succeed at connecting once. Refresh the tab.

### "Stock balance went negative"

The `inventory_items.current_stock >= 0` CHECK should make this impossible. If it happens it means a trigger ran out of order; investigate by:

```sql
select * from public.v_item_ledger
where running_balance < 0
order by created_at;
```

Then `record_stock_adjustment(...)` to bring the balance back up to a verified physical count.

### "I deactivated a user but they can still read data"

RLS has a small window where their JWT is valid (until expiry, ~1 hour). The `admin_set_user_active` RPC also revokes sessions, so this should be rare. If it persists:

```sql
delete from auth.refresh_tokens where user_id = '<uuid>';
delete from auth.sessions where user_id = '<uuid>';
```

---

## Health checks

```sql
-- Are Realtime workers up?
select * from pg_stat_replication;

-- Are cron jobs running?
select jobname, last_run_started_at, last_run_finished_at, status
from cron.job_run_details
order by last_run_started_at desc limit 10;

-- Anything stuck in the attendance offline queue?
-- (client-side; check via: localStorage.getItem('fumes:attendance-queue:v1') in DevTools)

-- Slow queries to investigate?
select query, mean_exec_time, calls
from pg_stat_statements
order by mean_exec_time desc
limit 10;
```

---

## Contacts

| Role | Owner | Channel |
|---|---|---|
| Capstone team lead | _TBD_ | _TBD_ |
| School Nutrition Coordinator | _TBD_ | _TBD_ |
| ICT Coordinator | _TBD_ | _TBD_ |
| Supabase support (paid plan) | <support@supabase.com> | dashboard ticket |

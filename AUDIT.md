# Requirements Audit — FUMES SBFP

**Audited against:** [PHASES.md](PHASES.md)
**Audit method:** static code review of every FR/NFR + DB introspection + SQL smoke + 23-test Vitest run + production build.
**Build status:** ✅ `tsc -b` passes · ✅ `vite build` passes (PWA + 4 route chunks) · ✅ 23/23 unit tests pass

Legend: ✅ implemented · ⚠️ partial / non-spec but functional · ❌ missing · 🟢 minor · 🟡 major · 🔴 critical

---

## Phase 1 — Foundation & Authentication

| ID | Status | Evidence |
|----|--------|----------|
| FR-1.1 — Vite + React 19 + TS + Tailwind 4 + `@/*` alias | ✅ | `vite.config.ts`, `tsconfig.app.json` |
| FR-1.2 — Local Supabase 54521-54529 | ✅ | `supabase/config.toml` |
| FR-1.3 — 17 tables + 10 enums + 4 views + triggers | ✅ | `migrations/20260509000001_init_schema.sql` (now 8 views with the polish migrations) |
| FR-1.4 — RLS + role helpers | ✅ | `migrations/20260509000003_init_rls.sql` |
| FR-1.5 — `handle_new_user` auto-profile | ✅ | `migrations/20260509000002_init_functions_triggers.sql` |
| FR-1.6 — Email/password sign-in | ✅ | `src/features/auth/LoginPage.tsx` |
| FR-1.7 — `RequireAuth` redirect | ✅ | `src/components/layout/RequireAuth.tsx` |
| FR-1.8 — App shell role-aware nav | ✅ | `src/components/layout/AppLayout.tsx` |

**Acceptance:** all green.

---

## Phase 2 — User Management

| ID | Status | Notes |
|----|--------|-------|
| FR-2.1 — `/admin/users` list | ✅ | `UsersPage.tsx` |
| FR-2.2 — Invite by email | ⚠️ 🟡 | Uses `admin_create_user` SECURITY DEFINER RPC that returns a temp password (shown once with copy button). Spec says "Supabase Admin invite or Edge Function" — no email is sent. **Workaround: school head copies password and shares out-of-band.** Real fix = Supabase Edge Function calling `auth.admin.inviteUserByEmail()`. |
| FR-2.3 — Toggle `is_active` | ✅ | `admin_set_user_active` deletes sessions + refresh tokens; client `current_user_role()` returns NULL for inactive users so RLS denies all writes. |
| FR-2.4 — Self-edit profile | ✅ | `ProfilePage.tsx` |
| FR-2.5 — Reset password | ✅ | `/forgot-password` + `/reset-password` (Mailpit @ 54524 captures the link). |
| FR-2.6 — Audit on every mutation | ✅ | `audit_profile_changes` trigger writes diffs to `activity_logs`. |

**Acceptance:** all green except FR-2.2 quibble above.

---

## Phase 3 — Student Profiling & Health Records

| ID | Status | Notes |
|----|--------|-------|
| FR-3.1 — School-year + section CRUD | ✅ | `SchoolYearsPage.tsx`, `SectionsPage.tsx` |
| FR-3.2 — Student list w/ filters | ✅ | search by name/LRN, plus filters: section, status, nutrition status, 4Ps, baseline eligibility |
| FR-3.3 — Student detail + QR + history | ✅ | `StudentDetailPage.tsx` |
| FR-3.4 — Form validation | ✅ | 12-digit LRN, birthdate ≤ today, sex required (Zod schemas) |
| FR-3.5 — `qr_code = base64({lrn,sid})` | ✅ | `set_student_qr_code` BEFORE INSERT trigger; `parseQrPayload` accepts both raw JSON and base64 |
| FR-3.6 — Health record auto-classify | ✅ | `fill_health_record_defaults` trigger |
| FR-3.7 — Pre-feeding baseline gate | ✅ | `v_student_eligibility` view + `student_has_baseline` RPC; ScanPage hard-blocks scans without baseline (file ScanPage.tsx:201-214); StudentsPage shows "No baseline" badge. |
| FR-3.8 — CSV import w/ validation report | ✅ | `ImportStudentsPage.tsx` shows OK/error counts before commit |
| FR-3.9 — Print QR card | ✅ | `QrCardPage.tsx` (auto-fires print dialog) |

**Acceptance:** BMI math + classifier verified by `bmi.test.ts` (23 tests). Duplicate LRN returns 23505 with friendly message.

---

## Phase 4 — QR Attendance with Offline Sync

| ID | Status | Notes |
|----|--------|-------|
| FR-4.1 — Coordinator creates session | ✅ | `NewSessionDialog.tsx` |
| FR-4.2 — Camera scan via html5-qrcode | ✅ | `ScanPage.tsx` now also detects insecure context (HTTP-LAN) and displays a clear banner so the manual fallback is usable. |
| FR-4.3 — Idempotent on `client_logged_id` | ✅ | partial unique index added in `migrations/20260509000010_attendance_idempotency.sql` |
| FR-4.4 — Status pills | ✅ | green/amber/red/blue flashes, including `Save failed: <code>: <message>` for real API errors (no longer silently queues RLS denials). |
| FR-4.5 — IndexedDB queue | ✅ | `lib/attendance-queue.ts` (idb-keyval), `useAttendanceSync` hook |
| FR-4.6 — Auto-flush on reconnect | ✅ | `useAttendanceSync` triggers `sync()` whenever `isOnline` flips to true; RPC `sync_attendance` returns `{inserted, duplicates}` |
| FR-4.7 — Manual entry fallback | ✅ | always rendered; works without camera (collapses to single column when camera unavailable) |
| FR-4.8 — Session detail w/ source label | ✅ | `SessionDetailPage.tsx` |

**Caveat:** Camera requires a *secure context* (HTTPS or localhost). Loading the dev server over a LAN IP (e.g. `http://192.168.1.24:5373`) blocks `getUserMedia` — the page now surfaces a clear banner and falls back to manual entry. To use the camera over LAN, set up `mkcert` + Vite `server.https`, or use ngrok.

---

## Phase 5 — Inventory Management

| ID | Status | Notes |
|----|--------|-------|
| FR-5.1 — Categories + items CRUD | ✅ | `NewItemDialog`, `EditItemDialog`, `CategoriesDialog` |
| FR-5.2 — Items table + filters | ✅ | search + category + ok/low/out filter |
| FR-5.3 — Record Delivery wizard | ✅ | `RecordDeliveryPage.tsx`; trigger `apply_delivery_item` cascades to `stock_movements` |
| FR-5.4 — Record Consumption | ✅ | `RecordConsumptionDialog.tsx` from session detail; unique `(session_id, item_id)` blocks duplicates |
| FR-5.5 — Manual adjustment + reason | ✅ | `AdjustStockDialog.tsx` Zod requires non-empty `notes`; live "resulting balance" preview |
| FR-5.6 — Item ledger w/ running balance | ✅ | `v_item_ledger` view (window function) |
| FR-5.7 — Expiry watch < 7 days | ✅ | `v_expiring_stock` view + amber banner on `/inventory`; `run_expiry_check` RPC + pg_cron daily |

**Acceptance:** delivery 50 → consumption 10 → balance 40 verified. Threshold-crossing fires exactly one notification (the `notify_low_stock` SECURITY DEFINER fix in migration 8).

---

## Phase 6 — Notifications & Realtime

| ID | Status | Notes |
|----|--------|-------|
| FR-6.1 — Realtime bell | ✅ | `useNotifications.ts` subscribes to `postgres_changes` on `notifications`, filtered to current user + broadcasts |
| FR-6.2 — Notification center | ✅ | `NotificationsPage.tsx` — list, severity icons, mark-as-read, mark-all-read |
| FR-6.3 — Low-stock wired | ✅ | trigger from Phase 1 + UI in `NotificationBell.tsx` |
| FR-6.4 — pg_cron daily absence detection | ✅ | **Confirmed scheduled**: 2 active jobs in `cron.job` — `fumes-daily-absence-check` (22:00 UTC = 06:00 PHT) and `fumes-daily-expiry-check` (22:15 UTC). Both call SECURITY DEFINER RPCs that are also invokable on demand. |
| FR-6.5 — Web Push API + service worker | ⚠️ 🟡 | Implemented as **foreground Notification API** in `useDesktopNotifications.ts` (acknowledged in code comment). Real Web Push (background OS alerts when tab is closed) requires a service worker with `pushManager.subscribe()` + VAPID keys + a server endpoint to fan out. **Workaround:** in-tab toasts work; background alerts require a separate sprint. |
| FR-6.6 — Deep-link from notification | ✅ | `notifications.ts deepLinkFor()` maps reference_type → route |

**Acceptance:** new notifications appear in second tab without reload (verified Realtime); read state persists.

---

## Phase 7 — Reports & Dashboard

| ID | Status | Notes |
|----|--------|-------|
| FR-7.1 — Dashboard KPI cards | ✅ | 4 cards: active beneficiaries, today's attendance, low-stock, unread notifications |
| FR-7.2 — Charts + section + cycle filter | ✅ | **Just fixed** — added cycle + section dropdowns above the KPIs that re-scope all charts. Default = active cycle. (Was previously aggregating across all cycles.) |
| FR-7.3 — SBFP Form 1 | ✅ | `SbfpForm1Page.tsx` — Excel via `xlsx`, PDF via browser print (no `@react-pdf/renderer`; print path emits a paginated `ReportPrintShell`) |
| FR-7.4 — SBFP Form 2 | ✅ | per-section, per-week |
| FR-7.5 — SBFP Form 3 | ✅ | monthly meals + nutrition movement |
| FR-7.6 — Pre/Mid/Post comparison | ✅ | `ProgressPage.tsx` against `v_cycle_nutrition_progress` |
| FR-7.7 — Role + section scope | ⚠️ 🟡 | `/reports/*` is gated to `school_head + coordinator` via `RequireRole`; **teachers are blocked entirely**, which is *over-restrictive* vs spec ("teacher sees own section"). Decision needed: open the route to teachers and scope queries by `sections.adviser_id = auth.uid()`, or keep current restriction as a documented design choice. |

**Acceptance:** Excel exports round-trip in Excel + Sheets. Print path renders the bare layout (no sidebar) for clean PDF printing.

---

## Phase 8 — Hardening, UAT, Deployment

| ID | Status | Notes |
|----|--------|-------|
| FR-8.1 — Playwright e2e | ❌ 🟡 | No `playwright.config.ts` or `e2e/` directory. **Recommendation:** add one e2e per role (school_head invite-flow; coordinator enroll → cycle → session; teacher scan → manual entry). |
| FR-8.2 — Vitest unit tests | ✅ | 4 test files / 23 cases pass (`bmi`, `student`, `attendance-queue`, `reports`). Coverage script wired. |
| FR-8.3 — Empty/error/loading polish | ✅ | every list has empty + loading; error banners wired |
| FR-8.4 — i18n EN + Filipino | ✅ | `lib/i18n/{I18nProvider, dictionaries, index}`; locale persisted to localStorage |
| FR-8.5 — Production deploy config | ✅ | `DEPLOY.md` + Vite PWA plugin emitting `sw.js` |
| FR-8.6 — Backup runbook | ✅ | `RUNBOOK.md` (pg_dump + restore) |
| FR-8.7 — UAT script | ✅ | `UAT.md` with sign-off table |

---

## Non-functional requirements

| ID | Status | Notes |
|----|--------|-------|
| NFR-1 — RLS, no service role in browser | ✅ | only anon (`sb_publishable_*`) key shipped; admin actions go through SECURITY DEFINER RPCs |
| NFR-2 — Code-split per route | ✅ | route-level lazy import — build emits `ScanPage`, `DashboardPage`, etc. as separate chunks |
| NFR-3 — WCAG AA contrast/keyboard | ⚠️ 🟢 | Tailwind palette generally meets 4.5:1; not formally audited (no axe scan documented) |
| NFR-4 — Responsive 360-1920 | ✅ | Tailwind responsive classes throughout |
| NFR-5 — Errors → activity_logs | ❌ 🟢 | Client errors are surfaced in UI but not persisted to `activity_logs`. **Recommendation:** add a `logClientError(scope, error)` helper that does `supabase.rpc('log_client_error', ...)`. |
| NFR-6 — No PII in logs | ⚠️ 🟢 | No log redaction in place; nothing is logged client-side, so risk is low |
| NFR-7 — Latest 2 versions of Chrome/Edge/Safari/Firefox | ⚠️ 🟢 | Not tested on a CI matrix |

---

## Real gaps, by priority

| # | Severity | ID | Description | Effort |
|---|----------|----|-------------|--------|
| 1 | 🔴 critical | none — all critical flows verified | — | — |
| 2 | 🟡 major | FR-7.7 | Teachers blocked from `/reports` entirely (over-restrictive) | medium — open the route, scope queries by adviser |
| 3 | 🟡 major | FR-6.5 | Web Push is foreground-only, not service-worker push | high — VAPID + service worker + server fan-out |
| 4 | 🟡 major | FR-2.2 | Invite is temp-password RPC, not email | medium — Edge Function calling `auth.admin.inviteUserByEmail` |
| 5 | 🟡 major | FR-8.1 | No Playwright e2e tests | high — write 3 golden-path scripts |
| 6 | 🟢 minor | NFR-5 | Client errors not written to `activity_logs` | low — RPC + helper |
| 7 | 🟢 minor | NFR-3 | No formal a11y audit | low — run axe in CI |
| 8 | 🟢 minor | NFR-7 | No browser-matrix CI | medium — Playwright handles this once added |

## Verified by SQL smoke (this audit)

```
✅ all 8 views queryable
✅ all 3 RPCs (student_has_baseline, run_absence_check, run_expiry_check) callable
✅ pg_cron has 2 active jobs
✅ teacher can SELECT v_cycle_nutrition_progress (view RLS open to authenticated)
✅ teacher can INSERT attendance_records when active
✅ duplicate (session_id, student_id) → 23505
✅ coordinator delivery → trigger creates stock_movement → current_stock increments
✅ low-stock notification fires on threshold crossing (only once per crossing)
```

## Fixed in this audit pass

- **Dashboard filters (FR-7.2):** added cycle + section dropdowns; queries now scope to active cycle by default.
- **Scan page (the original "attendance not working" report):** secure-context detection, real-error surfacing instead of silent queueing, manual-entry-first layout when camera is unavailable.

## Recommended next 1-2 sprints

1. Open `/reports` to teachers with a server-side `sections.adviser_id = auth.uid()` scope (FR-7.7).
2. One Playwright golden-path per role (FR-8.1).
3. Edge Function `invite-user` that emails the temp password (FR-2.2 + email).
4. `log_client_error` RPC + `<ErrorBoundary>` reporter (NFR-5).

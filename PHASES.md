# Development Phases & Full Requirements

**Project:** Francisco Ubay Memorial Elementary School Web-Based Feeding Program Monitoring System (FUMES SBFP)
**Stack:** React 19 · TypeScript · Tailwind CSS 4 · Vite · Supabase (Postgres + Auth + Realtime + Storage)
**Methodology:** Agile, 2-week sprints, one phase per sprint pair.

> 👤 **Looking for the end-user manual?** See [USER_GUIDE.md](USER_GUIDE.md) — role-based walkthroughs for school heads, coordinators, and teachers in plain language with visual flows.

---

## Conventions

- **Functional requirement** — `FR-<phase>.<n>`
- **Non-functional requirement** — `NFR-<n>`
- **User stories** — `US-<phase>.<n>`
- **Acceptance criteria** are listed per requirement.
- **Definition of Done (DoD) for every phase:**
  1. Feature works against local Supabase with migrations applied via `supabase db reset`.
  2. RLS policies prevent unauthorized reads/writes (verified with role-switch tests).
  3. TypeScript builds with zero errors (`npm run build`).
  4. Manual smoke-test on Chrome desktop **and** mobile-viewport (390 × 844).
  5. Demoed to capstone adviser; feedback captured in next-sprint backlog.

---

## Roles

| Role | Description |
|------|-------------|
| `school_head` | Reads all data, manages users, approves cycles, signs off DepEd reports. |
| `coordinator` | Manages students, sections, inventory, feeding cycles, generates reports. |
| `teacher` | Logs daily attendance for their section, records BMI measurements, views own dashboards. |

---

# Phase 1 — Foundation & Authentication *(Sprint 1)*

> Goal: a deployable shell with login, role-aware navigation, and a working database. **Status: ✅ implemented.**

### Functional requirements

| ID | Requirement |
|----|-------------|
| FR-1.1 | Project scaffolded with Vite + React 19 + TypeScript + Tailwind 4 + path alias `@/*`. |
| FR-1.2 | Local Supabase stack running with database, Studio, and Auth on dedicated port range (54521-54529). |
| FR-1.3 | Database schema migration creates 17 tables, 10 enums, 4 reporting views, BMI classifier, audit triggers. |
| FR-1.4 | RLS enabled on every domain table with role-aware policies; helpers `current_user_role()`, `is_admin()`, `is_school_head()`. |
| FR-1.5 | `auth.users` insert auto-creates a `profiles` row via `handle_new_user()`. |
| FR-1.6 | Email/password sign-in screen with friendly errors and loading state. |
| FR-1.7 | `<RequireAuth>` wrapper redirects unauthenticated users to `/login`. |
| FR-1.8 | App shell: sidebar with role-aware nav, signed-in profile chip, sign-out. |

### User stories

- **US-1.1** — *As a school staff member*, I can sign in with my email and password and land on the dashboard.
- **US-1.2** — *As any user*, my role is loaded into the client and used to control navigation visibility.

### Acceptance criteria

- `supabase db reset` applies all migrations and seed data without errors.
- Submitting invalid credentials shows the API error inline.
- Refreshing the dashboard preserves my session.

### Deliverables

- `supabase/migrations/2026050900000{1..4}_*.sql`, `supabase/seed.sql`
- `src/lib/supabase.ts`, `src/features/auth/*`, `src/components/layout/*`, `src/routes/router.tsx`

---

# Phase 2 — User Management *(Sprint 2)*

> Goal: school_head can create accounts, assign roles, deactivate users. **Status: ✅ implemented.**

### Functional requirements

| ID | Requirement |
|----|-------------|
| FR-2.1 | School-head-only `/admin/users` page lists all `profiles` with email, role, status. |
| FR-2.2 | "Invite user" form accepts name, email, role; calls Supabase Admin invite or signs them up server-side via Edge Function. |
| FR-2.3 | Toggle `is_active` flag deactivates a user (RLS denies all writes when `is_active = false`). |
| FR-2.4 | Edit profile (name, phone, avatar) for self; admins can edit all fields. |
| FR-2.5 | Reset password via Supabase magic-link / OTP. |
| FR-2.6 | Audit entry written to `activity_logs` for every user-mutation. |

### User stories

- **US-2.1** — *As a school head*, I can invite a teacher and assign them to a section.
- **US-2.2** — *As any signed-in user*, I can update my own name and phone number.
- **US-2.3** — *As a school head*, I can deactivate a former teacher so they can no longer log in.

### Acceptance criteria

- Non-`school_head` users get a 403-style empty state on `/admin/users`.
- Deactivated user's session is revoked on next request (use `auth.admin.signOut`).
- All writes appear in `activity_logs`.

---

# Phase 3 — Student Beneficiary Profiling & Health Records *(Sprints 3-4)*

> Goal: digitalize student records with BMI auto-classification and per-student QR codes. **Status: ✅ implemented.**

### Functional requirements

| ID | Requirement |
|----|-------------|
| FR-3.1 | CRUD for `school_years`, `sections` (admin only). |
| FR-3.2 | Student list view with search by name/LRN, filters by section, status, nutritional status, 4Ps flag. |
| FR-3.3 | Student detail page: profile, current section adviser, latest health record, history timeline, generated QR code. |
| FR-3.4 | Student create/edit form with validation (12-digit LRN, birthdate ≤ today, sex, guardian info). |
| FR-3.5 | QR payload = `{ lrn, sid }`; on student insert, `qr_code = base64(payload)`. |
| FR-3.6 | Health record entry form: height (cm) + weight (kg) + measurement_date + assessment_phase. BMI and `nutritional_status` auto-derived by trigger. |
| FR-3.7 | "Pre-feeding" baseline record required before student is eligible for cycle. |
| FR-3.8 | Bulk import via CSV (LRN, name, birthdate, sex, section); validation report shown before commit. |
| FR-3.9 | Print-friendly student card view (1 per page) with QR code, name, LRN, section. |

### User stories

- **US-3.1** — *As a coordinator*, I can enroll a new beneficiary and immediately download/print their QR card.
- **US-3.2** — *As a teacher*, I can record a student's monthly height/weight; the system classifies them automatically.
- **US-3.3** — *As a coordinator*, I can import an entire class roster from CSV.
- **US-3.4** — *As any user*, I can search students by partial name or LRN.

### Acceptance criteria

- BMI matches `weight_kg / (height_cm/100)^2` to two decimals.
- `nutritional_status` for `male, age 10y, BMI 12.0` = `severely_wasted`; `BMI 16.0` = `normal`; `BMI 22.0` = `obese`.
- Duplicate LRN insert returns 409-style error in UI.
- QR scanned by external scanner decodes to the same `lrn`.

### Libraries

- [`qrcode`](https://www.npmjs.com/package/qrcode) for generation
- `react-hook-form` + `zod` for forms
- `papaparse` for CSV import

---

# Phase 4 — QR Attendance with Offline Sync *(Sprints 5-6)*

> Goal: teachers scan QR codes on a phone; attendance logs survive offline. **Status: ✅ implemented.**

### Functional requirements

| ID | Requirement |
|----|-------------|
| FR-4.1 | Coordinator creates a `feeding_session` (cycle, date, meal, menu). |
| FR-4.2 | Teachers' "Scan" page opens device camera in browser via `getUserMedia` + `BarcodeDetector` (fallback: `html5-qrcode`). |
| FR-4.3 | Successful scan inserts an `attendance_record` (idempotent on `client_logged_id`). |
| FR-4.4 | UI shows scanned student name + status pill (✅ logged / ⚠️ duplicate / ❌ unknown). |
| FR-4.5 | **Offline mode:** writes go to IndexedDB queue (`idb-keyval`); UI shows "Pending sync (n)" badge. |
| FR-4.6 | On reconnect, queue flushes via batched RPC `sync_attendance(jsonb[])`; conflicts (duplicate `client_logged_id`) are silently skipped. |
| FR-4.7 | Manual entry fallback (search student → tap "Mark present") for damaged QR codes. |
| FR-4.8 | Session detail view lists attendees with timestamps + sync source (online / offline). |

### User stories

- **US-4.1** — *As a teacher*, I can scan 60 students in under 5 minutes during the lunch session.
- **US-4.2** — *As a teacher*, even if the school WiFi drops, my scans are not lost.
- **US-4.3** — *As a coordinator*, I can review who attended a given session.

### Acceptance criteria

- Airplane-mode test: scan 10 students → sync queue shows 10 → enable network → all 10 land in `attendance_records` exactly once.
- Two devices scanning the same student concurrently produce exactly one row (unique constraint enforces).
- Scanner closes cleanly when navigating away (no zombie camera).

### Libraries

- `idb-keyval` (offline queue)
- `html5-qrcode` (scanner fallback)
- Service worker via `vite-plugin-pwa` for offline shell

---

# Phase 5 — Inventory Management *(Sprints 7-8)*

> Goal: stock-in deliveries, automatic deduction on feeding sessions, expiry tracking. **Status: ✅ implemented.**

### Functional requirements

| ID | Requirement |
|----|-------------|
| FR-5.1 | CRUD for `inventory_categories` and `inventory_items` (admin). |
| FR-5.2 | Items page: table with stock, threshold, status pill (ok / low / out), filter by category. |
| FR-5.3 | "Record Delivery" wizard: header (date, supplier, ref#) + line items (item, qty, expiry). On save, trigger creates `stock_movements` and increments `current_stock`. |
| FR-5.4 | "Record Consumption" — link a feeding session to items consumed (qty per item); trigger decrements stock. |
| FR-5.5 | Manual adjustment form (waste, correction, expired) with mandatory reason. |
| FR-5.6 | Item history view: full ledger of `stock_movements` with running balance. |
| FR-5.7 | Expiry watch: items with batches expiring < 7 days emit a warning notification. |

### User stories

- **US-5.1** — *As a coordinator*, I can record a 50 kg rice delivery in three taps. |
- **US-5.2** — *As a school head*, I can see at a glance which items are below threshold. |
- **US-5.3** — *As a coordinator*, I can reconcile a physical count against the system ledger. |

### Acceptance criteria

- After a delivery of 50 kg + a consumption of 10 kg, item shows 40 kg current stock.
- Crossing the threshold from ok → low fires exactly one notification (verified by trigger test).
- Negative stock is impossible (CHECK constraint).

---

# Phase 6 — Notifications & Realtime Alerts *(Sprint 9)*

> Goal: a notification center that surfaces low stock, consecutive absences, expiring items. **Status: ✅ implemented.**

### Functional requirements

| ID | Requirement |
|----|-------------|
| FR-6.1 | Notification bell in app header with unread badge, populated via Supabase Realtime subscription on `notifications` filtered by `user_id = auth.uid()` or `user_id is null`. |
| FR-6.2 | Notification center page: list with severity icons, mark-as-read, mark-all-read, filter by type. |
| FR-6.3 | Server-side trigger `notify_low_stock` already shipped in Phase 1 — wire UI in this phase. |
| FR-6.4 | Daily edge function (cron via `pg_cron`) runs `detect_consecutive_absences(cycle, 3)` → inserts notification per flagged student to `school_head` + `coordinator`. |
| FR-6.5 | Browser push (Web Push API) — opt-in toggle in profile; service worker subscribes to a Supabase Realtime channel and shows OS notifications. |
| FR-6.6 | Notification deep-links to the relevant page (e.g., low stock → item history). |

### User stories

- **US-6.1** — *As a coordinator*, my browser shows a notification within 5 seconds of stock falling below threshold (even on another tab).
- **US-6.2** — *As a school head*, I'm alerted when any student has missed 3 consecutive feeding sessions.

### Acceptance criteria

- New notification appears in a second tab without page refresh (Realtime channel verified).
- Marking-read state persists across reload.
- The daily absence-detector cron fires at 06:00 PHT and writes the expected number of rows.

---

# Phase 7 — Reports & Dashboard *(Sprints 10-11)*

> Goal: DepEd-compliant SBFP forms, visual analytics. **Status: ✅ implemented.**

### Functional requirements

| ID | Requirement |
|----|-------------|
| FR-7.1 | Dashboard cards (live counts): active beneficiaries, today's attendance, low-stock items, open notifications, %-improved nutrition status. |
| FR-7.2 | Charts (Recharts): nutritional status distribution (donut), attendance trend (area), inventory consumption (stacked bar). Filterable by section + cycle. |
| FR-7.3 | **SBFP Form 1** (Master List of Beneficiaries) — print-ready PDF and Excel export. |
| FR-7.4 | **SBFP Form 2** (Daily Feeding Attendance Sheet) — per-section, per-week. |
| FR-7.5 | **SBFP Form 3** (Monthly Accomplishment Report) — auto-tallied meals served + nutritional improvement summary. |
| FR-7.6 | Pre/Mid/Post nutrition comparison report (drives `v_cycle_nutrition_progress`). |
| FR-7.7 | All reports respect role + section scope (teacher sees own section). |

### User stories

- **US-7.1** — *As a school head*, I can generate the monthly DepEd report in one click and email the PDF.
- **US-7.2** — *As a coordinator*, I can compare students' BMI improvement before vs. after the 120-day cycle.

### Acceptance criteria

- Generated PDF matches the official DepEd SBFP template visually (margins, headers, signature blocks).
- Excel export round-trips: opens in Excel + Google Sheets without warnings.
- Report data matches the underlying view's row counts.

### Libraries

- `recharts`
- `@react-pdf/renderer` (PDF) or server-side via Edge Function
- `xlsx` (Excel export)

---

# Phase 8 — Hardening, UAT, Deployment *(Sprint 12)* — **Status: ✅ implemented.**

### Functional requirements

| ID | Requirement |
|----|-------------|
| FR-8.1 | E2E smoke tests with Playwright covering each role's golden path. |
| FR-8.2 | Vitest unit tests for BMI classifier, age-in-months helper, attendance-sync queue. |
| FR-8.3 | Empty-state, error-state, and loading-state polish across all pages. |
| FR-8.4 | i18n scaffolding (English + Filipino) — translations file, `t()` helper. |
| FR-8.5 | Production deploy: hosted Supabase project, Vercel/Netlify build of the SPA, environment-driven config. |
| FR-8.6 | Backup strategy: nightly `pg_dump` to Supabase Storage + manual restore runbook. |
| FR-8.7 | UAT script signed off by the school head, coordinator, and one teacher. |

### Non-functional requirements (apply to every phase)

| ID | Requirement |
|----|-------------|
| NFR-1 | **Security:** All data access goes through RLS; service-role key never reaches the browser. |
| NFR-2 | **Performance:** P50 page load < 1.5 s on 4G, P95 < 3 s. Bundle code-split per route. |
| NFR-3 | **Accessibility:** WCAG 2.1 AA — color contrast ≥ 4.5:1, keyboard navigable, focus rings, semantic HTML. |
| NFR-4 | **Responsive:** Functional from 360 px wide up to 1920 px. |
| NFR-5 | **Observability:** All Supabase errors logged with user_id + entity context to `activity_logs`. |
| NFR-6 | **Privacy:** Student PII (LRN, address, guardian) only visible to authorized roles; no PII in logs. |
| NFR-7 | **Browser support:** Latest 2 versions of Chrome, Edge, Safari, Firefox. |

---

## Local development

```bash
# 1. start Supabase (already initialized)
supabase start

# 2. copy env (already done locally; commit only .env.example)
cp .env.example .env.local
# values are written into .env.local automatically when this project is set up

# 3. install + run
npm install
npm run dev      # → http://localhost:5373

# 4. reset DB (re-runs migrations + seed users)
npm run db:reset

# 5. regenerate TS types from live schema
npm run gen:types
```

### Local Supabase URLs

| Service | URL |
|---------|-----|
| Studio  | http://127.0.0.1:54523 |
| API     | http://127.0.0.1:54521 |
| Mailpit | http://127.0.0.1:54524 |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:54522/postgres` |
| Vite app | http://localhost:5373 |

### Demo accounts

Loaded by `supabase/seed.sql` on every `db:reset`. Password for all three: **`password123`**.

| Role | Email | Sees |
|------|-------|------|
| School head | `head@fumes.local` | full nav + admin |
| Coordinator | `coord@fumes.local` | dashboard, students, attendance, inventory, reports, notifications |
| Teacher | `teacher@fumes.local` | dashboard, students, attendance, notifications |

---

## Database overview

```
profiles ──▶ sections ──▶ students ──▶ health_records
   │            ▲              │
   │            │              ├──▶ attendance_records ◀── feeding_sessions ◀── feeding_cycles ◀── school_years
   │            │              │
   │            │              └──▶ qr_code (auto-generated)
   │            │
   ▼            ▼
notifications  inventory_items ◀── stock_movements ◀── stock_delivery_items ◀── stock_deliveries
                      ▲                                                           
                      └──── session_consumption ────────────── feeding_sessions
```

17 tables · 10 enums · 4 views · 9 triggers · 3 SECURITY DEFINER functions · full RLS.

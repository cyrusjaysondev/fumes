# User Acceptance Testing — FUMES SBFP Monitoring

**Capstone deliverable** — sign-off required before go-live.

| | Name | Role | Date | Signature |
|---|---|---|---|---|
| Tester 1 | _________________________ | School Head | __________ | _________________________ |
| Tester 2 | _________________________ | School Nutrition Coordinator | __________ | _________________________ |
| Tester 3 | _________________________ | Class Adviser (Teacher) | __________ | _________________________ |

> Pass criteria: **all P0 cases pass**; ≤ 2 P1 issues open with workaround; **0 P0 issues open**.

Issue priorities:
- **P0** Blocks the SBFP workflow (login, attendance, reporting).
- **P1** Significant inconvenience but a workaround exists.
- **P2** Cosmetic or minor.

---

## Pre-conditions

- [ ] Hosted Supabase project provisioned, migrations applied, demo data minimal.
- [ ] SPA deployed at the agreed URL (`https://fumes-feeding.example.org`).
- [ ] One school_head, one coordinator, one teacher account created.
- [ ] At least one section ("Grade 5 — Mabini") with the teacher as adviser.
- [ ] At least 5 enrolled students assigned to that section, all with baseline (pre_feeding) BMI records.
- [ ] One inventory item ("Rice (regular)") with stock ≥ 30 kg and threshold 25 kg.
- [ ] Tablet or phone with rear camera + the student's printed QR card.

---

## P0 — Critical scenarios

### UAT-1 · Login and role-based access (school_head)

Steps:
1. Open the production URL.
2. Sign in as `<head email>`.
3. Confirm sidebar shows **Admin** section (Users, School Years, Sections, Feeding Cycles).
4. Sign out.

Expected:
- ✅ Lands on Dashboard with KPI cards populated.
- ✅ Admin section visible.
- ✅ Sign-out returns to /login.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

### UAT-2 · Coordinator enrolls a student and prints QR card

Steps:
1. Sign in as coordinator.
2. **Students → Enroll student**: fill LRN, name, birthdate, sex, section.
3. After save, on the student's detail page click **Print card**.

Expected:
- ✅ Student appears in /students list immediately.
- ✅ Detail page shows the QR code.
- ✅ Print page renders one A6 card with header, QR, name, LRN, section.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

### UAT-3 · Teacher records baseline health (BMI auto-classifies)

Steps:
1. Sign in as teacher.
2. Open a student's detail page.
3. Click **Add record**, enter h=120 cm, w=18 kg, phase = pre-feeding, save.

Expected:
- ✅ BMI computed to 12.5 in the live preview.
- ✅ Status preview shows **Severely Wasted**.
- ✅ After save, the row appears in the timeline with the same values.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

### UAT-4 · QR-based attendance happy path

Steps:
1. Sign in as coordinator. **Attendance → New session** — date today, lunch, "Arroz caldo".
2. Hand a tablet to a teacher; sign in as teacher; open the new session; **Open scanner**.
3. Allow camera; scan three printed QR cards in sequence.

Expected:
- ✅ Each scan flashes "✅ logged" within 1 s.
- ✅ Re-scanning the same student flashes "⚠ already in".
- ✅ Returning to the session detail shows all 3 attendees with `online` source.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

### UAT-5 · Offline scan + reconnect sync

Steps:
1. Continue UAT-4.
2. Disable Wi-Fi on the tablet (airplane mode).
3. Scan 5 more student cards.
4. Re-enable Wi-Fi.

Expected:
- ✅ While offline: status pill flips to **Offline**, the queue counter increases on each scan.
- ✅ Within 5 s of reconnect, the queue counter drops to 0.
- ✅ On the desktop session detail, all 5 new attendees appear with source `offline ↑`.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

### UAT-6 · Inventory delivery and consumption

Steps:
1. Sign in as coordinator. **Inventory → Record delivery** — 50 kg of "Rice (regular)" with expiry 30 days out.
2. After save, open the lunch session from UAT-4.
3. Click **Record consumption** — add 5 kg of rice.

Expected:
- ✅ After delivery, item shows on-hand 50 kg in the inventory table.
- ✅ Item ledger shows `stock_in +50, balance 50`.
- ✅ After consumption, ledger has a new row `consumption -5, balance 45`.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

### UAT-7 · Low-stock notification fires in real time

Steps:
1. Open two browser windows: tab A as school_head viewing /notifications, tab B as coordinator on /inventory/<rice id>.
2. In tab B click **Adjust** → waste 30 kg with reason "spoilage".

Expected:
- ✅ Tab B shows resulting balance ≤ threshold.
- ✅ Tab A's bell badge increments within 5 s without refresh, dropdown shows the new low-stock notification.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

### UAT-8 · DepEd-compliant report export

Steps:
1. **Reports → SBFP Form 1**.
2. Select a section.
3. Click **Excel** → file downloads.
4. Click **Print** → opens a formatted page; press Ctrl/Cmd-P.

Expected:
- ✅ Excel opens cleanly in Excel and Google Sheets, columns match DepEd template (LRN, Last Name, First Name, Sex, Birthdate, Grade, Section, 4Ps, Baseline BMI, Classification).
- ✅ Print preview shows DepEd header, table, and signatory block on a single A4 page (or paginated cleanly for ≤ 200 students).

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

### UAT-9 · Monthly accomplishment report

Steps:
1. **Reports → SBFP Form 3**.
2. Select the current month.
3. Verify summary cards: Beneficiaries, Feeding days, Total meals, Daily avg.
4. Export Excel.

Expected:
- ✅ Numbers match a manual recount of sessions + attendees.
- ✅ Excel has 3 sheets: Summary, Sessions, Consumption.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

## P1 — Important scenarios

### UAT-10 · Bulk CSV import

Steps:
1. **Students → Import CSV** → download template → fill 3 students → re-upload → review → commit.

Expected:
- ✅ Validation errors appear with red banner per row before commit.
- ✅ All-valid commit imports the rows; errors block partial commit.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

### UAT-11 · Filipino UI

Steps:
1. Click the language toggle in the header → switch to **Filipino**.

Expected:
- ✅ Sidebar labels translate (Mga Mag-aaral, Pagdalo, Imbentaryo, etc.).
- ✅ Choice persists after refresh.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

### UAT-12 · Mobile responsive

Steps:
1. On a phone (390 × 844 viewport), navigate Dashboard → Students → Student detail → Attendance → Scan.

Expected:
- ✅ Sidebar and tables remain usable; nothing overflows horizontally.
- ✅ Scanner camera fills the available width.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

### UAT-13 · Deactivated user is locked out

Steps:
1. As school_head: Admin → Users → deactivate the test teacher.
2. As that teacher in another tab, refresh and try to add a health record.

Expected:
- ✅ Within one request, write attempts return RLS errors; reads of role-protected pages may still cache briefly but mutations are blocked.

Result: ☐ Pass ☐ Fail · Notes: _______________________________________

---

## P2 — Polish

| ID | Scenario | Pass / Fail |
|---|---|---|
| UAT-14 | Empty states on each page render gracefully (no students yet, no sessions, no inventory) | ☐ |
| UAT-15 | Sign-out clears the session and redirects to /login | ☐ |
| UAT-16 | Forgot-password sends a Mailpit email in dev / real email in prod | ☐ |
| UAT-17 | Audit trail in `activity_logs` records all profile changes | ☐ |
| UAT-18 | Charts render with appropriate empty messages on the Dashboard when there's no data | ☐ |

---

## Open issues

| # | Severity | Description | Assignee | Status |
|---|---|---|---|---|
|  |  |  |  |  |

---

## Sign-off

The undersigned confirm that:

- [ ] All P0 scenarios above pass on the production deployment.
- [ ] No P0 issues remain open.
- [ ] The system has been demonstrated to the panel.
- [ ] Training has been delivered to the school_head, coordinator, and at least one class adviser.
- [ ] [DEPLOY.md](DEPLOY.md) and [RUNBOOK.md](RUNBOOK.md) have been reviewed by the school's ICT coordinator.

| | Name | Signature | Date |
|---|---|---|---|
| Capstone Adviser | Darlyn S. Papica | _________________________ | __________ |
| Program Head | Lloyd B. Lomoljo | _________________________ | __________ |
| School Head (FUMES) | _________________________ | _________________________ | __________ |

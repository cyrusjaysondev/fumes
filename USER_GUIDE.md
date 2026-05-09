# FUMES SBFP — User Guide

**Francisco Ubay Memorial Elementary School — School-Based Feeding Program Monitoring System**

This guide walks each user through the system, with the **Feeding Program Coordinator** as the primary focus. The full guide is also available **inside the app** — sign in and click **Help & Guide** in the sidebar (search + diagrams render natively). Diagrams in this Markdown file also render automatically on GitHub/GitLab, or in VS Code with the *Markdown Preview Mermaid Support* extension.

---

## Table of Contents

1. [Who uses the system](#1-who-uses-the-system)
2. [Getting started — Login](#2-getting-started--login)
3. [Coordinator daily workflow (big picture)](#3-coordinator-daily-workflow-big-picture)
4. [Setup before a feeding cycle](#4-setup-before-a-feeding-cycle)
5. [Enrolling students & printing QR cards](#5-enrolling-students--printing-qr-cards)
6. [Running a feeding session](#6-running-a-feeding-session)
7. [Inventory management](#7-inventory-management)
8. [Notifications & alerts](#8-notifications--alerts)
9. [Generating DepEd reports](#9-generating-deped-reports)
10. [Quick reference for Teachers & School Head](#10-quick-reference-for-teachers--school-head)
11. [Troubleshooting](#11-troubleshooting)

---

## 1. Who uses the system

There are three roles. Each one sees only the menus they need; everyone shares the **bell** for notifications and the **language toggle (English / Filipino)** in the header.

```mermaid
%%{init: {'flowchart': {'htmlLabels': true, 'nodeSpacing': 60, 'rankSpacing': 70}}}%%
flowchart LR
  U([User signs in]) --> R{Role on<br/>profile}
  R -->|school_head| SH["<b>School Head</b><br/>Everything<br/>+ Users<br/>+ Activity Logs<br/>+ Announcements"]
  R -->|coordinator| CO["<b>Coordinator</b><br/>Students · Attendance<br/>Inventory · Reports<br/>School Years<br/>Sections · Cycles"]
  R -->|teacher| TE["<b>Teacher</b><br/>Dashboard<br/>Students<br/>Attendance scanner<br/>Health records"]

  classDef sh fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef co fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef te fill:#fef3c7,stroke:#d97706,color:#78350f
  class SH sh
  class CO co
  class TE te
```

| Role | Main job | Sees in sidebar |
|------|----------|-----------------|
| **School Head** | Manages user accounts, approves cycles, signs DepEd reports, posts school-wide announcements. | Dashboard · Students · Attendance · Inventory · Reports · Admin (Users, School Years, Sections, Feeding Cycles, Activity Logs) · Help · Profile |
| **Coordinator** | Day-to-day program ownership: students, sessions, stocks, reports. | Dashboard · Students · Attendance · Inventory · Reports · Admin (School Years, Sections, Feeding Cycles) · Help · Profile |
| **Teacher** | Records attendance and BMI for the section they advise. | Dashboard · Students · Attendance · Help · Profile |

---

## 2. Getting started — Login

```mermaid
%%{init: {'flowchart': {'htmlLabels': true, 'nodeSpacing': 50, 'rankSpacing': 55}}}%%
flowchart TD
  Start([Open the<br/>system URL]) --> Login[/"Login screen"/]
  Login --> Enter["Enter email<br/>+ password"]
  Enter --> Check{Credentials<br/>valid?}
  Check -- no --> Err["Red error<br/>under the form"]
  Err --> Enter
  Check -- yes --> Dash[/"Dashboard<br/>loads"/]
  Dash --> Side["Sidebar shows<br/>menus for<br/>your role"]
```

**First-time login:**

1. Your School Head will share an email + a one-time temporary password.
2. Sign in once, then open **Profile** (avatar in the bottom-left of the sidebar) → **Change password**.
3. Optional: under **Profile → Desktop notifications**, click **Turn on** so the browser pings you when stock is low or a student misses 3+ sessions.
4. Optional: change the language with the **English / Filipino** toggle in the top-right header.

> 💡 If you forget your password, click **Forgot?** next to the password field on the login screen. The reset link goes to your inbox (in local development it lands in **Mailpit** at http://127.0.0.1:54524).

---

## 3. Coordinator daily workflow (big picture)

This is the rhythm of a typical feeding day. Use it as a checklist.

```mermaid
%%{init: {'flowchart': {'htmlLabels': true, 'nodeSpacing': 55, 'rankSpacing': 65}}}%%
flowchart TD
  M([Morning]) --> A1["Open Dashboard<br/>check KPI cards"]
  A1 --> A2{Any open<br/>notifications?}
  A2 -- yes --> A3["Resolve<br/>low-stock or<br/>absence alerts"]
  A2 -- no --> B1
  A3 --> B1["Create today's<br/>feeding session"]
  B1 --> B2["Assign menu<br/>+ confirm cycle"]
  B2 --> C([Mealtime])
  C --> C1["Teachers scan<br/>QR cards"]
  C1 --> C2["Coordinator<br/>monitors<br/>attendees live"]
  C2 --> D([After meal])
  D --> D1["Record<br/>consumption<br/>vs. session"]
  D1 --> D2["Check stock<br/>+ schedule<br/>deliveries"]
  D2 --> E([End of week])
  E --> E1["SBFP Form 2<br/>Daily Attendance"]
  E1 --> E2([End of month])
  E2 --> E3["SBFP Form 3<br/>Monthly<br/>Accomplishment"]
  E3 --> E4["Pre/Mid/Post<br/>Nutrition Progress"]
```

---

## 4. Setup before a feeding cycle

Do this **once** at the start of the school year, then again whenever a new cycle begins. Both **School Head** and **Coordinator** can manage school years, sections, and cycles — only **School Head** can manage user accounts and view activity logs.

```mermaid
%%{init: {'flowchart': {'htmlLabels': true, 'nodeSpacing': 50, 'rankSpacing': 70}}}%%
flowchart LR
  SY["School Year<br/>created"] --> SE["Sections<br/>+ advisers"]
  SE --> ST["Students enrolled<br/>per section"]
  ST --> BL["Pre-feeding BMI<br/>per student"]
  BL --> CY["Feeding Cycle<br/>opened<br/>start + end date"]
  CY --> RD["Inventory stocked<br/>via Record Delivery"]
  RD --> READY([Ready for<br/>daily sessions])

  classDef shco fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
  class SY,SE,ST,CY,RD shco
```

**Coordinator checklist before Day 1:**

- [ ] All beneficiaries enrolled and assigned to a section.
- [ ] Every beneficiary has a **pre-feeding** BMI record (required for cycle eligibility — the Students list shows a **Pending baseline** chip for anyone still missing it).
- [ ] QR cards printed and distributed to class advisers.
- [ ] Initial stock recorded via **Inventory → Record Delivery**.
- [ ] A feeding cycle is open in **Admin → Feeding Cycles** with status set to **Active**.

---

## 5. Enrolling students & printing QR cards

Two ways to add students: **one at a time** or **bulk CSV import**.

```mermaid
%%{init: {'flowchart': {'htmlLabels': true, 'nodeSpacing': 55, 'rankSpacing': 65}}}%%
flowchart TD
  Start([Click Students]) --> Pick{One student<br/>or many?}

  Pick -- one --> F1["Click<br/>Enroll student"]
  F1 --> F2["Fill in:<br/>LRN (12 digits)<br/>Name, birthdate<br/>Sex, section<br/>Guardian, 4Ps"]
  F2 --> F3[Save]
  F3 --> F4["Detail page opens<br/>QR auto-generated"]

  Pick -- many --> C1["Click<br/>Import CSV"]
  C1 --> C2["Download<br/>template"]
  C2 --> C3["Fill rows<br/>save as .csv"]
  C3 --> C4["Upload file"]
  C4 --> C5{Validation<br/>report}
  C5 -- errors --> C6["Fix red rows<br/>re-upload"]
  C6 --> C4
  C5 -- all green --> C7["Commit<br/>import"]
  C7 --> C8["Students added<br/>QR codes ready"]

  F4 --> P["Click Print card<br/>1 per A6 page"]
  C8 --> P
  P --> END([Hand out cards<br/>to class advisers])
```

**Tips:**

- LRN must be exactly **12 digits**. The form rejects duplicates instantly.
- After saving, the system generates a unique QR code automatically — you don't create it.
- The **Students list filters**: search by name/LRN, plus dropdowns for section, enrollment status, nutritional status, the 4Ps checkbox, and an **Eligibility** filter (Eligible vs. Pending baseline).
- You can **edit** or **delete** a student directly from their detail page.

---

## 6. Running a feeding session

A feeding session is one meal on one day. The coordinator creates it; teachers do the scanning.

```mermaid
%%{init: {'sequence': {'wrap': true, 'width': 180, 'actorMargin': 90, 'messageMargin': 45}}}%%
sequenceDiagram
  autonumber
  actor C as Coordinator
  actor T as Teacher
  participant SYS as System
  participant DB as Database

  C->>SYS: Attendance → New session
  C->>SYS: Pick cycle, date,<br/>meal, menu
  SYS->>DB: Insert feeding_session
  DB-->>SYS: session id
  SYS-->>C: Session ready

  Note over T: Mealtime
  T->>SYS: Open session → Scan
  T->>SYS: Allow camera
  loop For each beneficiary
    T->>SYS: Point at QR card
    SYS->>DB: Insert<br/>attendance_record
    alt Online
      DB-->>SYS: ✅ logged
    else Offline
      SYS->>SYS: Queue in IndexedDB<br/>"Pending sync (n)"
    end
    SYS-->>T: ✅ / ⚠ / ❌ flash
  end

  Note over SYS: Network restored
  SYS->>DB: Bulk-flush queue
  DB-->>SYS: Synced

  C->>SYS: Open session detail
  SYS-->>C: Live attendees list<br/>(online / offline ↑)
```

**Coordinator's part:**

1. **Attendance → New session.**
2. Pick the active cycle, today's date, the meal (breakfast / lunch / snack), and type the menu (e.g., *"Arroz caldo"*).
3. Save. Teachers can now scan.
4. Watch the session detail — you'll see attendees appear live, with an **online** or **offline ↑** badge per row showing how each scan reached the cloud.

**If a QR is damaged:** open the session → **Open scanner**. The right-hand panel of the scan page has a **Manual entry** search — type a partial name or LRN and tap **Mark present**.

**If you need to fix a session:** the session detail page lets you **Edit** (change the menu / meal type) or **Delete** (removes the session and all its attendance). Removing one attendee is also one click via the **✕** next to their row.

---

## 7. Inventory management

Three actions feed into the same stock ledger: **Delivery (in)**, **Consumption (out)**, **Adjustment (correction)**. The system updates `current_stock` automatically and warns you when stock crosses the threshold.

```mermaid
%%{init: {'flowchart': {'htmlLabels': true, 'nodeSpacing': 55, 'rankSpacing': 70}}}%%
flowchart TD
  subgraph IN[Stock comes in]
    D1["Inventory →<br/>Record Delivery"] --> D2["Header:<br/>date, supplier,<br/>ref #"]
    D2 --> D3["Line items:<br/>item, qty, expiry"]
    D3 --> D4[Save]
  end

  subgraph OUT[Stock goes out]
    C1["Open a<br/>feeding session"] --> C2["Click Record<br/>consumption"]
    C2 --> C3["Enter qty<br/>per item"]
    C3 --> C4[Save]
  end

  subgraph ADJ[Corrections]
    A1["Item page<br/>→ Adjust"] --> A2["Pick reason:<br/>waste / correction<br/>/ expired"]
    A2 --> A3["Enter qty<br/>+ note"]
    A3 --> A4[Save]
  end

  D4 --> L[("Stock ledger<br/>auto-updated")]
  C4 --> L
  A4 --> L

  L --> CHK{current_stock<br/>≤ threshold?}
  CHK -- yes --> N["🔔 Low-stock alert<br/>school_head<br/>+ coordinator"]
  CHK -- no --> OK([No alert])
  L --> H["Item history<br/>full ledger<br/>+ running balance"]
```

**Daily inventory rhythm:**

| When | Action |
|------|--------|
| When a delivery arrives | **Inventory → Record Delivery** with supplier, reference number, and per-item expiry dates. |
| Right after each meal | Open the session → **Record consumption** with quantities used. |
| End of day | Inventory home page — items at the top are color-coded: **green OK**, **amber Low**, **red Out**. |
| Spoilage / count mismatch | Open the item → **Adjust** with type (Correction / Waste / Expired) + a required reason. |
| Need to see all past deliveries | **Inventory → Deliveries** lists every delivery; click one to see the line items + supplier. |

**Editing items & categories.** Add new items via **New item**, manage groupings with **Categories** (rename, add, delete). Each item has **Edit** + **Archive / Restore** actions on its detail page.

> ⚠️ The system **prevents negative stock**. If consumption would push an item below zero, the save is blocked — record a delivery first or correct the quantity.

---

## 8. Notifications & alerts

The bell in the header turns red when something needs your attention. There are four trigger types:

```mermaid
%%{init: {'flowchart': {'htmlLabels': true, 'nodeSpacing': 55, 'rankSpacing': 70}}}%%
flowchart LR
  T1["Stock crosses<br/>threshold<br/>(DB trigger)"] --> N[(Notifications)]
  T2["Batch expiring<br/>≤ 7 days<br/>cron 06:15 PHT"] --> N
  T3["3+ consecutive<br/>absences<br/>cron 06:00 PHT"] --> N
  T4["School Head<br/>broadcast"] --> N

  N --> RT["Supabase<br/>Realtime"]
  RT --> Bell["🔔 Bell badge<br/>+ dropdown"]
  RT --> Push["OS desktop<br/>notification<br/>(opt-in)"]
  Bell --> Page[/"Notifications<br/>page"/]
  Page --> Open{Click row}
  Open --> Deep["Deep-link to:<br/>item · student<br/>· session"]
```

**What to do with each type:**

- **Low stock** → click through to the item; record a delivery or schedule one.
- **Expiring soon** → plan menus that use the item before expiry, or open **Adjust → Expired** if it's already past date.
- **Consecutive absence** → click to open the student → coordinate with the class adviser to follow up with the family.
- **Broadcast (Announcement)** → read; mark as read.

**Run a check on demand.** School heads and coordinators can trigger the absence + expiry checks manually from the **Notifications** page (no need to wait for the next morning's cron). The button is labeled **Run checks now**.

**Post an announcement.** School heads see a **Post announcement** button at the top of the Notifications page. Type a title + message, set severity (info / warning / critical) — every signed-in user sees it on their next refresh (or instantly if they have the page open).

---

## 9. Generating DepEd reports

The system produces all three SBFP forms plus the Pre/Mid/Post progress comparison. Reports live under **Reports** in the sidebar (school_head + coordinator only).

```mermaid
%%{init: {'flowchart': {'htmlLabels': true, 'nodeSpacing': 55, 'rankSpacing': 65}}}%%
flowchart TD
  R[/"Reports page"/] --> Pick{Pick the report}
  Pick --> F1["SBFP Form 1<br/>Master List"]
  Pick --> F2["SBFP Form 2<br/>Daily Attendance"]
  Pick --> F3["SBFP Form 3<br/>Monthly<br/>Accomplishment"]
  Pick --> P["Pre/Mid/Post<br/>Nutrition Progress"]

  F1 --> X1["Filter:<br/>section"]
  F2 --> X2["Filter:<br/>section<br/>+ week start"]
  F3 --> X3["Filter:<br/>month"]
  P --> X4["Filter:<br/>section"]

  X1 & X2 & X3 & X4 --> Preview["Preview<br/>on screen"]
  Preview --> Out{Export}
  Out --> XLSX["📊 Excel<br/>multi-sheet<br/>workbook"]
  Out --> Print["🖨 Print page<br/>→ Save as PDF"]

  XLSX --> Sub[Submit to DepEd]
  Print --> Sign["School Head<br/>signs the printout"]
  Sign --> Sub
```

**When to run each report:**

| Report | Frequency | Filters available | Used for |
|--------|-----------|-------------------|----------|
| SBFP Form 1 — Master List | Once per cycle (and on any new enrollment) | Section | Beneficiary roster submission. |
| SBFP Form 2 — Daily Feeding Attendance Sheet | Weekly | Section + week start (Mon-Fri grid) | Per-section attendance audit. |
| SBFP Form 3 — Monthly Accomplishment | Monthly | Month | DepEd monthly compliance report. |
| Pre/Mid/Post Progress | After each phase BMI is captured | Section | Demonstrate nutrition impact. |

**Dashboard charts** are also filterable by **cycle + section** (top of the Dashboard page).

> ✅ Numbers in every report are pulled live from the database — no manual tallying. If a number looks off, click into the underlying session, attendance, or health record to investigate.

> 📄 The **Print** button opens a clean A4 layout in a new tab and triggers the browser's print dialog automatically. Choose **Save as PDF** to email the file to the division office, or print directly for signature.

---

## 10. Quick reference for Teachers & School Head

### 👨‍🏫 Teacher (Class Adviser)

```mermaid
%%{init: {'flowchart': {'htmlLabels': true, 'nodeSpacing': 50, 'rankSpacing': 60}}}%%
flowchart LR
  L[Login] --> D[Dashboard]
  D --> S["Students<br/>(my section)"]
  S --> H["Add Health Record<br/>height + weight"]
  H --> A["BMI<br/>auto-classified"]
  D --> AT[Attendance]
  AT --> SC["Open Scanner<br/>at mealtime"]
  SC --> CAM["Scan QR cards<br/>(camera)"]
  SC --> MN["Manual entry<br/>(damaged QR)"]
```

**Key tasks:** record monthly BMI for your section, scan QR cards during meals (camera + manual fallback), follow up on absence alerts that mention your students. You see the same Students list as everyone — use the **Section** filter to narrow to your class.

### 🏫 School Head

```mermaid
%%{init: {'flowchart': {'htmlLabels': true, 'nodeSpacing': 55, 'rankSpacing': 65}}}%%
flowchart LR
  L[Login] --> D[Dashboard]
  D --> AD[Admin menu]
  AD --> US["Users<br/>invite · deactivate<br/>reset password"]
  AD --> SY[School Years]
  AD --> SC["Sections<br/>+ advisers"]
  AD --> CY["Feeding Cycles<br/>open / close"]
  AD --> AL["Activity Logs<br/>(audit trail)"]
  D --> R["Reports<br/>review + sign"]
  D --> N["Notifications<br/>Post announcement"]
```

**Key tasks:** create user accounts, open/close feeding cycles, sign DepEd reports, post school-wide announcements, audit who changed what (Activity Logs).

---

## 11. Troubleshooting

| Problem | Try this |
|---------|----------|
| 🔒 *"Access denied"* on a page | Your role doesn't include this page. The sidebar already hides what you can't access — if you reached it via a direct link, ask the School Head to verify your role. |
| 📷 Camera won't open on the scanner | The browser camera needs **HTTPS** or **localhost**. Plain `http://192.168.x.x` is blocked. Open the app on the same machine running Vite, or set up HTTPS for LAN testing. Also: allow camera permission and make sure no other app is holding it. iPhones must use **Safari**. |
| ⏳ Scans show "Pending sync (n)" | You're offline. Keep scanning — entries are saved on the device. Reconnect Wi-Fi and the queue flushes automatically within ~5 seconds. |
| ⚠️ "Duplicate LRN" when enrolling | Another student already has that LRN. Search the existing Students list first. |
| 📉 Low-stock notification not firing | Open the item and check its **Minimum threshold** — must be greater than 0 and the current stock must cross *down through* it. Use **Adjust** to test. |
| 📄 Print page looks misaligned | Use the latest Chrome/Edge/Safari for printing; set scale to 100%, A4 paper, default margins. The print page header includes school + DepEd branding automatically. |
| 🚫 Stock save blocked with "negative stock" | A consumption would push the item below zero. Record a delivery first, or correct the consumption quantity. |
| 🌐 Sidebar in wrong language | Click the **English / Filipino** toggle in the header. The choice is remembered per device. |
| 🔔 Desktop notification didn't appear | Open **Profile → Desktop notifications** — confirm browser permission is **granted** and the toggle is on. Tabs in private/incognito mode can't show desktop notifications. |
| 🟠 Demo data missing | Run `npm run demo:seed` from the project root — it's safe to re-run any time. |

---

## Need help?

- **In-app:** click **Help & Guide** in the sidebar to read this guide with searchable headings.
- **Reset password:** Login screen → **Forgot?** (next to the password field).
- **System issues / outages:** contact the school's **ICT Coordinator**.
- **Program/policy questions:** contact the **School Head**.

---

*This guide pairs with [FLOWS.md](FLOWS.md) (technical diagrams) and [PHASES.md](PHASES.md) (full requirements). For deployment + recovery, see [RUNBOOK.md](RUNBOOK.md).*

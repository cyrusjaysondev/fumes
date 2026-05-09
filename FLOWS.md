# System Flows

Visual companion to [PHASES.md](PHASES.md). All diagrams are Mermaid — GitHub renders them inline; in VS Code, install the *Markdown Preview Mermaid Support* extension.

---

## 1. Sitemap & role-based access

```mermaid
flowchart TD
  Login([/login]) -->|signed in| Shell

  Shell{App Shell<br/>RequireAuth}
  Shell --> Dash[/Dashboard/]
  Shell --> Students[/Students/]
  Shell --> Attendance[/Attendance/]
  Shell --> Inventory[/Inventory/]
  Shell --> Reports[/Reports/]
  Shell --> Notif[/Notifications/]
  Shell --> Profile[/Profile/]
  Shell --> Admin[/Admin/]

  Students --> StudentList[List + filters]
  Students --> StudentNew[New / Import CSV]
  Students --> StudentDetail[Detail + QR + History]
  StudentDetail --> HealthEntry[Add Health Record]

  Attendance --> Sessions[Sessions list]
  Attendance --> Scan[QR Scanner]
  Attendance --> Manual[Manual log]
  Sessions --> SessionDetail[Session attendees]

  Inventory --> Items[Items + stock]
  Inventory --> Delivery[Record Delivery]
  Inventory --> Consume[Record Consumption]
  Inventory --> Adjust[Adjustment]
  Items --> ItemHistory[Item ledger]

  Reports --> Form1[SBFP Form 1]
  Reports --> Form2[SBFP Form 2]
  Reports --> Form3[SBFP Form 3]
  Reports --> ProgressR[Pre/Mid/Post progress]

  Admin --> Users[Users]
  Admin --> SchoolYear[School Years]
  Admin --> Sections[Sections]
  Admin --> Cycles[Feeding Cycles]

  classDef sh fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef co fill:#dcfce7,stroke:#16a34a,color:#14532d
  classDef te fill:#fef3c7,stroke:#d97706,color:#78350f
  classDef sf stroke-dasharray: 4 3

  class Admin,Users,SchoolYear,Sections,Cycles sh
  class StudentNew,Delivery,Consume,Adjust,Sessions,Cycles co
  class Scan,Manual,HealthEntry te
```

**Legend:** 🟦 school_head only · 🟩 school_head + coordinator · 🟧 all staff (incl. teacher).

---

## 2. Authentication flow

```mermaid
flowchart LR
  A[User opens app] --> B{Session in<br/>localStorage?}
  B -- no --> L[/login page/]
  L --> C[supabase.auth<br/>signInWithPassword]
  C -->|error| L
  C -->|ok| D[Set session in<br/>AuthContext]
  D --> E[Fetch profiles row<br/>by auth.uid]
  E --> F{role?}
  F -- school_head --> G[Full nav + admin]
  F -- coordinator --> H[Ops nav]
  F -- teacher --> I[Limited nav]
  B -- yes --> D

  G & H & I --> Z[Dashboard]
```

---

## 3. Student lifecycle

```mermaid
stateDiagram-v2
  [*] --> Enrolled : Coordinator enrolls<br/>(LRN + section)
  Enrolled --> Baseline : Pre-feeding<br/>BMI recorded
  Baseline --> Active : Cycle starts
  Active --> Active : Daily QR scans<br/>+ monthly health records
  Active --> Mid : Mid-feeding<br/>BMI recorded
  Mid --> Active
  Active --> Endline : Post-feeding<br/>BMI recorded
  Endline --> Graduated : Year ends
  Endline --> Active : New cycle
  Active --> Transferred : Moved to other school
  Active --> Dropped : Withdrew
  Graduated --> [*]
  Transferred --> [*]
  Dropped --> [*]
```

---

## 4. Health record entry & auto-classification

```mermaid
flowchart TD
  T[Teacher opens<br/>student detail] --> F[Add Health Record form]
  F --> V{Validate<br/>height & weight}
  V -- invalid --> F
  V -- ok --> I[INSERT health_records]
  I --> TR[Trigger:<br/>fill_health_record_defaults]
  TR --> A[age_in_months ←<br/>age fn]
  TR --> B[bmi ← computed col]
  TR --> C[nutritional_status ←<br/>classify_nutritional_status]
  C --> R[(health_records row)]
  R --> UI[Timeline updated<br/>+ status pill colored]
```

---

## 5. QR attendance with offline sync

```mermaid
sequenceDiagram
  autonumber
  actor T as Teacher
  participant UI as Scan Page
  participant Q as IndexedDB queue
  participant SB as Supabase
  participant DB as Postgres

  T->>UI: Open scanner
  UI->>UI: getUserMedia()
  loop For each student
    T->>UI: Point camera at QR
    UI->>UI: Decode payload {lrn, sid}
    alt Online
      UI->>SB: insert attendance_records<br/>(unique session_id+student_id)
      SB->>DB: write
      DB-->>SB: ok / 23505 duplicate
      SB-->>UI: ack
      UI-->>T: ✅ "Logged" / ⚠️ "Already in"
    else Offline
      UI->>Q: enqueue {client_logged_id, ...}
      UI-->>T: ✅ "Queued (n)"
    end
  end

  Note over UI,SB: Connection restored
  UI->>Q: drain queue
  UI->>SB: rpc sync_attendance(jsonb[])
  SB->>DB: bulk insert ON CONFLICT DO NOTHING
  DB-->>SB: rows inserted
  SB-->>UI: result
  UI->>Q: clear synced entries
  UI-->>T: 🟢 "All synced"
```

---

## 6. Inventory: delivery → consumption → low-stock alert

```mermaid
flowchart TD
  subgraph In[Stock-in]
    D1[Coordinator opens<br/>Record Delivery] --> D2[Add line items]
    D2 --> D3[INSERT stock_delivery_items]
    D3 --> D4[Trigger: apply_delivery_item]
    D4 --> D5[INSERT stock_movements +qty]
  end

  subgraph Out[Consumption]
    C1[Coordinator records<br/>session consumption] --> C2[INSERT session_consumption]
    C2 --> C3[Trigger: apply_session_consumption]
    C3 --> C4[INSERT stock_movements −qty]
  end

  D5 --> M[Trigger: apply_stock_movement<br/>UPDATE inventory_items.current_stock]
  C4 --> M
  M --> N{stock ≤<br/>threshold?}
  N -- no --> END([done])
  N -- yes --> NT[Trigger: notify_low_stock]
  NT --> NF[INSERT notifications<br/>severity = warning<br/>for school_head + coordinator]
  NF --> RT[(Realtime channel)]
  RT --> UI[Bell badge<br/>updates in browser]
```

---

## 7. Notifications pipeline

```mermaid
flowchart LR
  subgraph Sources[Sources]
    S1[inventory trigger] -->|low_stock| INS
    S2[pg_cron daily 06:00] -->|consecutive_absence| INS
    S3[stock_delivery_items] -->|expiring soon| INS
    S4[Manual broadcast] -->|admin posts| INS
  end

  INS[(notifications table)] --> RT[Supabase Realtime<br/>filter user_id=auth.uid<br/>OR user_id is null]
  RT --> Bell[Bell badge<br/>+ toast]
  RT --> Push[Web Push<br/>service worker]
  Bell --> Page[/Notifications page/]
  Page --> Mark[Mark read /<br/>deep link to entity]
```

---

## 8. Report generation flow

```mermaid
flowchart TD
  U[School head /<br/>coordinator] --> R[/Reports page/]
  R --> S{Pick report}
  S --> F1[SBFP Form 1<br/>Master List]
  S --> F2[SBFP Form 2<br/>Daily Attendance]
  S --> F3[SBFP Form 3<br/>Monthly Accomplishment]
  S --> P[Pre/Mid/Post Progress]

  F1 --> Q1[(students<br/>+ latest health)]
  F2 --> Q2[(v_session_attendance_summary)]
  F3 --> Q3[(attendance + consumption<br/>aggregates by month)]
  P  --> Q4[(v_cycle_nutrition_progress)]

  Q1 & Q2 & Q3 & Q4 --> RR[Render with<br/>@react-pdf/renderer]
  RR --> O{Export}
  O --> PDF[Download PDF]
  O --> XLSX[Download Excel]
  O --> Print[Browser print]
```

---

## 9. Phase / sprint timeline

```mermaid
gantt
  title FUMES SBFP — Sprint Plan
  dateFormat  YYYY-MM-DD
  axisFormat  %b
  section Phase 1 Foundation
    Auth + DB + shell        :done,    p1, 2026-05-01, 14d
  section Phase 2 Users
    User management          :         p2, after p1, 14d
  section Phase 3 Students
    Profiles + Health + QR   :         p3, after p2, 28d
  section Phase 4 Attendance
    QR scanner + offline     :         p4, after p3, 28d
  section Phase 5 Inventory
    Stock + deliveries       :         p5, after p4, 28d
  section Phase 6 Notifications
    Realtime + cron          :         p6, after p5, 14d
  section Phase 7 Reports
    DepEd forms + dashboard  :         p7, after p6, 28d
  section Phase 8 Hardening
    Tests + UAT + deploy     :         p8, after p7, 14d
```

---

## 10. Data model overview (high level)

```mermaid
erDiagram
  PROFILES ||--o{ SECTIONS : advises
  SCHOOL_YEARS ||--o{ SECTIONS : "has"
  GRADE_LEVELS ||--o{ SECTIONS : "has"
  SECTIONS ||--o{ STUDENTS : "enrolls"
  STUDENTS ||--o{ HEALTH_RECORDS : "measured"
  STUDENTS ||--o{ ATTENDANCE_RECORDS : "logs"
  SCHOOL_YEARS ||--o{ FEEDING_CYCLES : "spans"
  FEEDING_CYCLES ||--o{ FEEDING_SESSIONS : "contains"
  FEEDING_SESSIONS ||--o{ ATTENDANCE_RECORDS : "records"
  FEEDING_SESSIONS ||--o{ SESSION_CONSUMPTION : "consumes"
  INVENTORY_CATEGORIES ||--o{ INVENTORY_ITEMS : "groups"
  INVENTORY_ITEMS ||--o{ STOCK_MOVEMENTS : "tracks"
  STOCK_DELIVERIES ||--o{ STOCK_DELIVERY_ITEMS : "lists"
  INVENTORY_ITEMS ||--o{ STOCK_DELIVERY_ITEMS : "received as"
  PROFILES ||--o{ NOTIFICATIONS : "receives"
  PROFILES ||--o{ ACTIVITY_LOGS : "performs"
```

---

## How to view

- **GitHub / GitLab**: just open `FLOWS.md` — diagrams render natively.
- **VS Code**: install *Markdown Preview Mermaid Support*, then `Cmd+Shift+V`.
- **Online editor**: paste any block into <https://mermaid.live> to tweak.

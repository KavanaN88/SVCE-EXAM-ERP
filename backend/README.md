# SVCE Exam ERP — Backend API

Node.js + Express + PostgreSQL REST API for the SVCE Examination Module.

---

## Quick Start

### Step 1 — Configure the database

Edit `backend/.env`:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=exam_module
DB_USER=postgres
DB_PASSWORD=your_password_here

PORT=8080
CORS_ORIGINS=http://localhost:5173
```

### Step 2 — Install dependencies (first time only)

```powershell
cd backend
npm install
```

### Step 3 — Create the database (first time only)

```powershell
npm run db:create
```

Expected output:
```
[create-db] Database 'exam_module' created successfully.
```

### Step 4 — Start the server

```powershell
npm run dev       # development (auto-reload)
npm start         # production
```

Expected output:
```
[server] initialising database schema …
[server] schema ready. seeding …
[seed] database seeded successfully
[server] SVCE Exam ERP API running at http://localhost:8080/api/v1
[server] Swagger UI (API tester) → http://localhost:8080/api/docs
```

The server automatically creates all 15 tables and seeds demo data on first run.

---

## Testing the API

### Option 1 — Swagger UI (recommended)

Open in browser: **http://localhost:8080/api/docs**

- Click any endpoint to expand it
- Click **Try it out**
- Fill in parameters
- Click **Execute**
- See the live response from PostgreSQL

### Option 2 — Browser URL bar (GET requests only)

```
http://localhost:8080/health
http://localhost:8080/api/v1/meta/tables
http://localhost:8080/api/v1/meta/keys
http://localhost:8080/api/v1/meta/tables/student/data
http://localhost:8080/api/v1/eligibility/records?department=CSE&semester=3
http://localhost:8080/api/v1/fees/records
http://localhost:8080/api/v1/dashboard/analytics
```

### Option 3 — PowerShell

```powershell
Invoke-RestMethod "http://localhost:8080/health"
Invoke-RestMethod "http://localhost:8080/api/v1/meta/tables"
Invoke-RestMethod "http://localhost:8080/api/v1/eligibility/records?department=CSE&semester=3"
```

---

## npm Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Start server with nodemon (auto-reload) |
| `npm start` | Start server (production) |
| `npm run db:create` | Create the PostgreSQL database |
| `npm run db:test` | Test database connectivity |

---

## API Endpoints

### Health
```
GET  /health                                → { status: "ok", uptime: ... }
```

### Auth
```
POST /api/v1/auth/login                     → { token, user }
POST /api/v1/auth/logout                    → 204
GET  /api/v1/auth/me                        → user profile
```

Demo login accounts (password = anything):
- `examcell@svce.edu`
- `principal@svce.edu`
- `hod.cse@svce.edu`

### Dashboard
```
GET  /api/v1/dashboard/timeline             → upcoming exam events
GET  /api/v1/dashboard/announcements        → active notices
GET  /api/v1/dashboard/analytics            → eligibility % breakdown
```

### Fees
```
GET  /api/v1/fees/records                   → all fee records
GET  /api/v1/fees/records?sem=V&status=Paid → filtered records
GET  /api/v1/fees/summary                   → aggregated stats
POST /api/v1/fees/notify                    → send reminders
```

### Eligibility
```
GET  /api/v1/eligibility/records?department=CSE&semester=3
GET  /api/v1/eligibility/records?search=1SV24CSE001
GET  /api/v1/eligibility/summary?department=CSE&semester=3
POST /api/v1/eligibility/import             → upload Excel/CSV
```

### Hall Ticket
```
GET  /api/v1/hallticket/students?department=CSE&semester=III&year=2024-25
POST /api/v1/hallticket/generate            → mark tickets as issued
GET  /api/v1/hallticket/stats?department=CSE
```

### Database Metadata
```
GET  /api/v1/meta/tables                    → all 15 table names
GET  /api/v1/meta/tables/all/columns        → columns of all tables
GET  /api/v1/meta/tables/student/columns    → columns of one table
GET  /api/v1/meta/keys                      → primary keys + foreign keys
GET  /api/v1/meta/tables/student/data       → rows from any table
GET  /api/v1/meta/tables/fee/data?limit=20&offset=0
```

---

## Directory Layout

```
backend/
├── .env                     ← your credentials (git-ignored)
├── .env.example             ← template
├── package.json
├── README.md
├── scripts/
│   ├── create-db.js         ← creates the database
│   └── test-connection.js   ← verifies connectivity
└── src/
    ├── index.js             ← server entry point + Swagger UI
    ├── swagger.js           ← OpenAPI spec (all endpoints documented)
    ├── db/
    │   ├── pool.js          ← PostgreSQL connection pool
    │   ├── schema.js        ← 15 CREATE TABLE IF NOT EXISTS statements
    │   └── seed.js          ← demo data (students, fees, eligibility)
    ├── middleware/
    │   └── errorHandler.js  ← global error handler
    └── routes/
        ├── auth.js          ← login / logout / me
        ├── dashboard.js     ← timeline / announcements / analytics
        ├── fees.js          ← records / summary / notify
        ├── eligibility.js   ← records / summary / import
        ├── hallticket.js    ← students / generate / stats
        └── meta.js          ← table names / columns / keys / data
```

---

## Database Tables (15)

| # | Table | Description |
|---|---|---|
| 1 | `admin` | Admin users |
| 2 | `department` | CSE, ECE, MECH, CIVIL, EEE |
| 3 | `hod` | Heads of Department |
| 4 | `faculty` | Faculty members |
| 5 | `class_teacher` | CT assignments per dept/sem/section |
| 6 | `student` | 150 seeded students |
| 7 | `subject` | Subjects per dept/semester |
| 8 | `faculty_subject_assignment` | Faculty ↔ subject mapping |
| 9 | `student_academic_performance` | IA marks, attendance, CCA |
| 10 | `fee` | Fee payments |
| 11 | `eligibility_list` | CT and HOD approval status |
| 12 | `exam` | Exam schedule |
| 13 | `total_eligible_list` | Final eligible students per exam |
| 14 | `hall_ticket` | Issued hall tickets |
| 15 | `hall_ticket_subject` | Subjects per hall ticket |

---

## Common Errors

| Error | Cause | Fix |
|---|---|---|
| `password authentication failed` | Wrong DB_PASSWORD | Update `backend/.env` |
| `database does not exist` | DB not created | Run `npm run db:create` |
| `ECONNREFUSED ::1:5432` | PostgreSQL not running | Run `net start postgresql-x64-18` |
| `Cannot find module 'swagger-ui-express'` | Packages not installed | Run `npm install` |
| Port 8080 in use | Another process on 8080 | Change `PORT=8081` in `.env` |

# SVCE Exam Module ERP

**Sri Venkateshwara College of Engineering — Examination Management System**

A full-stack web application for managing student examination eligibility, fees, hall ticket generation, and dashboard analytics — built with React, Node.js, Express, and PostgreSQL.

---

## Table of Contents

1. [Tech Stack](#tech-stack)
2. [Project Structure](#project-structure)
3. [Database Schema — 15 Tables](#database-schema--15-tables)
4. [Prerequisites](#prerequisites)
5. [How to Run](#how-to-run)
6. [Environment Variables](#environment-variables)
7. [API Endpoints](#api-endpoints)
8. [Database Inspection Endpoints](#database-inspection-endpoints)
9. [Testing the Backend](#testing-the-backend)
10. [Frontend Routes](#frontend-routes)
11. [Frontend Services — Mock vs Live](#frontend-services--mock-vs-live)
12. [npm Scripts](#npm-scripts)
13. [Common Errors and Fixes](#common-errors-and-fixes)
14. [Dependencies](#dependencies)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript + Vite 8 |
| Styling | Tailwind CSS v4 + Custom CSS |
| Backend | Node.js + Express 4 |
| Database | PostgreSQL 18 |
| ORM / Driver | pg (node-postgres) |
| PDF Export | jsPDF |
| Excel Import/Export | XLSX |
| QR Codes | qrcode |
| API Documentation | Swagger UI |
| Dev Server | nodemon |

---

## Project Structure

```
EXAM-MODULE-main/
│
├── README.md                          ← this file
│
├── EXAM-MODULE-main/                  ← main project root
│   ├── .env                           ← frontend env (VITE_API_BASE_URL)
│   ├── .env.example
│   ├── .gitignore
│   ├── API_CONTRACTS.md               ← endpoint contracts reference
│   ├── index.html
│   ├── package.json
│   ├── vite.config.ts
│   ├── tsconfig.json
│   │
│   ├── backend/                       ← Node.js + Express API server
│   │   ├── .env                       ← database credentials
│   │   ├── .env.example
│   │   ├── package.json
│   │   ├── scripts/
│   │   │   ├── create-db.js           ← creates the PostgreSQL database
│   │   │   └── test-connection.js     ← tests DB connectivity
│   │   └── src/
│   │       ├── index.js               ← server entry point
│   │       ├── swagger.js             ← OpenAPI spec (Swagger UI)
│   │       ├── db/
│   │       │   ├── pool.js            ← PostgreSQL connection pool
│   │       │   ├── schema.js          ← 15 CREATE TABLE statements
│   │       │   └── seed.js            ← demo data seeder
│   │       ├── middleware/
│   │       │   └── errorHandler.js
│   │       └── routes/
│   │           ├── auth.js
│   │           ├── dashboard.js
│   │           ├── fees.js
│   │           ├── eligibility.js
│   │           ├── hallticket.js
│   │           └── meta.js
│   │
│   ├── public/
│   │   ├── college-logo.svg
│   │   ├── favicon.png
│   │   └── assets/
│   │
│   ├── Database/
│   │   └── exam_module_schema.sql     ← original SQL schema (reference copy)
│   │
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── index.css
│       ├── fonts.css
│       ├── assets/
│       │   └── svce-logo.jpg
│       ├── components/
│       │   └── ui/
│       │       └── index.tsx          ← shared design system components
│       ├── modules/
│       │   ├── dashboard/
│       │   │   ├── DashboardPage.tsx
│       │   │   └── dashboard.css
│       │   ├── fees/
│       │   │   ├── FeesModule.tsx
│       │   │   ├── FeesPage.tsx
│       │   │   ├── components.tsx
│       │   │   ├── Overlays.tsx
│       │   │   ├── Summary.tsx
│       │   │   ├── model.ts
│       │   │   └── records.json
│       │   ├── eligibility/
│       │   │   ├── EligibilityView.tsx
│       │   │   ├── EligibilityPage.tsx
│       │   │   ├── types.ts
│       │   │   └── mockData.ts
│       │   └── hallticket/
│       │       ├── HallTicketView.tsx
│       │       ├── HallTicketPage.tsx
│       │       ├── types.ts
│       │       └── mockData.ts
│       └── services/
│           ├── api.ts                 ← base fetch wrapper
│           ├── dashboardService.ts
│           ├── feesService.ts
│           ├── eligibilityService.ts
│           └── hallTicketService.ts
```

---

## Database Schema — 15 Tables

| # | Table | Description |
|---|---|---|
| 1 | `admin` | Admin users (Principal, Exam Cell Officer) |
| 2 | `department` | Departments — CSE, ECE, MECH, CIVIL, EEE |
| 3 | `hod` | Head of Department per department |
| 4 | `faculty` | Faculty members (6 per department) |
| 5 | `class_teacher` | Class teacher assignment per dept/sem/section |
| 6 | `student` | Student records (150 seeded — USN: 1SV24CSExxx) |
| 7 | `subject` | Subjects per department and semester |
| 8 | `faculty_subject_assignment` | Faculty ↔ subject mapping |
| 9 | `student_academic_performance` | IA marks, CCA marks, attendance % |
| 10 | `fee` | Fee payments — total, paid, balance, status |
| 11 | `eligibility_list` | CT and HOD approval per student/subject |
| 12 | `exam` | Exam schedule (date, time, room) |
| 13 | `total_eligible_list` | Final eligible students linked to an exam |
| 14 | `hall_ticket` | Issued hall tickets |
| 15 | `hall_ticket_subject` | Subjects listed on each hall ticket |

### Key Relationships

```
department ──< hod
department ──< faculty ──< class_teacher
department ──< student
department ──< subject ──< faculty_subject_assignment
student ──< student_academic_performance >── subject
student ──< fee >── subject
student ──< eligibility_list >── subject
eligibility_list ──< total_eligible_list >── exam
total_eligible_list ──< hall_ticket ──< hall_ticket_subject
```

---

## Prerequisites

- **Node.js** v20.19.0 or higher — https://nodejs.org
- **PostgreSQL 18** — https://www.postgresql.org/download/
- **npm** (comes with Node.js)

---

## How to Run

You need **two terminals open at the same time.**

---

### Step 1 — Configure the backend database

Open `EXAM-MODULE-main/backend/.env` and set your PostgreSQL password:

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=exam_module
DB_USER=postgres
DB_PASSWORD=your_actual_password_here

PORT=8080
CORS_ORIGINS=http://localhost:5173
```

---

### Step 2 — Install backend dependencies (first time only)

```powershell
cd EXAM-MODULE-main\backend
npm install
```

---

### Step 3 — Create the database (first time only)

```powershell
npm run db:create
```

Expected output:
```
[create-db] Database 'exam_module' created successfully.
```

---

### Step 4 — Terminal 1: Start the backend

```powershell
cd EXAM-MODULE-main\backend
npm run dev
```

Expected output:
```
[server] initialising database schema …
[server] schema ready. seeding …
[seed] database seeded successfully
[server] SVCE Exam ERP API running at http://localhost:8080/api/v1
[server] Swagger UI (API tester) → http://localhost:8080/api/docs
[server] CORS allowed origins: http://localhost:5173
```

The server automatically:
- Creates all 15 tables (safe to restart — uses `IF NOT EXISTS`)
- Seeds demo data on first run (150 students, fees, eligibility records)

---

### Step 5 — Install frontend dependencies (first time only)

```powershell
cd EXAM-MODULE-main
npm install
```

---

### Step 6 — Terminal 2: Start the frontend

```powershell
cd EXAM-MODULE-main
npm run dev
```

Expected output:
```
  VITE ready in 300ms
  ➜  Local:   http://localhost:5173/
```

---

### Step 7 — Open in browser

| URL | Description |
|---|---|
| http://localhost:5173 | Main website (frontend) |
| http://localhost:8080/api/docs | Swagger UI — test every API endpoint |
| http://localhost:8080/health | Backend health check |

> **If the website still shows mock data after starting both servers:**
> Stop the frontend (`Ctrl+C`), restart it (`npm run dev`), then do a hard refresh in the browser: `Ctrl + Shift + R`

---

## Environment Variables

### Frontend — `EXAM-MODULE-main/.env`

```env
VITE_API_BASE_URL=http://localhost:8080/api/v1
```

When this is set, all service functions automatically switch from mock data to live PostgreSQL calls. When empty, mock data is used.

### Backend — `EXAM-MODULE-main/backend/.env`

```env
DB_HOST=localhost          # PostgreSQL host
DB_PORT=5432               # PostgreSQL port
DB_NAME=exam_module        # Database name
DB_USER=postgres           # PostgreSQL username
DB_PASSWORD=your_password  # PostgreSQL password
PORT=8080                  # API server port
CORS_ORIGINS=http://localhost:5173  # Allowed frontend origins
```

---

## API Endpoints

Base URL: `http://localhost:8080/api/v1`

### Auth

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/login` | Login with email/code → `{ token, user }` |
| POST | `/auth/logout` | Invalidate session token |
| GET | `/auth/me` | Get current user profile |

**Demo login accounts (any password works):**
- `examcell@svce.edu` — Exam Cell Officer
- `principal@svce.edu` — Principal
- `hod.cse@svce.edu` — HOD of CSE

---

### Dashboard

| Method | Endpoint | Description |
|---|---|---|
| GET | `/dashboard/timeline` | Upcoming exam timeline events |
| GET | `/dashboard/announcements` | Active notices and announcements |
| GET | `/dashboard/analytics` | Eligibility percentages (from live DB) |

---

### Fees

| Method | Endpoint | Description |
|---|---|---|
| GET | `/fees/records` | All fee records |
| GET | `/fees/records?sem=V` | Filter by semester |
| GET | `/fees/records?sec=A` | Filter by section |
| GET | `/fees/records?status=Paid` | Filter by status (Paid/Pending/Overdue) |
| GET | `/fees/records?search=1SV24CSE001` | Search by USN or name |
| GET | `/fees/summary` | Aggregated totals and counts |
| POST | `/fees/notify` | Send payment reminders |

**POST /fees/notify body:**
```json
{
  "usns": ["1SV24CSE001", "1SV24CSE002"],
  "type": "student"
}
```
`type` options: `student` | `classteacher` | `all`

---

### Eligibility

| Method | Endpoint | Description |
|---|---|---|
| GET | `/eligibility/records` | All eligibility records |
| GET | `/eligibility/records?department=CSE&semester=3` | Filter by dept + semester |
| GET | `/eligibility/records?status=Eligible` | Filter by status |
| GET | `/eligibility/records?search=1SV24CSE006` | Search by USN or name |
| GET | `/eligibility/summary?department=CSE&semester=3` | Counts: eligible/medical/not-eligible |
| POST | `/eligibility/import` | Upload Excel or CSV file |

**Status values:** `Eligible` | `Medical Review` | `Not Eligible`

---

### Hall Ticket

| Method | Endpoint | Description |
|---|---|---|
| GET | `/hallticket/students?department=CSE&semester=III&year=2024-25` | Eligible students |
| POST | `/hallticket/generate` | Mark selected students as Generated |
| GET | `/hallticket/stats?department=CSE` | Total/eligible/pending/generated counts |

**POST /hallticket/generate body:**
```json
{
  "studentIds": ["2024-25-III-CSE-B.E.-1", "2024-25-III-CSE-B.E.-2"]
}
```

---

## Database Inspection Endpoints

These endpoints let you inspect the actual database structure and data.

| Method | Endpoint | What it returns |
|---|---|---|
| GET | `/meta/tables` | Names of all 15 tables |
| GET | `/meta/tables/all/columns` | Columns of every table (all at once) |
| GET | `/meta/tables/student/columns` | Columns of the `student` table |
| GET | `/meta/tables/fee/columns` | Columns of the `fee` table |
| GET | `/meta/keys` | All primary keys and foreign keys |
| GET | `/meta/tables/student/data` | Rows from `student` table (default 500) |
| GET | `/meta/tables/fee/data?limit=20&offset=0` | Paginated rows from `fee` table |
| GET | `/meta/tables/eligibility_list/data` | Rows from `eligibility_list` |

**All 15 valid table names for `:name`:**
`admin` · `department` · `hod` · `faculty` · `class_teacher` · `student` · `subject` · `faculty_subject_assignment` · `student_academic_performance` · `fee` · `eligibility_list` · `exam` · `total_eligible_list` · `hall_ticket` · `hall_ticket_subject`

---

## Testing the Backend

### Option 1 — Swagger UI (best — interactive browser UI)

1. Start the backend
2. Open **http://localhost:8080/api/docs**
3. Click any endpoint → **Try it out** → fill parameters → **Execute**
4. See the real PostgreSQL response instantly

### Option 2 — Browser address bar (GET requests)

Paste directly into Chrome/Edge:

```
http://localhost:8080/health
http://localhost:8080/api/v1/meta/tables
http://localhost:8080/api/v1/meta/keys
http://localhost:8080/api/v1/meta/tables/student/data
http://localhost:8080/api/v1/meta/tables/all/columns
http://localhost:8080/api/v1/eligibility/records?department=CSE&semester=3
http://localhost:8080/api/v1/fees/records
http://localhost:8080/api/v1/fees/summary
http://localhost:8080/api/v1/dashboard/analytics
http://localhost:8080/api/v1/hallticket/stats?department=CSE
```

### Option 3 — PowerShell terminal

```powershell
Invoke-RestMethod "http://localhost:8080/health"
Invoke-RestMethod "http://localhost:8080/api/v1/meta/tables"
Invoke-RestMethod "http://localhost:8080/api/v1/meta/keys"
Invoke-RestMethod "http://localhost:8080/api/v1/meta/tables/student/data"
Invoke-RestMethod "http://localhost:8080/api/v1/eligibility/records?department=CSE&semester=3"
Invoke-RestMethod "http://localhost:8080/api/v1/fees/summary"
Invoke-RestMethod "http://localhost:8080/api/v1/dashboard/analytics"
```

---

## Frontend Routes

| URL | Module | Description |
|---|---|---|
| `/` | — | Redirects to `/dashboard` |
| `/dashboard` | Dashboard | Timeline, announcements, analytics chart |
| `/fees` | Fees | Fee records table, filters, export, notify |
| `/data` | Eligibility | Student eligibility by dept/semester/subject |
| `/hall-ticket` | Hall Ticket | Generate and preview hall tickets, PDF download |

---

## Frontend Services — Mock vs Live

Each service file in `src/services/` checks `VITE_API_BASE_URL`:

- **Empty / not set** → returns mock/hardcoded data (no backend needed)
- **Set to backend URL** → calls real API endpoints, shows PostgreSQL data

| Service file | Mock source | Live endpoint |
|---|---|---|
| `dashboardService.ts` | Hardcoded constants | `/dashboard/*` |
| `feesService.ts` | `records.json` | `/fees/*` |
| `eligibilityService.ts` | `mockData.ts` | `/eligibility/*` |
| `hallTicketService.ts` | `mockData.ts` | `/hallticket/*` |

---

## npm Scripts

### Backend (`cd backend`)

| Script | Description |
|---|---|
| `npm run dev` | Start server with auto-reload (nodemon) |
| `npm start` | Start server (production) |
| `npm run db:create` | Create the PostgreSQL database |
| `npm run db:test` | Test the database connection |

### Frontend (`cd EXAM-MODULE-main`)

| Script | Description |
|---|---|
| `npm run dev` | Start Vite dev server on port 5173 |
| `npm run build` | Build for production (outputs to `dist/`) |
| `npm run preview` | Preview the production build locally |

---

## Common Errors and Fixes

| Error | Cause | Fix |
|---|---|---|
| `password authentication failed` | Wrong DB password | Update `DB_PASSWORD` in `backend/.env` |
| `database "exam_module" does not exist` | DB not created yet | Run `npm run db:create` inside `backend/` |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL not running | Run: `net start postgresql-x64-18` |
| `Cannot find module 'swagger-ui-express'` | Packages not installed | Run `npm install` inside `backend/` |
| Website shows old mock data | Vite cached old env | Stop frontend → `npm run dev` → `Ctrl+Shift+R` in browser |
| Port 8080 already in use | Another app on port 8080 | Change `PORT=8081` in `backend/.env` and update `VITE_API_BASE_URL` |
| Port 5173 already in use | Another Vite process | Close other terminal or change Vite port in `vite.config.ts` |
| `seed` runs every restart | Tables already have data | Seed auto-skips if `department` table is not empty |

---

## Dependencies

### Frontend

| Package | Version | Purpose |
|---|---|---|
| `react` + `react-dom` | ^19 | UI framework |
| `react-router-dom` | ^6.28 | Client-side routing |
| `lucide-react` | ^1.81 | Icons |
| `jspdf` | ^4.2.1 | PDF export (fees + hall ticket) |
| `qrcode` | ^1.5.4 | QR codes on hall tickets |
| `xlsx` | ^0.18.5 | Excel import/export |
| `tailwindcss` | ^4 | Utility CSS (Vite plugin) |
| `vite` | ^8.1 | Build tool and dev server |
| `typescript` | ^5.7 | Type checking |

### Backend

| Package | Version | Purpose |
|---|---|---|
| `express` | ^4.19 | HTTP server and routing |
| `pg` | ^8.12 | PostgreSQL client |
| `cors` | ^2.8 | Cross-origin request handling |
| `dotenv` | ^16.4 | Environment variable loading |
| `multer` | ^1.4 | File upload (Excel/CSV import) |
| `xlsx` | ^0.18 | Excel file parsing |
| `swagger-ui-express` | latest | Interactive API documentation UI |
| `swagger-jsdoc` | latest | OpenAPI spec generation |
| `nodemon` | ^3.1 | Auto-reload in development |

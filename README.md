# SVCE Exam Module ERP

**Sri Venkateshwara College of Engineering — Examination Management System**

A full-stack web application for managing student examination eligibility, fees, hall ticket generation, and dashboard analytics.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript + Vite |
| Backend | Node.js + Express |
| Database | PostgreSQL 18 |
| Styling | Tailwind CSS v4 + Custom CSS |
| PDF Export | jsPDF |
| Excel Import/Export | XLSX |
| API Docs | Swagger UI |

---

## Project Structure

```
EXAM-MODULE-main/
├── .env                          ← Frontend env (VITE_API_BASE_URL)
├── .env.example
├── .gitignore
├── API_CONTRACTS.md              ← Endpoint contracts reference
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
│
├── backend/                      ← Node.js + Express API server
│   ├── .env                      ← Database credentials
│   ├── .env.example
│   ├── package.json
│   ├── README.md
│   ├── scripts/
│   │   ├── create-db.js          ← Creates PostgreSQL database
│   │   └── test-connection.js    ← Verifies DB connectivity
│   └── src/
│       ├── index.js              ← Server entry point
│       ├── swagger.js            ← Swagger / OpenAPI spec
│       ├── db/
│       │   ├── pool.js           ← PostgreSQL connection pool
│       │   ├── schema.js         ← All 15 CREATE TABLE statements
│       │   └── seed.js           ← Demo data (students, fees, eligibility)
│       ├── middleware/
│       │   └── errorHandler.js
│       └── routes/
│           ├── auth.js           ← Login / logout / me
│           ├── dashboard.js      ← Timeline / announcements / analytics
│           ├── fees.js           ← Fee records / summary / notify
│           ├── eligibility.js    ← Eligibility records / summary / import
│           ├── hallticket.js     ← Hall ticket students / generate / stats
│           └── meta.js           ← Table names / columns / keys / row data
│
├── public/
│   ├── college-logo.svg
│   └── assets/
│
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── index.css
    ├── fonts.css
    ├── assets/
    │   └── svce-logo.jpg
    ├── components/ui/
    ├── modules/
    │   ├── dashboard/
    │   ├── fees/
    │   ├── eligibility/
    │   └── hallticket/
    └── services/                 ← API layer (switches mock ↔ live)
        ├── api.ts
        ├── dashboardService.ts
        ├── feesService.ts
        ├── eligibilityService.ts
        └── hallTicketService.ts
```

---

## Prerequisites

- **Node.js** v20.19.0 or higher
- **PostgreSQL** 18
- **npm**

---

## Running the Project

You need **two terminals open at the same time**.

### Terminal 1 — Backend

```powershell
cd backend
npm install          # first time only
npm run db:create    # creates the PostgreSQL database (first time only)
npm run dev          # starts the API server
```

Expected output:
```
[server] initialising database schema …
[server] schema ready. seeding …
[seed] database seeded successfully
[server] SVCE Exam ERP API running at http://localhost:8080/api/v1
[server] Swagger UI (API tester) → http://localhost:8080/api/docs
```

### Terminal 2 — Frontend

```powershell
cd EXAM-MODULE-main   (the root folder, not backend/)
npm install           # first time only
npm run dev           # starts the Vite dev server
```

Expected output:
```
  VITE ready in 300ms
  ➜  Local:   http://localhost:5173/
```

### Open in browser

| URL | What it is |
|---|---|
| http://localhost:5173 | Main website (frontend) |
| http://localhost:8080/api/docs | Swagger API tester |
| http://localhost:8080/health | Backend health check |

---

## Backend Configuration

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

---

## Frontend Configuration

The root `.env` is already set:

```env
VITE_API_BASE_URL=http://localhost:8080/api/v1
```

When this is set, all service functions switch from mock data to live database calls automatically.

> **Important:** If you change `.env`, restart the frontend (`Ctrl+C` then `npm run dev`) and hard-refresh the browser (`Ctrl+Shift+R`).

---

## Database

### Schema — 15 Tables

| # | Table | Description |
|---|---|---|
| 1 | `admin` | Admin users |
| 2 | `department` | Departments (CSE, ECE, MECH, CIVIL, EEE) |
| 3 | `hod` | Heads of Department |
| 4 | `faculty` | Faculty members |
| 5 | `class_teacher` | Class teacher assignments |
| 6 | `student` | Student records |
| 7 | `subject` | Subjects per department/semester |
| 8 | `faculty_subject_assignment` | Faculty ↔ subject mapping |
| 9 | `student_academic_performance` | IA marks, attendance, CCA |
| 10 | `fee` | Fee payments per student |
| 11 | `eligibility_list` | CT and HOD approval status |
| 12 | `exam` | Exam schedule |
| 13 | `total_eligible_list` | Final eligible students per exam |
| 14 | `hall_ticket` | Issued hall tickets |
| 15 | `hall_ticket_subject` | Subjects per hall ticket |

### Database Inspection API

```
GET /api/v1/meta/tables                    → All 15 table names
GET /api/v1/meta/tables/all/columns        → Columns of all tables
GET /api/v1/meta/keys                      → Primary keys + foreign keys
GET /api/v1/meta/tables/student/data       → Rows from any table
GET /api/v1/meta/tables/fee/data?limit=20  → Paginated rows
```

---

## API Endpoints

### Auth
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/auth/login` | Login → `{ token, user }` |
| POST | `/api/v1/auth/logout` | Invalidate token |
| GET | `/api/v1/auth/me` | Current user profile |

### Dashboard
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/dashboard/timeline` | Upcoming exam events |
| GET | `/api/v1/dashboard/announcements` | Active notices |
| GET | `/api/v1/dashboard/analytics` | Eligibility percentages |

### Fees
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/fees/records` | Fee records (search, sem, sec, status) |
| GET | `/api/v1/fees/summary` | Aggregated stats |
| POST | `/api/v1/fees/notify` | Send reminders |

### Eligibility
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/eligibility/records` | Records (dept, semester, status, search) |
| GET | `/api/v1/eligibility/summary` | Counts per dept/semester |
| POST | `/api/v1/eligibility/import` | Upload Excel/CSV file |

### Hall Ticket
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/hallticket/students` | Eligible students |
| POST | `/api/v1/hallticket/generate` | Mark tickets as issued |
| GET | `/api/v1/hallticket/stats` | Generation statistics |

### Database Metadata
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/v1/meta/tables` | All 15 table names |
| GET | `/api/v1/meta/tables/all/columns` | Columns of all tables |
| GET | `/api/v1/meta/tables/:name/columns` | Columns of one table |
| GET | `/api/v1/meta/keys` | Primary keys + foreign keys |
| GET | `/api/v1/meta/tables/:name/data` | Row data (paginated) |
| GET | `/health` | Health check |

---

## Frontend Routes

| URL | Module |
|---|---|
| `/` | → redirects to `/dashboard` |
| `/dashboard` | Dashboard (timeline, announcements, analytics) |
| `/fees` | Fee Management |
| `/data` | Eligibility / Data Check |
| `/hall-ticket` | Hall Ticket Generation |

---

## Testing the Backend with Swagger UI

1. Start the backend (`npm run dev` inside `backend/`)
2. Open **http://localhost:8080/api/docs**
3. Click any endpoint → **Try it out** → fill parameters → **Execute**
4. See the real PostgreSQL response

---

## Common Issues

| Problem | Fix |
|---|---|
| `password authentication failed` | Update `DB_PASSWORD` in `backend/.env` |
| `database does not exist` | Run `npm run db:create` inside `backend/` |
| `ECONNREFUSED 5432` | Start PostgreSQL: `net start postgresql-x64-18` |
| Website shows mock data | Restart frontend with `Ctrl+C` then `npm run dev`, then hard refresh `Ctrl+Shift+R` |
| Port 8080 in use | Change `PORT=8081` in `backend/.env` and update `VITE_API_BASE_URL` in root `.env` |

---

## Frontend Dependencies

| Package | Purpose |
|---|---|
| `react` + `react-dom` | UI framework |
| `react-router-dom` | Client-side routing |
| `lucide-react` | Icons |
| `jspdf` | PDF export |
| `qrcode` | QR codes on hall tickets |
| `xlsx` | Excel import/export |
| `tailwindcss` | Utility CSS |

## Backend Dependencies

| Package | Purpose |
|---|---|
| `express` | HTTP server |
| `pg` | PostgreSQL client |
| `cors` | Cross-origin requests |
| `dotenv` | Environment variables |
| `multer` | File upload (Excel/CSV import) |
| `xlsx` | Excel parsing |
| `swagger-ui-express` | Interactive API documentation |
| `nodemon` | Auto-reload in development |
#   E X A M - M O D U L E  
 #   E X A M - M O D U L E  
 #   E X A M _ M O D U L E  
 
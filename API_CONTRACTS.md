# API Contracts — SVCE Exam Module ERP

> **Status: DRAFT — pending backend team review.**  
> These contracts define the expected interface between the React frontend and the backend REST API.  
> All endpoints are prefixed with the value of `VITE_API_BASE_URL` (e.g. `http://localhost:8080/api/v1`).  
> The frontend currently uses mock data for all endpoints. No real backend calls are made until `VITE_API_BASE_URL` is set.

---

## Authentication

### POST /auth/login
Authenticate a user and return a session token.

**Request body**
```json
{ "username": "string", "password": "string" }
```

**Response 200**
```json
{
  "token": "string",
  "user": {
    "id": "string",
    "name": "string",
    "role": "string",
    "email": "string",
    "department": "string"
  }
}
```

---

### POST /auth/logout
Invalidate the current session token.

**Response 204** — No content.

---

### GET /auth/me
Return the authenticated user's profile.

**Response 200**
```json
{
  "id": "string",
  "name": "string",
  "role": "string",
  "email": "string",
  "department": "string"
}
```

---

## Dashboard

### GET /dashboard/timeline
Return upcoming examination timeline events.

**Response 200**
```json
[
  {
    "date": "2026-11-25",
    "day": "25",
    "month": "Nov",
    "weekday": "Tue",
    "title": "Semester End Examination",
    "description": "Semester-end examinations for scheduled courses."
  }
]
```

---

### GET /dashboard/announcements
Return active announcements and notices.

**Response 200**
```json
[
  {
    "id": 1,
    "title": "Event: Annual Technical Symposium",
    "body": "Registrations are open...",
    "deadline": "2026-11-30"
  }
]
```

---

### GET /dashboard/analytics
Return aggregated eligibility percentages for the analytics chart.

**Response 200**
```json
{
  "eligible": 86.4,
  "medicalPending": 9.2,
  "notEligible": 4.4,
  "totalStudents": 1600
}
```

---

## Fees Management

### GET /fees/records
Return student fee records with optional filtering.

**Query parameters**

| Param | Type | Description |
|-------|------|-------------|
| `search` | string | Free-text search across USN, name, status |
| `sem` | string | Semester filter (e.g. `V`) |
| `sec` | string | Section filter (e.g. `A`) |
| `status` | string | `Paid` \| `Pending` \| `Overdue` |

**Response 200**
```json
[
  {
    "usn": "24CS2701",
    "name": "Aarav Kumar",
    "sem": "V",
    "sec": "A",
    "fee": "₹42,000",
    "paid": "₹42,000",
    "balance": "₹0",
    "status": "Paid",
    "notify": false,
    "color": "#3d8563"
  }
]
```

---

### GET /fees/summary
Return aggregated fee statistics.

**Response 200**
```json
{
  "paidCount": 28,
  "paidAmount": 1226000,
  "pendingCount": 9,
  "pendingBalance": 348000,
  "overdueCount": 4,
  "overdueBalance": 148000,
  "totalCount": 41,
  "totalFees": 1722000
}
```

---

### POST /fees/notify
Send fee payment reminders to students or teachers.

**Request body**
```json
{
  "usns": ["24CS2701", "24CS2714"],
  "type": "student"
}
```

`type` must be one of: `student` | `classteacher` | `all`

**Response 204** — No content.

---

## Eligibility / Data Check

### GET /eligibility/records
Return student eligibility records with filtering.

**Query parameters**

| Param | Type | Description |
|-------|------|-------------|
| `department` | string | e.g. `CSE` |
| `semester` | number | 1–8 |
| `subject` | string | Subject name or `All Subjects` |
| `status` | string | `Eligible` \| `Medical Review` \| `Not Eligible` \| `All` |
| `search` | string | Free-text across USN, name, subject |

**Response 200**
```json
[
  {
    "usn": "1SV23CSE001",
    "name": "Aishwarya S",
    "department": "CSE",
    "semester": 3,
    "subjectCode": "CS303",
    "subject": "Operating Systems",
    "attendance": 82,
    "internal": 44,
    "cca": 42,
    "medical": "–",
    "status": "Eligible",
    "reason": "–"
  }
]
```

---

### GET /eligibility/summary
Return aggregated eligibility counts for a department/semester combination.

**Query parameters**

| Param | Type | Required |
|-------|------|----------|
| `department` | string | Yes |
| `semester` | number | Yes |

**Response 200**
```json
{
  "eligible": 192,
  "medicalReview": 24,
  "notEligible": 8,
  "total": 224
}
```

---

### POST /eligibility/import
Upload an Excel or CSV file of student eligibility records.

**Request** — `multipart/form-data`

| Field | Type | Description |
|-------|------|-------------|
| `file` | File | `.xlsx`, `.xls`, or `.csv` |

Expected column headers (case-insensitive):
`USN`, `Student Name`, `Department`, `Semester`, `Subject Code`, `Subject Name`, `Attendance`, `Internal (50)`, `CCA (50)`

**Response 200** — Array of parsed `EligibilityRecord` objects (same shape as `/eligibility/records`).

---

## Hall Ticket Generation

### GET /hallticket/students
Return eligible students for hall ticket generation.

**Query parameters**

| Param | Type | Description |
|-------|------|-------------|
| `year` | string | e.g. `2025–26` |
| `semester` | string | e.g. `III` |
| `department` | string | e.g. `CSE` |
| `programme` | string | e.g. `B.E.` |

**Response 200**
```json
[
  {
    "id": "2025–26-III-CSE-B.E.-001",
    "usn": "15V25CS001",
    "name": "Aishwarya S",
    "subjects": [
      { "code": "CS301", "name": "Data Structures and Algorithms" }
    ],
    "status": "Ready",
    "programme": "B.E.",
    "semester": "III",
    "year": "2025–26",
    "department": "CSE"
  }
]
```

`status` must be one of: `Ready` | `Pending Verification` | `Generated`

---

### POST /hallticket/generate
Mark selected students' hall tickets as generated.

**Request body**
```json
{ "studentIds": ["2025–26-III-CSE-B.E.-001", "2025–26-III-CSE-B.E.-002"] }
```

**Response 200**
```json
{ "generated": 2 }
```

---

### GET /hallticket/stats
Return hall ticket generation statistics for a filter combination.

**Query parameters** — same as `/hallticket/students`

**Response 200**
```json
{
  "total": 1600,
  "eligible": 1482,
  "pendingVerification": 120,
  "generated": 72
}
```

---

## Common Error Responses

All endpoints may return:

| Status | Meaning |
|--------|---------|
| `400 Bad Request` | Invalid query parameters or request body |
| `401 Unauthorized` | Missing or invalid authentication token |
| `403 Forbidden` | Authenticated but insufficient permissions |
| `404 Not Found` | Resource does not exist |
| `500 Internal Server Error` | Unexpected backend error |

**Error response body**
```json
{
  "error": "string",
  "message": "Human-readable description"
}
```

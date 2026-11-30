# Implementation Plan — SVCE Exam ERP Eligibility Module Improvements

> Workspace root: `c:\Users\kavan\Downloads\EXAM-MODULE-main\EXAM-MODULE-main`
> Backend: `backend/` (CJS Node.js/Express)
> Frontend: `src/` (React 19 + TypeScript + Vite)
> Database: PostgreSQL `exam_module` on localhost:5432
>
> **Critical rules (apply to every item below)**
> - Preserve all existing UI, colors, layout, navigation — no redesign.
> - No mock data or hardcoded values in production paths.
> - Reuse existing components, services, routes wherever possible.
> - `USE_MOCKS` is `false` (`.env` has `VITE_API_BASE_URL=http://localhost:8080/api/v1`).
> - After every backend JS change: `node --check <file>`.
> - After every frontend TS/TSX change: `npx tsc --noEmit` (workspace root).
> - Never drop or alter existing DB tables/data — only additive DDL.

---

## PHASE 1 — Schema & Backend (all backend changes, no frontend)

- [ ] 1. **Add three new tables to schema.js DDL**
  Append inside the DDL backtick string in `backend/src/db/schema.js`, before the closing backtick, using `CREATE TABLE IF NOT EXISTS`:

  ```sql
  CREATE TABLE IF NOT EXISTS notification (
      notification_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      title VARCHAR(200) NOT NULL,
      body TEXT,
      link_type VARCHAR(50),   -- 'eligibility' | 'fee' | 'hallticket'
      link_id INTEGER,
      is_read BOOLEAN DEFAULT FALSE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS medical_document (
      doc_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES student(student_id),
      subject_id INTEGER REFERENCES subject(subject_id),
      file_name VARCHAR(200) NOT NULL,
      file_type VARCHAR(50),
      file_data BYTEA,
      uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      uploaded_by_admin_id INTEGER REFERENCES admin(admin_id)
  );

  CREATE TABLE IF NOT EXISTS eligibility_status_log (
      log_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      student_id INTEGER NOT NULL REFERENCES student(student_id),
      subject_id INTEGER NOT NULL REFERENCES subject(subject_id),
      old_status VARCHAR(50),
      new_status VARCHAR(50) NOT NULL,
      reason TEXT,
      changed_by VARCHAR(100),
      changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  ```

  Files: `backend/src/db/schema.js`
  Verify: `node --check backend/src/db/schema.js` — exits 0.

---

- [ ] 2. **Seed notification rows in seed.js (additive, idempotent)**
  At the bottom of `seed()` in `backend/src/db/seed.js`, after the final `console.log`, add:
  ```js
  const { rows: notifCount } = await query('SELECT COUNT(*)::int AS c FROM notification')
  if (notifCount[0].c === 0) {
    await query(`INSERT INTO notification (title, body, link_type, link_id, is_read) VALUES
      ('Student Eligibility Updated', 'Several students in CSE Sem 3 have pending eligibility review.', 'eligibility', NULL, FALSE),
      ('Medical Review Pending', '5 students require medical certificate submission.', 'eligibility', NULL, FALSE),
      ('Hall Ticket Generation Due', 'Hall ticket generation deadline is approaching.', 'hallticket', NULL, FALSE)`)
  }
  ```
  Files: `backend/src/db/seed.js`
  Verify: `node --check backend/src/db/seed.js` — exits 0.

---

- [ ] 3. **Add notification routes + timeline PATCH to dashboard.js**
  In `backend/src/routes/dashboard.js`, before `module.exports = router`:

  a. Update `GET /timeline` SELECT to include `event_id`:
  ```js
  const { rows } = await query(
    `SELECT event_id, event_date, title, description FROM timeline_event WHERE is_active=TRUE ORDER BY event_date ASC`
  )
  res.json(rows.map(r => ({ event_id: r.event_id, ...fmtDate(r.event_date), title: r.title, description: r.description })))
  ```

  b. Add `GET /notifications`:
  ```js
  router.get('/notifications', async (_req, res, next) => {
    try {
      const { rows } = await query(
        `SELECT notification_id AS id, title, body, link_type, link_id, is_read, created_at
           FROM notification WHERE is_read=FALSE ORDER BY created_at DESC`
      )
      res.json(rows)
    } catch (err) { next(err) }
  })
  ```

  c. Add `PATCH /notifications/:id/read`:
  ```js
  router.patch('/notifications/:id/read', async (req, res, next) => {
    try {
      const id = parseInt(req.params.id, 10)
      if (isNaN(id)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'id must be an integer' })
      const { rows } = await query(
        `UPDATE notification SET is_read=TRUE WHERE notification_id=$1 RETURNING *`, [id]
      )
      if (!rows.length) return res.status(404).json({ error: 'NOT_FOUND', message: 'notification not found' })
      res.json(rows[0])
    } catch (err) { next(err) }
  })
  ```

  d. Add `PATCH /timeline/:id`:
  ```js
  router.patch('/timeline/:id', async (req, res, next) => {
    try {
      const id = parseInt(req.params.id, 10)
      if (isNaN(id)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'id must be integer' })
      const { title, description, event_date } = req.body || {}
      if (!title || !String(title).trim()) return res.status(400).json({ error: 'BAD_REQUEST', message: 'title is required' })
      if (!event_date || isNaN(Date.parse(event_date))) return res.status(400).json({ error: 'BAD_REQUEST', message: 'event_date must be a valid date' })
      const existing = await query('SELECT event_id FROM timeline_event WHERE event_id=$1', [id])
      if (!existing.rows.length) return res.status(404).json({ error: 'NOT_FOUND', message: 'timeline event not found' })
      const { rows } = await query(
        `UPDATE timeline_event SET title=$1, description=$2, event_date=$3 WHERE event_id=$4 RETURNING *`,
        [title.trim(), description || '', event_date, id]
      )
      res.json({ event_id: rows[0].event_id, ...fmtDate(rows[0].event_date), title: rows[0].title, description: rows[0].description })
    } catch (err) { next(err) }
  })
  ```

  Files: `backend/src/routes/dashboard.js`
  Verify: `node --check backend/src/routes/dashboard.js` — exits 0.

---

- [ ] 4. **Add document upload/list and PATCH status routes to eligibility.js**
  In `backend/src/routes/eligibility.js`, before the existing `multer` block at the bottom, add:

  a. `GET /:studentId/documents` — list documents for a student:
  ```js
  router.get('/:studentId/documents', async (req, res, next) => {
    try {
      const studentId = parseInt(req.params.studentId, 10)
      if (isNaN(studentId)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'studentId must be integer' })
      const { rows } = await query(
        `SELECT doc_id, file_name, file_type, uploaded_at FROM medical_document WHERE student_id=$1 ORDER BY uploaded_at DESC`,
        [studentId]
      )
      res.json(rows)
    } catch (err) { next(err) }
  })
  ```

  b. `POST /:studentId/documents` — upload a document (multer already imported at bottom):
  ```js
  router.post('/:studentId/documents', upload.single('file'), async (req, res, next) => {
    try {
      const studentId = parseInt(req.params.studentId, 10)
      if (isNaN(studentId)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'studentId must be integer' })
      if (!req.file) return res.status(400).json({ error: 'BAD_REQUEST', message: 'file field is required' })
      const adminId = req.body.adminId ? parseInt(req.body.adminId, 10) : null
      const { rows } = await query(
        `INSERT INTO medical_document (student_id, file_name, file_type, file_data, uploaded_by_admin_id)
         VALUES ($1,$2,$3,$4,$5) RETURNING doc_id, file_name, file_type, uploaded_at`,
        [studentId, req.file.originalname, req.file.mimetype, req.file.buffer, adminId || null]
      )
      res.status(201).json(rows[0])
    } catch (err) { next(err) }
  })
  ```

  c. `PATCH /:studentId/:subjectId/status` — change eligibility status (use pool directly for transaction):
  ```js
  router.patch('/:studentId/:subjectId/status', async (req, res, next) => {
    const { query: pgQuery, pool } = require('../db/pool')   // use pool for transaction
    const client = await pool.connect()
    try {
      const studentId  = parseInt(req.params.studentId, 10)
      const subjectId  = parseInt(req.params.subjectId, 10)
      if (isNaN(studentId) || isNaN(subjectId))
        return res.status(400).json({ error: 'BAD_REQUEST', message: 'studentId and subjectId must be integers' })
      const { newStatus, reason, changedBy } = req.body || {}
      const VALID = ['Eligible', 'Medical Review', 'Not Eligible']
      if (!VALID.includes(newStatus))
        return res.status(400).json({ error: 'BAD_REQUEST', message: `newStatus must be one of ${VALID.join(', ')}` })
      if (!reason || !String(reason).trim())
        return res.status(400).json({ error: 'BAD_REQUEST', message: 'reason is required' })

      await client.query('BEGIN')
      const { rows: existing } = await client.query(
        `SELECT ct_status, hod_status FROM eligibility_list WHERE student_id=$1 AND subject_id=$2 FOR UPDATE`,
        [studentId, subjectId]
      )
      if (!existing.length) {
        await client.query('ROLLBACK')
        return res.status(404).json({ error: 'NOT_FOUND', message: 'eligibility record not found' })
      }
      const oldStatus = deriveStatus(existing[0])

      let ctStatus, hodStatus, approvedAt
      if (newStatus === 'Eligible')       { ctStatus='Approved'; hodStatus='Approved'; approvedAt=new Date() }
      else if (newStatus === 'Medical Review') { ctStatus='Pending'; hodStatus='Pending'; approvedAt=null }
      else                               { ctStatus='Rejected'; hodStatus='Rejected'; approvedAt=null }

      await client.query(
        `UPDATE eligibility_list SET ct_status=$1, hod_status=$2, approved_at=$3, remarks=$4
          WHERE student_id=$5 AND subject_id=$6`,
        [ctStatus, hodStatus, approvedAt, String(reason).trim(), studentId, subjectId]
      )
      await client.query(
        `INSERT INTO eligibility_status_log (student_id, subject_id, old_status, new_status, reason, changed_by)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [studentId, subjectId, oldStatus, newStatus, String(reason).trim(), changedBy || 'Unknown']
      )
      await client.query('COMMIT')
      res.json({ success: true, newStatus, oldStatus })
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {})
      next(err)
    } finally {
      client.release()
    }
  })
  ```

  Also update the `GET /records` route: add `s.student_id AS "studentId"` and `sub.subject_id AS "subjectId"` to the SELECT clause, and include them in the mapped response object.

  Files: `backend/src/routes/eligibility.js`
  Verify: `node --check backend/src/routes/eligibility.js` — exits 0.

---

- [ ] 5. **Create backend/src/routes/admin.js with duplicate detection**
  New file:
  ```js
  const express = require('express')
  const { query } = require('../db/pool')
  const router = express.Router()

  router.get('/duplicates', async (_req, res, next) => {
    try {
      const { rows: usnDuplicates } = await query(
        `SELECT usn, COUNT(*)::int AS count,
                array_agg(student_id::text) AS student_ids,
                array_agg(full_name) AS names
           FROM student GROUP BY usn HAVING COUNT(*) > 1 ORDER BY count DESC`
      )
      const { rows: admissionNoDuplicates } = await query(
        `SELECT admission_no, COUNT(*)::int AS count,
                array_agg(student_id::text) AS student_ids,
                array_agg(full_name) AS names
           FROM student GROUP BY admission_no HAVING COUNT(*) > 1 ORDER BY count DESC`
      )
      res.json({ usnDuplicates, admissionNoDuplicates })
    } catch (err) { next(err) }
  })

  module.exports = router
  ```
  Files: `backend/src/routes/admin.js` (new file)
  Verify: `node --check backend/src/routes/admin.js` — exits 0.

---

- [ ] 6. **Register admin router in index.js**
  In `backend/src/index.js`, after the existing route registrations, add:
  ```js
  const adminRouter = require('./routes/admin')
  // ...
  app.use('/api/v1/admin', adminRouter)
  ```
  Files: `backend/src/index.js`
  Verify: `node --check backend/src/index.js` — exits 0.

---

- [ ] 7. **Extend GET /eligibility/summary with bySubject and academic_year filter**
  In `backend/src/routes/eligibility.js`, in the `GET /summary` handler:
  - Accept optional `academic_year` query param.
  - Add it to the WHERE when present: `AND e.academic_year = $3`.
  - Run a second query for bySubject aggregation grouped by `sub.subject_name`.
  - Return `bySubject` array in response.

  Files: `backend/src/routes/eligibility.js`
  Verify: `node --check backend/src/routes/eligibility.js` — exits 0.

---

## PHASE 2 — Frontend (all TypeScript/TSX changes)

- [ ] 8. **Update types.ts — add studentId, subjectId to Student type**
  Add optional fields:
  ```ts
  export type Student = {
    // ... existing fields ...
    studentId?: number
    subjectId?: number
  }
  ```
  Files: `src/modules/eligibility/types.ts`
  Verify: `npx tsc --noEmit` — no new errors introduced.

---

- [ ] 9. **Update dashboardService.ts — add Notification type, getNotifications, markNotificationRead, timeline edit**
  - Add `Notification` type (id, title, body, link_type, link_id, is_read, created_at).
  - Update `TimelineEvent` type to add optional `event_id: number`.
  - Add `getNotifications(): Promise<Notification[]>` — `USE_MOCKS` path returns `[]`; real path: `apiFetch<Notification[]>('/dashboard/notifications')`.
  - Add `markNotificationRead(id: number): Promise<void>` — `USE_MOCKS` path returns; real path: `apiFetch('/dashboard/notifications/' + id + '/read', { method: 'PATCH' })`.
  - Add `updateTimeline(id: number, data: { title: string; description: string; event_date: string }): Promise<TimelineEvent>` — `apiFetch` with `method: 'PATCH'` to `/dashboard/timeline/` + id.

  Files: `src/services/dashboardService.ts`
  Verify: `npx tsc --noEmit` — exits 0.

---

- [ ] 10. **Update eligibilityService.ts — add DocumentRecord, getStudentDocuments, changeEligibilityStatus, getDuplicates; update getEligibilitySummary**
  - Add `DocumentRecord = { doc_id: number; file_name: string; file_type: string; uploaded_at: string }`.
  - Update `EligibilitySummary` to add optional `bySubject?: Array<{ subject: string; eligible: number; medicalReview: number; notEligible: number }>`.
  - Update `getEligibilitySummary` signature: add optional `academicYear?: string` third param; pass as `academic_year` in params when defined.
  - Add `getStudentDocuments(studentId: number): Promise<DocumentRecord[]>` — `apiFetch` GET at `/eligibility/${studentId}/documents`.
  - Add `changeEligibilityStatus(studentId: number, subjectId: number, newStatus: string, reason: string, changedBy: string): Promise<{success:boolean; newStatus:string; oldStatus:string}>` — `apiFetch` PATCH at `/eligibility/${studentId}/${subjectId}/status` with body.
  - Add `getDuplicates(): Promise<{ usnDuplicates: DuplicateGroup[]; admissionNoDuplicates: DuplicateGroup[] }>` where `DuplicateGroup = { usn?: string; admission_no?: string; count: number; student_ids: string[]; names: string[] }`. Path: `/admin/duplicates`.

  Files: `src/services/eligibilityService.ts`
  Verify: `npx tsc --noEmit` — exits 0.

---

- [ ] 11. **Update AppShell.tsx — real notifications from backend**
  - Remove the hardcoded `NOTIFICATIONS` constant.
  - Add state: `const [notifications, setNotifications] = useState<Notification[]>([])`.
  - Import `getNotifications`, `markNotificationRead`, `Notification` from `../../services/dashboardService`.
  - Import `useNavigate` is already imported.
  - In a `useEffect(() => { getNotifications().then(setNotifications).catch(() => {}) }, [])`.
  - Replace the static notification items in the dropdown with:
    ```tsx
    {notifications.length === 0 && (
      <div className="shell-notif-item"><span className="shell-notif-text">No new notifications</span></div>
    )}
    {notifications.slice(0, 5).map(n => (
      <div key={n.id} className="shell-notif-item">
        <span className="shell-notif-bar" />
        <span className="shell-notif-text">{n.title}</span>
        <button
          style={{ marginLeft: 'auto', fontSize: 11, background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 6, padding: '2px 8px', cursor: 'pointer' }}
          onClick={() => {
            markNotificationRead(n.id).catch(() => {})
            setNotifications(cur => cur.filter(x => x.id !== n.id))
            setNotifOpen(false)
            const path = n.link_type === 'fee' ? '/fees' : n.link_type === 'hallticket' ? '/hall-ticket' : '/data'
            navigate(path)
          }}
        >View</button>
      </div>
    ))}
    ```
  - Only show `shell-notif-dot` badge when `notifications.length > 0`.
  - Do NOT change any CSS class names or layout.

  Files: `src/shell/AppShell.tsx`
  Verify: `npx tsc --noEmit` — exits 0.

---

- [ ] 12. **Update DashboardPage.tsx — timeline edit**
  - Update state type: `timelineFull` becomes `TimelineEvent[]` (TimelineEvent now has optional `event_id`).
  - Import `updateTimeline` from dashboardService.
  - Add state: `editingId: number | null = null`, `editTitle: string`, `editDescription: string`, `editDate: string`, `editSaving: boolean`.
  - In the timeline modal, for each item add an Edit button (use `<button className="btn btn-ghost btn-sm">Edit</button>`) that sets `editingId = item.event_id`. When `editingId === item.event_id`, render an inline edit form below that item (do NOT replace the item, show the form below it):
    - `<input className="ds-select sm" value={editTitle} onChange={...} />` for title
    - `<input className="ds-select sm" type="date" value={editDate} onChange={...} />` for date
    - `<input className="ds-select sm" value={editDescription} onChange={...} />` for description
    - `<button className="btn btn-primary btn-sm" disabled={editSaving} onClick={handleSave}>Save</button>`
    - `<button className="btn btn-secondary btn-sm" onClick={() => setEditingId(null)}>Cancel</button>`
  - `handleSave`: validate `editTitle.trim()` non-empty and `editDate` is valid date. Call `updateTimeline(editingId, { title: editTitle.trim(), description: editDescription, event_date: editDate })`. On success: call `getTimeline().then(setTimelineFull)`, `setEditingId(null)`, `showToast('Timeline updated')`. On error: `showToast('Update failed')`.
  - Edit button is always visible (brief says ExamCell/Principal role only, but there's no auth system in the frontend yet — show it for all users as the demo has no role enforcement).

  Files: `src/modules/dashboard/DashboardPage.tsx`
  Verify: `npx tsc --noEmit` — exits 0.

---

- [ ] 13. **Overhaul EligibilityView.tsx — features 1, 4, 5, 6, 7, 8**
  This is the largest change. Apply all of the following while preserving existing layout, CSS classes, and table structure:

  **F1 — Debounced server-side search:**
  - Add `searchDebounced` state (string), `debounceRef = useRef<number|undefined>()`.
  - In search `onChange`: `clearTimeout(debounceRef.current); debounceRef.current = window.setTimeout(() => setSearchDebounced(e.target.value), 400)`.
  - Remove old client-side filtering for search from `filtered` useMemo — the backend handles it.

  **F4 — Dynamic analytics from API:**
  - Add `summary` state (`EligibilitySummary | null`).
  - In a `useEffect` depending on `[department, semester, academicYear]`: call `getEligibilitySummary(department, semester, academicYear)` and `setLoading` around it.
  - Use `summary` for StatCard values: `eligible = summary?.eligible ?? 0`, etc. When `summary?.total === 0` show 'No data' in a StatCard sub.
  - Keep the table filtering client-side for subject/status (they filter already-fetched records).

  **F5 — Filter dropdowns + Apply/Clear:**
  - Change the main data-fetch `useEffect` deps to `[department, semester, subject, eligibility, searchDebounced]` so every filter change fetches fresh records from the backend. Pass all params: `{ department, semester, subject: subject !== 'All Subjects' ? subject : undefined, status: eligibility !== 'All' ? eligibility : undefined, search: searchDebounced || undefined }`.
  - Reset `subject` to `'All Subjects'` when `department` changes (already done).
  - Add a Clear Filter button in the toolbar: `<Button variant="secondary" size="sm" onClick={clearFilters}>Clear Filters</Button>` where `clearFilters` sets `department='CSE', semester=3, subject='All Subjects', eligibility='All', setSearch(''), setSearchDebounced('')`.

  **F6 — Medical docs modal:**
  - Add states: `docsModal: { studentId: number; studentName: string } | null`, `docsList: DocumentRecord[]`, `docsLoading: boolean`.
  - In the table row for status === 'Medical Review', replace the `r.medical` text in the Medical Cert. column with `<button className="btn btn-ghost btn-sm" onClick={() => openDocs(r)}>View Docs</button>`.
  - `openDocs(r)`: `setDocsModal({ studentId: r.studentId!, studentName: r.name }); setDocsLoading(true); getStudentDocuments(r.studentId!).then(d => { setDocsList(d); setDocsLoading(false) }).catch(() => { setDocsLoading(false) })`.
  - Render docs modal when `docsModal !== null`: existing `ds-modal-backdrop > ds-modal` structure. Title: `Documents for {docsModal.studentName}`. Body: `docsLoading ? 'Loading…' : docsList.length ? table of file_name/file_type/uploaded_at : 'No documents uploaded yet'`. Footer: Close button.

  **F7 — Duplicates modal:**
  - Add states: `duplicatesOpen: boolean`, `duplicatesData: { usnDuplicates: DuplicateGroup[]; admissionNoDuplicates: DuplicateGroup[] } | null`, `duplicatesLoading: boolean`.
  - Add Duplicates button in `PageHeader` right slot (next to Import Data button): `<Button variant="secondary" size="sm" onClick={openDuplicates}>Duplicates</Button>`.
  - `openDuplicates`: `setDuplicatesOpen(true); setDuplicatesLoading(true); getDuplicates().then(d => { setDuplicatesData(d); setDuplicatesLoading(false) })`.
  - Render modal when `duplicatesOpen`: two sections (USN Duplicates, Admission No Duplicates). Each group shows `usn/admission_no, count, names (comma-separated)`. Show 'No duplicates found' when both arrays empty.

  **F8 — Change Status modal:**
  - Add a new `Actions` column header to the table (after Reason column).
  - In each row, add `<button className="btn btn-ghost btn-sm" onClick={() => setStatusModal({ row: r })}>Change</button>`.
  - Add states: `statusModal: { row: Student } | null`, `newStatus: string`, `statusReason: string`, `statusSaving: boolean`.
  - Render modal when `statusModal !== null`: current status (StatusBadge), new status `<select>` (Eligible / Medical Review / Not Eligible), reason `<textarea required>`, Confirm/Cancel.
  - On Confirm: validate `statusReason.trim()` non-empty; call `changeEligibilityStatus(statusModal.row.studentId!, statusModal.row.subjectId!, newStatus, statusReason, 'Exam Cell')`. On success: `showToast('Status updated'); setStatusModal(null); refetch records and summary`.

  Files: `src/modules/eligibility/EligibilityView.tsx`
  Verify: `npx tsc --noEmit` — exits 0. Manual: open `/data`, confirm search debounces, filters trigger API, Change Status persists after refresh.

---

## PHASE 3 — Integration Verification

- [ ] 14. **Run all backend syntax checks**
  ```powershell
  cd c:\Users\kavan\Downloads\EXAM-MODULE-main\EXAM-MODULE-main
  node --check backend/src/db/schema.js
  node --check backend/src/db/seed.js
  node --check backend/src/routes/dashboard.js
  node --check backend/src/routes/eligibility.js
  node --check backend/src/routes/admin.js
  node --check backend/src/index.js
  ```
  All must exit 0. Fix any syntax errors before proceeding.
  Verify: each command exits 0.

---

- [ ] 15. **Run TypeScript type check**
  ```powershell
  cd c:\Users\kavan\Downloads\EXAM-MODULE-main\EXAM-MODULE-main
  npx tsc --noEmit
  ```
  Must exit 0 with no errors. Fix any reported type errors.
  Verify: exit code 0.

---

- [ ] 16. **Start backend and run API smoke tests**
  ```powershell
  # Terminal 1 — start backend
  cd c:\Users\kavan\Downloads\EXAM-MODULE-main\EXAM-MODULE-main\backend
  node src/index.js

  # Terminal 2 — smoke tests
  Invoke-RestMethod GET http://localhost:8080/api/v1/notifications
  Invoke-RestMethod GET 'http://localhost:8080/api/v1/eligibility/records?department=CSE&semester=3'
  Invoke-RestMethod GET 'http://localhost:8080/api/v1/eligibility/summary?department=CSE&semester=3'
  Invoke-RestMethod GET http://localhost:8080/api/v1/admin/duplicates
  Invoke-RestMethod GET http://localhost:8080/api/v1/dashboard/timeline
  Invoke-RestMethod GET 'http://localhost:8080/api/v1/eligibility/1/documents'
  ```
  Verify: all return 2xx responses; `timeline` items include `event_id`; `summary` includes `bySubject`; `duplicates` returns `{usnDuplicates,admissionNoDuplicates}`.

---

## PHASE 4 — Implementation Summary

- [ ] 17. **Write final-summary.md**
  Write `c:\Users\kavan\Downloads\EXAM-MODULE-main\EXAM-MODULE-main\.agents\tasks\final-summary.md` with:
  - **Modified Files** (path + what changed)
  - **New Files** (path + purpose)
  - **New API Endpoints** (method + path + description)
  - **New Database Tables** (name + purpose)
  - **TypeScript Check Result** (exit code + any warnings)
  - **Backend Syntax Check Result** (per file)
  - **API Smoke Test Results** (each endpoint + status code + summary of response)

  Files: `.agents/tasks/final-summary.md` (new file)
  Verify: file exists and contains all required sections.

---

## API Endpoint Reference (all new endpoints this plan adds)

| Method | Path | Handler file | Purpose |
|--------|------|-------------|---------|
| GET | `/api/v1/notifications` | dashboard.js | Unread notifications |
| PATCH | `/api/v1/notifications/:id/read` | dashboard.js | Mark notification read |
| PATCH | `/api/v1/dashboard/timeline/:id` | dashboard.js | Edit timeline event |
| GET | `/api/v1/eligibility/:studentId/documents` | eligibility.js | List student's medical docs |
| POST | `/api/v1/eligibility/:studentId/documents` | eligibility.js | Upload medical document |
| PATCH | `/api/v1/eligibility/:studentId/:subjectId/status` | eligibility.js | Change eligibility status |
| GET | `/api/v1/admin/duplicates` | admin.js (new) | Detect duplicate students |

## Database Tables Added

| Table | Purpose |
|-------|---------|
| `notification` | App notifications shown in bell dropdown |
| `medical_document` | Uploaded medical certificates per student |
| `eligibility_status_log` | Audit trail for eligibility status changes |

## Existing Routes Modified

| Route | Change |
|-------|--------|
| `GET /api/v1/dashboard/timeline` | Now returns `event_id` per item |
| `GET /api/v1/eligibility/records` | Now returns `studentId`, `subjectId`; search covers `dept_name` |
| `GET /api/v1/eligibility/summary` | Now accepts `academic_year`; returns `bySubject` array |

## Existing Frontend Files Modified

| File | Features implemented |
|------|---------------------|
| `src/services/dashboardService.ts` | Notifications, timeline edit |
| `src/services/eligibilityService.ts` | Docs, status change, duplicates, summary extension |
| `src/modules/eligibility/types.ts` | studentId?, subjectId? on Student |
| `src/shell/AppShell.tsx` | Real notifications from DB |
| `src/modules/dashboard/DashboardPage.tsx` | Timeline edit |
| `src/modules/eligibility/EligibilityView.tsx` | Search F1, analytics F4, filters F5, docs F6, duplicates F7, status change F8 |

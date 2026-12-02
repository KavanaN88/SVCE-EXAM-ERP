# Implementation Plan — SVCE Eligibility Workflow Redesign

> **Worktree:** `.worktrees/eligibility-workflow`  
> **Backend start:** `cd backend && npm run dev`  
> **Frontend start:** `npm run dev` (root)  
> **Build check:** `npm run build` (root, TypeScript compile + Vite bundle)

---

- [ ] 1. **Database migrations** — extend `schema.js` with 3 new tables and 1 column.
      Append to the DDL string in `backend/src/db/schema.js`:
      - `eligibility_submissions` (all columns per spec, CHECK constraints, DEFAULT 'Draft')
      - `eligibility_submission_subjects` (ON DELETE CASCADE from submission_id)
      - `eligibility_approval_logs`
      - `ALTER TABLE eligibility_list ADD COLUMN IF NOT EXISTS is_year_back BOOLEAN DEFAULT false`
      All use `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`.
      Files: `backend/src/db/schema.js`
      Verify: `cd backend && node -e "require('./src/db/schema').initSchema().then(()=>console.log('OK')).catch(e=>{console.error(e);process.exit(1)})"` — prints `OK`.

- [ ] 2. **New backend route — eligibilityWorkflow.js** — create the full workflow router.
      File: `backend/src/routes/eligibilityWorkflow.js`
      Import `requireAuth` from `./auth` (already exported there). Implement:
      - `GET /submissions` — faculty/admin: `WHERE department_id = session.dept_id AND submitted_by = session.id`; hod: `WHERE department_id = session.dept_id`. JOIN to student for usn/name.
      - `GET /submissions/:id` — full detail + subjects array (JOIN eligibility_submission_subjects → subject).
      - `POST /submissions` — INSERT with `approval_status='Draft'`, `submitted_by=session.id`, `submitted_by_role=session.role`. Insert subjects rows in same transaction. Return created submission.
      - `PUT /submissions/:id` — allow update only when `approval_status IN ('Draft','Returned')`. Update submission + delete/reinsert subjects rows. Use transaction.
      - `POST /submissions/:id/submit` — transition `Draft→Pending`, set `submitted_at=NOW()`. Reject if not `Draft`.
      - `POST /submissions/:id/approve` — HOD only. Set `approval_status='Approved'`, `final_category=body.final_category`, log to `eligibility_approval_logs`. Use transaction.
      - `POST /submissions/:id/reject` — HOD only. Set `approval_status='Rejected'`, `hod_remarks=body.remarks`, log action. Use transaction.
      - `POST /submissions/:id/return` — HOD only. Set `approval_status='Returned'`, `hod_remarks=body.remarks`, log action. Use transaction.
      - `GET /hod-dashboard` — HOD only. Single query: COUNT(*), COUNT FILTER by status, COUNT FILTER WHERE is_year_back=true, all WHERE department_id = session dept.
      - `GET /subjects?department=X&semester=N` — SELECT from subject JOIN department WHERE dept_code=X AND semester=N.
      Role enforcement: for HOD-only routes, check `req.session.role === 'hod'`; return 403 otherwise. For submit/create, check `['faculty','admin','ExamCell','Principal'].includes(role)`.
      Input validation: required fields, numeric ranges, enum values for proposed_category and approval_status.
      Files: `backend/src/routes/eligibilityWorkflow.js`
      Verify: `cd backend && node -e "require('./src/routes/eligibilityWorkflow')" && echo OK` — no require errors.

- [ ] 3. **Register eligibilityWorkflow router in index.js.**
      Add `const eligibilityWorkflowRouter = require('./routes/eligibilityWorkflow')` and `app.use('/api/v1/eligibility-workflow', eligibilityWorkflowRouter)` after the existing eligibility mount.
      Files: `backend/src/index.js`
      Verify: `cd backend && node src/index.js` starts cleanly (Ctrl-C after seeing "schema ready").

- [ ] 4. **Update dashboard.js — replace analytics query.**
      Replace the `router.get('/analytics', ...)` handler:
      - Query `eligibility_submissions WHERE approval_status='Approved'`.
      - COUNT DISTINCT student_id WHERE final_category='Eligible' → eligible.
      - COUNT DISTINCT student_id WHERE final_category='Not Eligible' → notEligible.
      - COUNT DISTINCT student_id WHERE final_category='Year-Back' → yearBack.
      - totalStudents: separate query `SELECT COUNT(DISTINCT student_id)::int FROM student`.
      - Compute percentages using totalStudents (guard div-by-zero with `|| 1`).
      - Return `{ eligible, notEligible, yearBack, totalStudents, eligiblePct, notEligiblePct, yearBackPct }`.
      Also update `router.get('/analytics/details', ...)`: replace `'Medical Review'` allowed type with `'Year-Back'`. Update the query for `'Year-Back'` to `SELECT DISTINCT es.student_id, s.usn, s.full_name AS name ... FROM eligibility_submissions es JOIN student s ON ... WHERE es.final_category='Year-Back' AND es.approval_status='Approved'`.
      Remove `medicalPending` field from response entirely.
      Files: `backend/src/routes/dashboard.js`
      Verify: Backend starts; `GET /api/v1/dashboard/analytics` returns JSON with keys `eligible, notEligible, yearBack, totalStudents, eligiblePct, notEligiblePct, yearBackPct`.

- [ ] 5. **Update eligibility.js — remove medical endpoints.**
      - Delete the `GET /:studentId/documents` handler entirely.
      - Delete the `POST /:studentId/documents` handler entirely.
      - Delete the `PATCH /:studentId/:subjectId/status` handler entirely.
      - Delete the `deriveStatus` function and its usage.
      - In `GET /records`: remove `medical` field from the mapped output; keep all other fields. Remove `'Medical Review'` from the status filter logic (the status filter just passes through to the WHERE clause on hod_status/ct_status — with the old mapping gone, callers that still pass status filter values will get back no Medical Review rows, which is correct).
      - In `GET /summary`: remove `medicalReview` from the returned object (keep `eligible`, `notEligible`, `total`, `bySubject`). Remove `medical` / `medical_review` columns from the aggregate query.
      - Keep `/import` unchanged.
      Files: `backend/src/routes/eligibility.js`
      Verify: Backend starts without error; `GET /api/v1/eligibility/records` returns JSON array (may be empty).

- [ ] 6. **Update dashboardService.ts — replace medicalPending with yearBack.**
      - In `AnalyticsSummary` type: replace `medicalPending: number` with `yearBack: number`. Add `eligiblePct`, `notEligiblePct`, `yearBackPct` fields (all `number`).
      - In `MOCK_ANALYTICS`: replace `medicalPending: 9.2` with `yearBack: 9.2`.
      - `getAnalytics()` return type is already `Promise<AnalyticsSummary>` — no change needed.
      - In `getAnalyticsDetails()`: replace `'Medical Review'` mock allowed type check to `'Year-Back'`.
      Files: `src/services/dashboardService.ts`
      Verify: `npm run build` — TypeScript compiles without errors.

- [ ] 7. **Update DashboardPage.tsx — donut chart + stat cards.**
      Replace the bar-chart section (the `analyticsRows`/`dash-bar-col` block) with an SVG donut:
      - `<svg viewBox="0 0 200 200">` with `cx=100 cy=100 r=70 strokeWidth=30 fill="none"`.
      - Compute three `<circle>` segments using `strokeDasharray` / `strokeDashoffset`. Circumference = `2 * π * 70 ≈ 439.82`. Segments in order: Eligible `#269C70`, Year-Back `#E7A23C`, Not Eligible `#E47F6A`. Each segment's dasharray = `(pct/100)*circumference`, offset = `-sum_of_prior_segments`.
      - Centre text: `analytics.totalStudents` + `'Students'` via `<text x="100" y="96">` and `<text x="100" y="112">`.
      - Legend below the SVG: coloured dot + label + count + percentage, one row per category.
      - Loading state (analytics === null): render `<p>Loading...</p>` inside the panel.
      - Empty state (totalStudents === 0): render a grey ring + `'No approved records yet'` text.
      - Click on a segment or legend row calls `openAnalyticsDetails(label, 1)` — reuses the existing analytics details modal unchanged.
      Replace stat cards: remove `Medical Review` card, replace with `Year-Back` card reading `analytics.yearBack` (count) or `analytics.yearBackPct`. Keep Total Students, Eligible, Not Eligible cards. Update label/value references from `analytics.medicalPending` → `analytics.yearBack` / `analytics.yearBackPct`.
      Files: `src/modules/dashboard/DashboardPage.tsx`, `src/modules/dashboard/dashboard.css`
      Verify: `npm run build` — no TypeScript errors.

- [ ] 8. **Update EligibilityView.tsx — remove medical actions, add Year-Back badge.**
      - Remove the `docsModal` state and all code that sets it (`openDocs`, `setDocsModal`).
      - Remove the `F6: Medical Docs Modal` JSX block entirely.
      - Remove `getStudentDocuments`, `DocumentRecord` imports from `eligibilityService`.
      - Remove the `statusModal` / `F8: Change Status Modal` JSX block and all state (`statusModal`, `newStatus`, `statusReason`, `statusSaving`, `handleStatusChange`).
      - Remove `changeEligibilityStatus` import.
      - In the table header: remove `'Medical Cert.'` and `'Actions'` columns (11 cols → 9 cols).
      - In the table body: remove the `<td>` for medical and the `<td>` actions column.
      - Update `colSpan` on empty/loading rows from 11 → 9.
      - In the eligibility filter `<select>`: remove `<option>Medical Review</option>`.
      - In summary `StatCard` for `medicalReview`: replace with `notEligible` (keep the existing `NotEligible` card, rename `medicalReview` card to show nothing or remove it — remove it, there are now 3 summary cards: Eligible, Not Eligible, Total).
      - In `EligibilitySummary` usage: `summary?.medicalReview` references must be removed (the type still has the field but the UI no longer shows it).
      - Add Year-Back badge: in the status cell, if `r.is_year_back === true`, render `<span className="badge badge-info">Year-Back</span>` instead of `<StatusBadge status={r.status} />`.
      - Add `is_year_back?: boolean` to the `Student` type in `types.ts`.
      Files: `src/modules/eligibility/EligibilityView.tsx`, `src/modules/eligibility/types.ts`
      Verify: `npm run build` — no errors.

- [ ] 9. **Update eligibilityService.ts — remove medical functions, update summary type.**
      - Remove `getStudentDocuments` function.
      - Remove `changeEligibilityStatus` function.
      - In `EligibilitySummary`: replace `medicalReview: number` with an optional or removed field (remove `medicalReview` from both the type and the mock return in `getEligibilitySummary`; keep `eligible`, `notEligible`, `total`, `bySubject`).
      - In `bySubject` array type: remove `medicalReview` field.
      - Remove `DocumentRecord` type.
      Files: `src/services/eligibilityService.ts`
      Verify: `npm run build` — no errors after EligibilityView and dashboardService changes in steps 6–8 are applied.

- [ ] 10. **Create new frontend service — eligibilityWorkflowService.ts.**
       Export types and API functions for the three new pages:
       - `SubmissionListItem`, `SubmissionDetail`, `SubjectRow`, `HODDashboard` types matching backend responses.
       - `getSubmissions(filters?)` → `GET /eligibility-workflow/submissions`
       - `getSubmission(id)` → `GET /eligibility-workflow/submissions/:id`
       - `createSubmission(body)` → `POST /eligibility-workflow/submissions`
       - `updateSubmission(id, body)` → `PUT /eligibility-workflow/submissions/:id`
       - `submitForApproval(id)` → `POST /eligibility-workflow/submissions/:id/submit`
       - `approveSubmission(id, body)` → `POST /eligibility-workflow/submissions/:id/approve`
       - `rejectSubmission(id, body)` → `POST /eligibility-workflow/submissions/:id/reject`
       - `returnSubmission(id, body)` → `POST /eligibility-workflow/submissions/:id/return`
       - `getHODDashboard()` → `GET /eligibility-workflow/hod-dashboard`
       - `getSubjectsForDept(department, semester)` → `GET /eligibility-workflow/subjects?department=X&semester=N`
       All functions use `apiFetch` from `./api`. No mock data branch needed (USE_MOCKS guard can return empty stubs).
       Files: `src/services/eligibilityWorkflowService.ts`
       Verify: `npm run build` — file type-checks cleanly.

- [ ] 11. **Create DataEntryPage.tsx.**
       File: `src/modules/eligibility/DataEntryPage.tsx`
       Sections:
       A. Student Details form fields: USN input (onBlur → `GET /eligibility/records?search=<usn>` to auto-fill name/dept), Admission Number, Student Name, Email, Contact Number, Department `<select>` (fetch from `/meta/tables/department/data` or hardcode `['CSE','ECE','MECH','CIVIL','EEE']`), Course, Batch Year, Semester `<select>` 1–8, Section, Academic Year.
       B. Subject table with dynamic rows. "Add Subject" button appends a blank row. Each row: Subject Code `<select>` (call `getSubjectsForDept(dept, semester)` on dept/semester change), Subject Name auto-fills from selected subject, IA Marks number input (0–50), Assignment Marks (0–50), Attendance % (0–100), No-Due checkbox, Remarks text. Remove button on each row (disabled if only one row).
       C. Proposed Category radio: Eligible / Not Eligible / Year-Back. Selecting Year-Back sets `is_year_back=true` in payload.
       D. Buttons: "Save as Draft" → `createSubmission({...form, approval_status:'Draft'})` then navigate to `/eligibility/submissions`. "Submit for HOD Approval" → `createSubmission()` then `submitForApproval(id)` then navigate to `/eligibility/submissions`.
       Validation: all required fields, at least one subject row, marks in range.
       Show `<Toast>` on success/error using `useToast` from `../../components/ui`.
       Use existing CSS classes (`page-wrapper`, `content-panel`, `ds-select`, `btn`, etc.) — no new CSS file needed beyond minor additions to `eligibility.css`.
       Files: `src/modules/eligibility/DataEntryPage.tsx`, `src/modules/eligibility/eligibility.css` (minor additions)
       Verify: `npm run build` — no TypeScript errors.

- [ ] 12. **Create SubmissionsListPage.tsx.**
       File: `src/modules/eligibility/SubmissionsListPage.tsx`
       - Load from `getSubmissions()` on mount.
       - Table columns: USN, Student Name, Semester, Section, Proposed Category, Status badge, Submitted At, Actions.
       - Status badge mapping: Draft→neutral, Pending→warning, Approved→success, Rejected→danger, Returned→orange (use `badge badge-warning` for Returned with inline orange color override or add CSS class).
       - Actions: "Edit" button (visible when status is Draft or Returned) → `navigate('/eligibility/data-entry?id='+row.submission_id)`. "View" button → `navigate('/eligibility/submissions/'+row.submission_id)` (or inline expand, implementer's choice — inline expand is simpler).
       - Filters: `<select>` for status (All / Draft / Pending / Approved / Rejected / Returned) and semester (All / 1–8), plus a search input for USN/name. Filtering runs client-side on the loaded list.
       - Use `<PageHeader>`, `<Pagination>`, `<StatusBadge>`, `<Toast>` from `../../components/ui`.
       Files: `src/modules/eligibility/SubmissionsListPage.tsx`
       Verify: `npm run build` — no TypeScript errors.

- [ ] 13. **Update DataEntryPage.tsx to handle edit mode (pre-fill from existing submission).**
       When `?id=<submissionId>` is in the URL (useSearchParams), call `getSubmission(id)` and pre-fill all form state. The save/submit buttons send `updateSubmission(id, ...)` instead of `createSubmission`. Show an error if the submission status is not Draft or Returned.
       Files: `src/modules/eligibility/DataEntryPage.tsx`
       Verify: `npm run build` — no TypeScript errors.

- [ ] 14. **Create HODApprovalPage.tsx.**
       File: `src/modules/eligibility/HODApprovalPage.tsx`
       A. Summary cards: call `getHODDashboard()` on mount. Show Total Submitted, Pending, Approved, Rejected, Year-Back counts using `<StatCard>`.
       B. Submissions table: load `getSubmissions()`. Columns: USN, Student Name, Dept, Semester, Section, Proposed Category, Status badge, Submitted By, Submitted At. Filters: Semester `<select>`, Section `<input>` text, USN search `<input>`, Status `<select>`, Category `<select>`. Filtering is client-side.
       C. Row click expands an inline details panel: show student info fields + subject table (from `getSubmission(id)` on expand).
       D. Action buttons in the expanded panel: Approve, Reject, Return. Each opens a small modal/inline form for HOD remarks. On confirm:
          - Approve → `approveSubmission(id, { final_category, remarks })`.
          - Reject → `rejectSubmission(id, { remarks })`.
          - Return → `returnSubmission(id, { remarks })`.
       After each action: re-fetch submissions and re-fetch HOD dashboard counts.
       Show `<Toast>` notifications.
       Files: `src/modules/eligibility/HODApprovalPage.tsx`
       Verify: `npm run build` — no TypeScript errors.

- [ ] 15. **Wire new pages into App.tsx routing.**
       Add imports for DataEntryPage, SubmissionsListPage, HODApprovalPage.
       Add routes under the existing `<Route path="/" element={<AppShell />}>`:
       - `<Route path="eligibility/data-entry" element={<DataEntryPage />} />`
       - `<Route path="eligibility/submissions" element={<SubmissionsListPage />} />`
       - `<Route path="eligibility/hod-approval" element={<HODApprovalPage />} />`
       Keep the existing `<Route path="data" element={<EligibilityPage />} />` unchanged.
       Files: `src/App.tsx`
       Verify: `npm run build` — no errors.

- [ ] 16. **Wire new pages into AppShell.tsx navigation.**
       In the `NAV_ITEMS` array, rename the current `'Data'` item label to `'Eligibility'` (path stays `/data`).
       In the `moreOpen` dropdown menu, add three new buttons above "Reports":
       - "Data Entry" → `navigate('/eligibility/data-entry')`
       - "Submissions" → `navigate('/eligibility/submissions')`
       - "HOD Approval" → `navigate('/eligibility/hod-approval')`
       No structural changes — just additional `<button>` elements in the existing `shell-more-menu` div.
       Files: `src/shell/AppShell.tsx`
       Verify: `npm run build` — no errors.

- [ ] 17. **Update StatusBadge in ui/index.tsx — add new status values.**
       Add to `BADGE_MAP`:
       - `'Draft': 'neutral'`
       - `'Pending': 'warning'` (already exists via fees — verify no conflict; it maps to the same variant so safe)
       - `'Approved': 'success'`
       - `'Rejected': 'danger'`
       - `'Returned': 'warning'`
       - `'Year-Back': 'info'`
       Files: `src/components/ui/index.tsx`
       Verify: `npm run build` — no errors.

- [ ] 18. **Header improvement — shell.css + AppShell.tsx.**
       In `shell.css`, update `.shell-brand-copy strong`: increase `font-size` to `16px`, `font-weight` to `700`.
       Update `.shell-brand-copy span`: ensure it is always visible (remove `display:none` if any, keep `font-size:11px`).
       In `AppShell.tsx` profile dropdown panel, the `<small>` element already renders `roleLabel(user.role)` — verify it is present (it is, in the existing code). No change needed to AppShell.tsx for the role display.
       Files: `src/shell/shell.css`
       Verify: `npm run build` — no errors.

---

## Digest

| File | Block(s) changed | Test/verify |
|---|---|---|
| `backend/src/db/schema.js` | DDL string — append 3 new CREATE TABLE IF NOT EXISTS blocks + ALTER TABLE | `node -e "require('./src/db/schema').initSchema()"` |
| `backend/src/routes/eligibilityWorkflow.js` | New file — 10 route handlers, requireAuth from auth.js | `node -e "require('./src/routes/eligibilityWorkflow')"` |
| `backend/src/index.js` | Lines after `eligibilityRouter` mount — add require + app.use | Server starts cleanly |
| `backend/src/routes/dashboard.js` | `router.get('/analytics', ...)` (lines ~56–75) + `/analytics/details` allowed types | `GET /api/v1/dashboard/analytics` returns new shape |
| `backend/src/routes/eligibility.js` | Remove `deriveStatus`, `GET /:studentId/documents`, `POST /:studentId/documents`, `PATCH /:studentId/:subjectId/status`; trim `/records` and `/summary` responses | Server starts; `/eligibility/records` works |
| `src/services/dashboardService.ts` | `AnalyticsSummary` type, `MOCK_ANALYTICS`, `getAnalyticsDetails` allowed type | `npm run build` |
| `src/modules/dashboard/DashboardPage.tsx` | Stat cards block + analytics panel (bar chart → donut SVG) | `npm run build` |
| `src/modules/dashboard/dashboard.css` | Add `.dash-donut-*` helper classes if needed | `npm run build` |
| `src/modules/eligibility/EligibilityView.tsx` | Remove F6/F8 modal blocks + Medical Cert/Actions columns + status filter option | `npm run build` |
| `src/modules/eligibility/types.ts` | Add `is_year_back?: boolean` to Student type | `npm run build` |
| `src/services/eligibilityService.ts` | Remove `getStudentDocuments`, `changeEligibilityStatus`, `DocumentRecord`; remove `medicalReview` from `EligibilitySummary` | `npm run build` |
| `src/services/eligibilityWorkflowService.ts` | New file — all workflow API calls | `npm run build` |
| `src/modules/eligibility/DataEntryPage.tsx` | New file | `npm run build` |
| `src/modules/eligibility/SubmissionsListPage.tsx` | New file | `npm run build` |
| `src/modules/eligibility/HODApprovalPage.tsx` | New file | `npm run build` |
| `src/modules/eligibility/eligibility.css` | Minor additions for new pages | `npm run build` |
| `src/App.tsx` | 3 new `<Route>` entries inside AppShell wrapper | `npm run build` |
| `src/shell/AppShell.tsx` | 3 new buttons in `moreOpen` menu; rename Data→Eligibility nav label | `npm run build` |
| `src/components/ui/index.tsx` | `BADGE_MAP` — 4 new entries | `npm run build` |
| `src/shell/shell.css` | `.shell-brand-copy strong` font-size/weight | `npm run build` |

**Build commands discovered:**
- Frontend: `npm run build` (Vite + TypeScript, root directory)
- Backend: `cd backend && node src/index.js` (or `npm run dev`)
- No test suite exists; verification is TypeScript compile (`npm run build`) + manual server start.

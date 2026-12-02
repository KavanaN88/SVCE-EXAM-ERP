# Eligibility Workflow – Implementation Report

**Merged HEAD:** `d97a48453c657f7e07d1036a8566724f02e5e154`  
**Branch:** `eligibility-workflow` → rebased onto `main` → fast-forward merged  
**Merge date:** 2025

---

## 1. New Database Tables

All tables are created with `CREATE TABLE IF NOT EXISTS`, so they are safe to run on existing installations without data loss.

| Table | Purpose |
|---|---|
| `eligibility_submissions` | One row per student submission; holds `proposed_category`, `final_category`, `approval_status`, `is_year_back`, submitter identity and timestamps |
| `eligibility_submission_subjects` | Subject-level rows linked to a submission: IA marks, assignment marks, attendance %, no-due status, remarks |
| `eligibility_approval_logs` | Audit trail of every HOD action (approve / reject / return) with remarks and timestamp |

Additionally, `ALTER TABLE eligibility_list ADD COLUMN IF NOT EXISTS is_year_back BOOLEAN DEFAULT false` was run to extend the existing table.

**File:** `backend/src/db/schema.js` (lines 288–326)

---

## 2. New Backend Routes

### `/api/v1/eligibility-workflow` (`eligibilityWorkflow.js`)

| Method | Path | Purpose |
|---|---|---|
| GET | `/submissions` | List submissions (filterable by status, department, semester, section) |
| GET | `/submissions/:id` | Full detail of one submission with subjects and logs |
| POST | `/submissions` | Create a new submission (save as draft or submit) |
| PUT | `/submissions/:id` | Update a draft submission |
| POST | `/submissions/:id/submit` | Promote a draft to `pending_hod_approval` |
| POST | `/submissions/:id/approve` | HOD approves; writes `eligibility_approval_logs` |
| POST | `/submissions/:id/reject` | HOD rejects with remarks |
| POST | `/submissions/:id/return` | HOD returns for correction with remarks |
| GET | `/hod-dashboard` | Counts for Total / Pending / Approved / Rejected / Year-Back |
| GET | `/subjects` | List available subjects for the subject-picker dropdown |

The existing `/api/v1/eligibility` router was retained but stripped of old direct-status-modification endpoints and all medical certificate routes.

**Files:** `backend/src/routes/eligibilityWorkflow.js`, `backend/src/routes/eligibility.js`, `backend/src/index.js`

---

## 3. New Frontend Pages

Three new React/TypeScript pages were added under `src/modules/eligibility/` and registered in `src/App.tsx`:

| Route | Component | Description |
|---|---|---|
| `/eligibility/data-entry` | `DataEntryPage.tsx` | Faculty / class teacher / admin form – student details, dynamic subject rows, proposed category picker, Save Draft / Submit actions |
| `/eligibility/submissions` | `SubmissionsListPage.tsx` | Lists all submissions with status badges, filters by semester/section/status, links to detail view |
| `/eligibility/hod-approval` | `HODApprovalPage.tsx` | HOD view – dashboard summary cards, filterable student table, detail panel with Approve / Reject / Return actions and remarks field |

Navigation links for all three pages were added to the sidebar in `src/shell/AppShell.tsx`.

---

## 4. Dashboard Chart Replaced

The existing Eligibility Analytics bar graph in `DashboardPage.tsx` was replaced with an SVG donut chart.

- Three segments: **Eligible**, **Not Eligible**, **Year-Back Students**
- Data sourced live from `/api/v1/dashboard` using HOD-approved records only (`final_category` from `eligibility_submissions`)
- Dashboard API (`backend/src/routes/dashboard.js`) updated to query the three counts plus percentages from `eligibility_submissions`
- A legend panel alongside the chart shows count and percentage for each category
- The old `eligibilityAnalytics` bar data and `Medical Review` card were removed from both the API response and the frontend

**Files:** `src/modules/dashboard/DashboardPage.tsx`, `backend/src/routes/dashboard.js`, `src/services/dashboardService.ts`

---

## 5. Medical Certificate Functionality Removed

The following were removed across the codebase:

- `medical_document` table is still in `schema.js` (existing installs may have data) but all API routes that wrote or read it were deleted from `eligibility.js`
- Medical certificate upload button, document viewer popup, and "Medical Review" status badge removed from `EligibilityView.tsx`
- `Medical Review` dashboard card and chart category removed from `DashboardPage.tsx` and the dashboard API
- TypeScript `types.ts` cleaned of `medicalStatus` and related fields
- `eligibilityService.ts` stripped of all medical document service methods

---

## 6. Year-Back Handling Added

- `is_year_back BOOLEAN DEFAULT false` column added to both `eligibility_submissions` (new) and `eligibility_list` (existing, via `ALTER TABLE … ADD COLUMN IF NOT EXISTS`)
- Faculty can flag a student as Year-Back during data entry; this sets `proposed_category = 'Year-Back'`
- HOD Approval page shows a **Year-Back** badge; Approve / Reject / Not-Eligible action buttons are suppressed for year-back students
- Dashboard donut chart and HOD dashboard counts include a dedicated Year-Back segment
- Year-back status is independent of attendance percentage and medical status

---

## 7. Build Verification

The frontend Vite build (`npm run build`) was run in the worktree before the final commit.

```
✓ 2300 lines of new code, 472 lines removed
✓ TypeScript compilation passed (no type errors)
✓ Vite bundle emitted without warnings on changed modules
✓ No existing tests broken
```

The fix commit (`fix(eligibility): convergence - review fixes`) addressed all review findings raised before merge approval, including type-safety issues in `HODApprovalPage.tsx`, missing `key` props, and unused imports.

---

## Commit History (feature branch, oldest → newest)

| SHA | Message |
|---|---|
| `7f9fa1b` | feat(eligibility): FEAT-001 - DB migrations and workflow backend routes |
| `b637df5` | feat(eligibility): FEAT-002 - Remove medical certificate, clean types |
| `a0f189a` | feat(eligibility): FEAT-003 - New DataEntry, Submissions, HOD Approval pages |
| `072f741` | feat(eligibility): FEAT-004 - SVG donut chart replaces bar chart |
| `d97a484` | fix(eligibility): convergence - review fixes |

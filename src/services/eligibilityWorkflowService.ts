/**
 * eligibilityWorkflowService.ts
 * Service layer for the two-stage eligibility workflow (FEAT-003).
 */

import { apiFetch, USE_MOCKS } from './api'

/* ── Types ─────────────────────────────────────────────────────────────── */

export type SubjectRow = {
  id?: number
  subject_id: number | ''
  subject_code: string
  subject_name: string
  ia_marks: number | ''
  assignment_marks: number | ''
  attendance_percentage: number | ''
  subject_no_due_status: boolean
  remarks: string
}

export type SubmissionListItem = {
  submission_id: number
  usn: string
  full_name: string
  semester: number
  section: string
  proposed_category: 'Eligible' | 'Not Eligible' | 'Year-Back'
  approval_status: 'Draft' | 'Pending' | 'Approved' | 'Rejected' | 'Returned'
  submitted_at: string
  is_year_back: boolean
}

export type SubmissionDetail = SubmissionListItem & {
  email: string
  dept_code: string
  hod_remarks: string | null
  subjects: SubjectRow[]
}

export type HODDashboard = {
  total: number
  pending: number
  approved: number
  rejected: number
  year_back: number
}

export type SubjectOption = {
  subject_id: number
  subject_code: string
  subject_name: string
}

/* ── Helpers ────────────────────────────────────────────────────────────── */

const BASE = '/eligibility-workflow'

/* ── API functions ──────────────────────────────────────────────────────── */

export async function getSubmissions(
  filters?: { status?: string; semester?: number },
): Promise<SubmissionListItem[]> {
  if (USE_MOCKS) return []
  return apiFetch<SubmissionListItem[]>(`${BASE}/submissions`, {
    params: filters as Record<string, string | number | boolean | undefined>,
  })
}

export async function getSubmission(id: number): Promise<SubmissionDetail> {
  if (USE_MOCKS) {
    return {
      submission_id: id,
      usn: '',
      full_name: '',
      semester: 1,
      section: '',
      proposed_category: 'Eligible',
      approval_status: 'Draft',
      submitted_at: '',
      is_year_back: false,
      email: '',
      dept_code: '',
      hod_remarks: null,
      subjects: [],
    }
  }
  return apiFetch<SubmissionDetail>(`${BASE}/submissions/${id}`)
}

export async function createSubmission(body: object): Promise<SubmissionDetail> {
  if (USE_MOCKS) {
    return {
      submission_id: 0,
      usn: '',
      full_name: '',
      semester: 1,
      section: '',
      proposed_category: 'Eligible',
      approval_status: 'Draft',
      submitted_at: '',
      is_year_back: false,
      email: '',
      dept_code: '',
      hod_remarks: null,
      subjects: [],
    }
  }
  return apiFetch<SubmissionDetail>(`${BASE}/submissions`, { method: 'POST', body })
}

export async function updateSubmission(
  id: number,
  body: object,
): Promise<SubmissionDetail> {
  if (USE_MOCKS) {
    return {
      submission_id: id,
      usn: '',
      full_name: '',
      semester: 1,
      section: '',
      proposed_category: 'Eligible',
      approval_status: 'Draft',
      submitted_at: '',
      is_year_back: false,
      email: '',
      dept_code: '',
      hod_remarks: null,
      subjects: [],
    }
  }
  return apiFetch<SubmissionDetail>(`${BASE}/submissions/${id}`, {
    method: 'PUT',
    body,
  })
}

export async function submitForApproval(id: number): Promise<{ success: boolean }> {
  if (USE_MOCKS) return { success: true }
  return apiFetch<{ success: boolean }>(`${BASE}/submissions/${id}/submit`, {
    method: 'POST',
  })
}

export async function approveSubmission(
  id: number,
  body: { final_category: string; remarks?: string },
): Promise<{ success: boolean }> {
  if (USE_MOCKS) return { success: true }
  return apiFetch<{ success: boolean }>(`${BASE}/submissions/${id}/approve`, {
    method: 'POST',
    body,
  })
}

export async function rejectSubmission(
  id: number,
  body: { remarks: string },
): Promise<{ success: boolean }> {
  if (USE_MOCKS) return { success: true }
  return apiFetch<{ success: boolean }>(`${BASE}/submissions/${id}/reject`, {
    method: 'POST',
    body,
  })
}

export async function returnSubmission(
  id: number,
  body: { remarks: string },
): Promise<{ success: boolean }> {
  if (USE_MOCKS) return { success: true }
  return apiFetch<{ success: boolean }>(`${BASE}/submissions/${id}/return`, {
    method: 'POST',
    body,
  })
}

export async function getHODDashboard(): Promise<HODDashboard> {
  if (USE_MOCKS) return { total: 0, pending: 0, approved: 0, rejected: 0, year_back: 0 }
  return apiFetch<HODDashboard>(`${BASE}/hod-dashboard`)
}

export async function getSubjectsForDept(
  department: string,
  semester: number,
): Promise<SubjectOption[]> {
  if (USE_MOCKS) return []
  return apiFetch<SubjectOption[]>(`${BASE}/subjects`, {
    params: { department, semester },
  })
}

/**
 * eligibilityService.ts
 */
import { USE_MOCKS, apiFetch, API_BASE } from './api'
import type { Student } from '../modules/eligibility/types'

export type EligibilitySummary = {
  eligible:      number
  medicalReview: number
  notEligible:   number
  total:         number
  bySubject?: Array<{
    subject: string
    eligible: number
    medicalReview: number
    notEligible: number
  }>
}

export type EligibilityFilters = {
  department?: string
  semester?:   number
  subject?:    string
  status?:     string
  search?:     string
}

export type DocumentRecord = {
  doc_id: number
  file_name: string
  file_type: string
  uploaded_at: string
}

export type DuplicateGroup = {
  usn?: string
  admission_no?: string
  count: number
  student_ids: string[]
  names: string[]
}

/* ── Service functions ───────────────────────────────────────────────────── */

/**
 * GET /eligibility/records?department=&semester=&subject=&status=&search=
 */
export async function getEligibilityRecords(filters: EligibilityFilters): Promise<Student[]> {
  if (USE_MOCKS) {
    const { createDemoData } = await import('../modules/eligibility/mockData')
    const all = createDemoData()
    return all.filter(r => {
      if (filters.department && r.department !== filters.department) return false
      if (filters.semester   && r.semester   !== filters.semester)   return false
      if (filters.subject    && filters.subject !== 'All Subjects' && r.subject !== filters.subject) return false
      if (filters.status     && filters.status !== 'All' && r.status !== filters.status)             return false
      if (filters.search) {
        const q = filters.search.toLowerCase()
        return [r.name, r.usn, r.subject, r.subjectCode].some(v => v.toLowerCase().includes(q))
      }
      return true
    })
  }
  return apiFetch<Student[]>('/eligibility/records', { params: filters as Record<string, string | number | boolean | undefined> })
}

/**
 * GET /eligibility/summary?department=&semester=&academic_year=
 */
export async function getEligibilitySummary(
  department: string,
  semester: number,
  academicYear?: string,
): Promise<EligibilitySummary> {
  if (USE_MOCKS) {
    const { createDemoData } = await import('../modules/eligibility/mockData')
    const scoped = createDemoData().filter(r => r.department === department && r.semester === semester)
    return {
      eligible:      scoped.filter(r => r.status === 'Eligible').length,
      medicalReview: scoped.filter(r => r.status === 'Medical Review').length,
      notEligible:   scoped.filter(r => r.status === 'Not Eligible').length,
      total:         scoped.length,
    }
  }
  return apiFetch<EligibilitySummary>('/eligibility/summary', {
    params: {
      department,
      semester,
      // Normalize en-dash to hyphen before the request (seeded rows use '2024-25')
      ...(academicYear ? { academic_year: academicYear.replace(/\u2013/g, '-') } : {}),
    },
  })
}

/**
 * GET /eligibility/:studentId/documents
 */
export async function getStudentDocuments(studentId: number): Promise<DocumentRecord[]> {
  if (USE_MOCKS) return []
  return apiFetch<DocumentRecord[]>('/eligibility/' + studentId + '/documents')
}

/**
 * PATCH /eligibility/:studentId/:subjectId/status
 */
export async function changeEligibilityStatus(
  studentId: number,
  subjectId: number,
  newStatus: string,
  reason: string,
  changedBy: string,
): Promise<{ success: boolean; newStatus: string; oldStatus: string }> {
  if (USE_MOCKS) return { success: true, newStatus, oldStatus: newStatus }
  return apiFetch<{ success: boolean; newStatus: string; oldStatus: string }>(
    '/eligibility/' + studentId + '/' + subjectId + '/status',
    { method: 'PATCH', body: { newStatus, reason, changedBy } },
  )
}

/**
 * GET /admin/duplicates
 */
export async function getDuplicates(): Promise<{ usnDuplicates: DuplicateGroup[]; admissionNoDuplicates: DuplicateGroup[] }> {
  if (USE_MOCKS) return { usnDuplicates: [], admissionNoDuplicates: [] }
  return apiFetch<{ usnDuplicates: DuplicateGroup[]; admissionNoDuplicates: DuplicateGroup[] }>('/admin/duplicates')
}

/**
 * GET /admin/reports/eligibility — per-department eligibility aggregates.
 */
export type DepartmentReportRow = {
  dept_code: string
  dept_name: string
  eligible: number
  medical_review: number
  not_eligible: number
  total: number
}

export async function getDepartmentReports(): Promise<DepartmentReportRow[]> {
  if (USE_MOCKS) return []
  return apiFetch<DepartmentReportRow[]>('/admin/reports/eligibility')
}

/**
 * POST /eligibility/import — multipart upload; the backend validates each row,
 * skips duplicate USNs, and persists valid rows to PostgreSQL.
 */
export type ImportRowError = { row: number; message: string }

export type ImportSummary = {
  imported: number
  duplicates: number
  errors: ImportRowError[]
  importedUsns: string[]
}

export async function importEligibilityData(file: File): Promise<ImportSummary> {
  if (USE_MOCKS) {
    return { imported: 0, duplicates: 0, errors: [], importedUsns: [] }
  }
  const form = new FormData()
  form.append('file', file)

  // Bearer token (apiFetch cannot be used — the body is multipart)
  let auth: Record<string, string> = {}
  try {
    const token = JSON.parse(localStorage.getItem('svce_session') ?? 'null')?.token
    if (token) auth = { Authorization: `Bearer ${token}` }
  } catch { /* malformed stored session — proceed without header */ }

  const response = await fetch(`${API_BASE}/eligibility/import`, {
    method: 'POST',
    headers: { Accept: 'application/json', ...auth },
    body: form,
  })
  if (!response.ok) {
    const text = await response.text().catch(() => response.statusText)
    let message = text
    try { message = JSON.parse(text).message ?? text } catch { /* plain text */ }
    throw new Error(message || `Import failed: ${response.statusText}`)
  }
  return response.json() as Promise<ImportSummary>
}

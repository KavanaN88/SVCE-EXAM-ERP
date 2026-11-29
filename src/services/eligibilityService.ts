/**
 * eligibilityService.ts
 *
 * [DRAFT — pending backend review]
 */
import { USE_MOCKS, apiFetch } from './api'
import type { Student } from '../modules/eligibility/types'

export type EligibilitySummary = {
  eligible:      number
  medicalReview: number
  notEligible:   number
  total:         number
}

export type EligibilityFilters = {
  department?: string
  semester?:   number
  subject?:    string
  status?:     string
  search?:     string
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
 * GET /eligibility/summary?department=&semester=
 */
export async function getEligibilitySummary(
  department: string,
  semester: number,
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
    params: { department, semester },
  })
}

/**
 * POST /eligibility/import
 * Accepts multipart/form-data with an Excel or CSV file.
 */
export async function importEligibilityData(file: File): Promise<Student[]> {
  if (USE_MOCKS) {
    // Parsing is handled client-side in EligibilityView; this endpoint is for backend upload
    return []
  }
  const form = new FormData()
  form.append('file', file)
  const response = await fetch(`${(await import('./api')).API_BASE}/eligibility/import`, {
    method: 'POST',
    body: form,
  })
  if (!response.ok) throw new Error(`Import failed: ${response.statusText}`)
  return response.json()
}

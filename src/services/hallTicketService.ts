/**
 * hallTicketService.ts
 *
 * [DRAFT — pending backend review]
 */
import { USE_MOCKS, apiFetch } from './api'
import type { Filters, Student } from '../modules/hallticket/types'

export type HallTicketStats = {
  total:               number
  eligible:            number
  pendingVerification: number
  generated:           number
}

/* ── Service functions ───────────────────────────────────────────────────── */

/**
 * GET /hallticket/students?year=&semester=&department=&programme=
 */
export async function getHallTicketStudents(filters: Filters): Promise<Student[]> {
  if (USE_MOCKS) {
    const { makeStudents } = await import('../modules/hallticket/mockData')
    return makeStudents(filters)
  }
  return apiFetch<Student[]>('/hallticket/students', { params: filters as Record<string, string> })
}

/**
 * POST /hallticket/generate
 * Body: { studentIds: string[] }
 * Response: { generated: number, skipped: number }
 */
export async function generateHallTickets(
  studentIds: string[],
): Promise<{ generated: number; skipped: number }> {
  if (USE_MOCKS) return { generated: studentIds.length, skipped: 0 }
  return apiFetch<{ generated: number; skipped: number }>('/hallticket/generate', {
    method: 'POST',
    body: { studentIds },
  })
}

/**
 * GET /hallticket/stats?year=&semester=&department=&programme=
 */
export async function getHallTicketStats(filters: Filters): Promise<HallTicketStats> {
  if (USE_MOCKS) {
    const { makeStudents } = await import('../modules/hallticket/mockData')
    const students = makeStudents(filters)
    return {
      total:               1600,
      eligible:            students.length,
      pendingVerification: students.filter(s => s.status === 'Pending Verification').length,
      generated:           students.filter(s => s.status === 'Generated').length,
    }
  }
  return apiFetch<HallTicketStats>('/hallticket/stats', { params: filters as Record<string, string> })
}

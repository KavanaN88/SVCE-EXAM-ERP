/**
 * feesService.ts
 *
 * [DRAFT — pending backend review]
 * Wraps the existing fees mock data (records.json) behind a service interface.
 * When USE_MOCKS is false, calls real backend endpoints.
 */
import { USE_MOCKS, apiFetch } from './api'
import type { Student, Filters } from '../modules/fees/model'

export type { Student as FeeRecord }

export type FeeSummary = {
  paidCount:    number
  paidAmount:   number   // in rupees
  pendingCount: number
  pendingBalance: number
  overdueCount: number
  overdueBalance: number
  totalCount:   number
  totalFees:    number
}

/* ── Service functions ───────────────────────────────────────────────────── */

/**
 * GET /fees/records?sem=&sec=&status=&search=
 * Returns student fee records, optionally filtered.
 */
export async function getFeeRecords(
  query: string,
  filters: Filters,
  sort: Filters,
): Promise<Student[]> {
  if (USE_MOCKS) {
    // Delegate to the existing in-module function so we don't duplicate logic
    const { selectRecords } = await import('../modules/fees/model')
    return selectRecords(query, filters, sort)
  }
  return apiFetch<Student[]>('/fees/records', {
    params: { search: query, ...filters },
  })
}

/**
 * GET /fees/summary
 * Returns aggregated fee statistics.
 */
export async function getFeeSummary(): Promise<FeeSummary> {
  if (USE_MOCKS) {
    // Derive from mock data
    const { records } = await import('../modules/fees/model')
    const amount = (v: string) => Number(v.replace(/[^\d]/g, ''))
    return {
      paidCount:      records.filter(r => r.status === 'Paid').length,
      paidAmount:     records.reduce((s, r) => s + amount(r.paid), 0),
      pendingCount:   records.filter(r => r.status === 'Pending').length,
      pendingBalance: records.filter(r => r.status === 'Pending').reduce((s, r) => s + amount(r.balance), 0),
      overdueCount:   records.filter(r => r.status === 'Overdue').length,
      overdueBalance: records.filter(r => r.status === 'Overdue').reduce((s, r) => s + amount(r.balance), 0),
      totalCount:     records.length,
      totalFees:      records.reduce((s, r) => s + amount(r.fee), 0),
    }
  }
  return apiFetch<FeeSummary>('/fees/summary')
}

/**
 * POST /fees/notify
 * Sends fee payment reminders.
 * Body: { usns: string[], type: 'student' | 'classteacher' | 'all' }
 */
export async function sendFeeNotification(
  usns: string[],
  type: 'student' | 'classteacher' | 'all',
): Promise<void> {
  if (USE_MOCKS) {
    // No-op in mock mode — UI shows confirmation toast
    return
  }
  return apiFetch<void>('/fees/notify', { method: 'POST', body: { usns, type } })
}

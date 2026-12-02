import { apiFetch } from './api'
import type { Student, Filters } from '../modules/fees/model'

export type FeeRecord = Student

export type FeeSummary = {
  paidCount: number
  paidAmount: number
  pendingCount: number
  pendingBalance: number
  overdueCount: number
  overdueBalance: number
  totalCount: number
  totalFees: number
}

export type FeeSort = {
  sortBy: string
  sortOrder: 'asc' | 'desc'
}

export async function getFeeRecords(
  search: string,
  filters: Filters,
  sort: Filters,
  academicYear: string,
): Promise<Student[]> {
  const sortEntry = Object.entries(sort).find(
    ([, direction]) => direction === 'asc' || direction === 'desc',
  )

  const sortBy = sortEntry?.[0] || 'usn'
  const sortOrder = sortEntry?.[1] || 'asc'

  return apiFetch<Student[]>('/fees/records', {
    params: {
      search,
      sem: filters.sem,
      sec: filters.sec,
      status: filters.status,
      academicYear: academicYear.replace('–', '-'),
      sortBy,
      sortOrder,
    },
  })
}

// export async function getFeeRecords(
//   search: string,
//   filters: Filters,
//   sort: FeeSort,
//   academicYear: string,
// ): Promise<Student[]> {
//   return apiFetch<Student[]>('/fees/records', {
//     params: {
//       search,
//       sem: filters.sem,
//       sec: filters.sec,
//       status: filters.status,
//       academicYear: academicYear.replace('–', '-'),
//       sortBy: sort.sortBy,
//       sortOrder: sort.sortOrder,
//     },
//   })
// }



export async function getFeeSummary(): Promise<FeeSummary> {
  return apiFetch<FeeSummary>('/fees/summary')
}

export async function sendFeeNotification(
  usns: string[],
  type: 'student' | 'classteacher' | 'all',
): Promise<void> {
  return apiFetch<void>('/fees/notify', {
    method: 'POST',
    body: { usns, type },
  })
}
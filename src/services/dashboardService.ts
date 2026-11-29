/**
 * dashboardService.ts
 *
 * [DRAFT — pending backend review]
 * All functions return mock data while USE_MOCKS is true.
 */
import { USE_MOCKS, apiFetch } from './api'

export type TimelineEvent = {
  date: string        // ISO date string e.g. "2026-11-25"
  day: string         // "25"
  month: string       // "Nov"
  weekday: string     // "Tue"
  title: string
  description: string
}

export type Announcement = {
  id: number
  title: string
  body: string
  deadline?: string
}

export type AnalyticsSummary = {
  eligible: number           // percentage
  medicalPending: number
  notEligible: number
  totalStudents: number
}

/* ── Mock data ───────────────────────────────────────────────────────────── */
const MOCK_TIMELINE: TimelineEvent[] = [
  { date: '2026-11-25', day: '25', month: 'Nov', weekday: 'Tue', title: 'Semester End Examination',              description: 'Semester-end examinations for scheduled courses.' },
  { date: '2026-11-27', day: '27', month: 'Nov', weekday: 'Thu', title: 'Makeup Examination',                    description: 'Makeup examinations for applicable courses.' },
  { date: '2026-11-29', day: '29', month: 'Nov', weekday: 'Sat', title: 'Internal Assessment',                   description: 'Internal assessment for scheduled courses.' },
  { date: '2026-12-02', day: '2',  month: 'Dec', weekday: 'Tue', title: 'Hall Ticket Generation',                description: 'Generate hall tickets for the upcoming examinations.' },
  { date: '2026-12-05', day: '5',  month: 'Dec', weekday: 'Fri', title: 'Final Date to Distribute Hall Tickets', description: 'Complete hall ticket distribution by this date.' },
]

const MOCK_ANNOUNCEMENTS: Announcement[] = [
  { id: 1, title: 'Event: Annual Technical Symposium',          body: 'Registrations are open for the Annual Technical Symposium 2026. Last date: 30 Nov 2026.',                 deadline: '2026-11-30' },
  { id: 2, title: 'Notice: Semester End Examination Schedule',  body: 'The semester-end examination timetable has been published. Please check the notice board.',               deadline: '2026-11-25' },
  { id: 3, title: 'Reminder: Hall Ticket Distribution',         body: 'Hall tickets will be distributed from Dec 2. Students must collect by Dec 5.',                           deadline: '2026-12-05' },
]

const MOCK_ANALYTICS: AnalyticsSummary = {
  eligible: 86.4,
  medicalPending: 9.2,
  notEligible: 4.4,
  totalStudents: 1600,
}

/* ── Service functions ───────────────────────────────────────────────────── */

/**
 * GET /dashboard/timeline
 * Returns upcoming examination timeline events.
 */
export async function getTimeline(): Promise<TimelineEvent[]> {
  if (USE_MOCKS) return MOCK_TIMELINE
  return apiFetch<TimelineEvent[]>('/dashboard/timeline')
}

/**
 * GET /dashboard/announcements
 * Returns active announcements/notices.
 */
export async function getAnnouncements(): Promise<Announcement[]> {
  if (USE_MOCKS) return MOCK_ANNOUNCEMENTS
  return apiFetch<Announcement[]>('/dashboard/announcements')
}

/**
 * GET /dashboard/analytics
 * Returns aggregated eligibility percentages for the analytics chart.
 */
export async function getAnalytics(): Promise<AnalyticsSummary> {
  if (USE_MOCKS) return MOCK_ANALYTICS
  return apiFetch<AnalyticsSummary>('/dashboard/analytics')
}

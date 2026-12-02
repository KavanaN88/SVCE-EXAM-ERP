/**
 * dashboardService.ts
 *
 * All functions return mock data while USE_MOCKS is true.
 */
import { USE_MOCKS, apiFetch } from './api'

export type TimelineEvent = {
  event_id?: number   // present in real API responses; used for PATCH
  date: string        // ISO date string e.g. "2026-11-25"
  day: string         // "25"
  month: string       // "Nov"
  weekday: string     // "Tue"
  title: string
  description: string
}

export type Notification = {
  id: number
  title: string
  body: string
  link_type: string | null
  link_id: number | null
  is_read: boolean
  created_at: string
}

export type Announcement = {
  id: number
  title: string
  body: string
  deadline?: string
}

export type AnalyticsSummary = {
  eligible: number           // percentage
  yearBack: number
  notEligible: number
  totalStudents: number
  eligiblePct: number
  notEligiblePct: number
  yearBackPct: number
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
  yearBack: 9.2,
  notEligible: 4.4,
  totalStudents: 1600,
  eligiblePct: 86.4,
  notEligiblePct: 4.4,
  yearBackPct: 9.2,
}

/* ── Service functions ───────────────────────────────────────────────────── */

/**
 * GET /dashboard/timeline
 * Returns upcoming examination timeline events (includes event_id from real API).
 */
export async function getTimeline(): Promise<TimelineEvent[]> {
  if (USE_MOCKS) return MOCK_TIMELINE
  return apiFetch<TimelineEvent[]>('/dashboard/timeline')
}

/**
 * PATCH /dashboard/timeline/:id
 * Updates a timeline event title, description, and date.
 */
export async function updateTimeline(
  id: number,
  data: { title: string; description: string; event_date: string },
): Promise<TimelineEvent> {
  if (USE_MOCKS) {
    // Return a mock updated event so callers can refresh
    return { event_id: id, date: data.event_date, day: '', month: '', weekday: '', title: data.title, description: data.description }
  }
  return apiFetch<TimelineEvent>('/dashboard/timeline/' + id, { method: 'PATCH', body: data })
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

/**
 * GET /dashboard/notifications
 * Returns unread notifications.
 */
export async function getNotifications(): Promise<Notification[]> {
  if (USE_MOCKS) return []
  return apiFetch<Notification[]>('/dashboard/notifications')
}

/**
 * PATCH /dashboard/notifications/:id/read
 * Marks a notification as read.
 */
export async function markNotificationRead(id: number): Promise<void> {
  if (USE_MOCKS) return
  await apiFetch<void>('/dashboard/notifications/' + id + '/read', { method: 'PATCH' })
}


// GET all active events
export async function getAllAnnouncements(): Promise<Announcement[]> {
  if (USE_MOCKS) return MOCK_ANNOUNCEMENTS

  return apiFetch<Announcement[]>('/dashboard/announcements/all')
}

// UPDATE an event in PostgreSQL
export async function updateAnnouncement(
  id: number,
  data: { title: string; body: string; deadline: string },
): Promise<Announcement> {
  if (USE_MOCKS) {
    throw new Error('Connect the backend to edit events.')
  }

  return apiFetch<Announcement>(`/dashboard/announcements/${id}`, {
    method: 'PATCH',
    body: data,
  })
}

/* ── Analytics student details ───────────────────────────── */

export type AnalyticsStudent = {
  usn: string
  name: string
  subjectCode: string
  attendance: number
  marks: number
}

export type AnalyticsDetailsResponse = {
  records: AnalyticsStudent[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export async function getAnalyticsDetails(
  type: string,
  page: number,
): Promise<AnalyticsDetailsResponse> {
  if (USE_MOCKS) {
    return {
      records: [],
      pagination: {
        page,
        limit: 10,
        total: 0,
        totalPages: 0,
      },
    }
  }

  return apiFetch<AnalyticsDetailsResponse>(
    '/dashboard/analytics/details',
    {
      params: { type, page },
    }
  )
}
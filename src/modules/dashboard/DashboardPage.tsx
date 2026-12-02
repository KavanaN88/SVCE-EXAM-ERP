import { useEffect, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  AcademicYearSelect,
  Button,
  PageHeader,
  StatCard,
  Toast,
  useToast,
} from '../../components/ui'
import {
  getAnnouncements,
  getTimeline,
  getAnalytics,
  getAllAnnouncements,
  updateAnnouncement,
  getAnalyticsDetails,
  updateTimeline,
  type AnalyticsStudent,
  type AnalyticsDetailsResponse,
  type Announcement,
  type TimelineEvent,
  type AnalyticsSummary,
} from '../../services/dashboardService'
import { getSession } from '../../services/auth'
import './dashboard.css'



export function DashboardPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [timelineFull, setTimelineFull] = useState<TimelineEvent[]>([])
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null)
  /* Analytics student details */
  const [selectedAnalytics, setSelectedAnalytics] =
    useState<string | null>(null)

  const [analyticsStudents, setAnalyticsStudents] =
    useState<AnalyticsStudent[]>([])

  const [analyticsPage, setAnalyticsPage] = useState(1)

  const [analyticsPagination, setAnalyticsPagination] =
    useState<AnalyticsDetailsResponse['pagination']>({
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
    })

  const [analyticsLoading, setAnalyticsLoading] = useState(false)

  const [analyticsError, setAnalyticsError] = useState('')

  const [academicYear, setAcademicYear] = useState('2025–26')
  const [slide, setSlide] = useState(0)
  const [timelineOpen, setTimeline] = useState(false)
  const { message: toast, show: showToast } = useToast(2800)

  // for showing all the announcement
  const [showAllEvents, setShowAllEvents] = useState(false)
  const [allEvents, setAllEvents] = useState<Announcement[]>([])
  const [eventEditingId, setEventEditingId] = useState<number | null>(null)
  const [eventTitle, setEventTitle] = useState('')
  const [eventBody, setEventBody] = useState('')
  const [eventDeadline, setEventDeadline] = useState('')
  const [eventSaving, setEventSaving] = useState(false)
  const [eventError, setEventError] = useState('')


  /* Timeline edit state */
  const [editingId, setEditingId] = useState<number | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState('')

  useEffect(() => {
    getAnnouncements().then(setAnnouncements).catch(() => { })
    getTimeline().then(setTimelineFull).catch(() => { })
    getAnalytics().then(setAnalytics).catch(() => { })
  }, [])

  useEffect(() => { setSlide(0) }, [announcements])

  /* Auto-advance carousel */
  useEffect(() => {
    if (!announcements.length) return
    const id = window.setInterval(() => setSlide(s => (s + 1) % announcements.length), 5000)
    return () => window.clearInterval(id)
  }, [announcements])

  const prevSlide = () => setSlide(s => (s - 1 + Math.max(announcements.length, 1)) % Math.max(announcements.length, 1))
  const nextSlide = () => setSlide(s => (s + 1) % Math.max(announcements.length, 1))

  const timelineShort = timelineFull.slice(0, 3)
  /* ── Analytics click and pagination handlers ── */

  const openAnalyticsDetails = async (
    type: string,
    page = 1
  ) => {
    setSelectedAnalytics(type)
    setAnalyticsPage(page)
    setAnalyticsLoading(true)
    setAnalyticsError('')
    setAnalyticsStudents([])

    try {
      const result = await getAnalyticsDetails(type, page)

      setAnalyticsStudents(result.records)
      setAnalyticsPagination(result.pagination)
    } catch (error) {
      console.error('Analytics details error:', error)
      setAnalyticsError('Unable to load student records.')
    } finally {
      setAnalyticsLoading(false)
    }
  }

  const closeAnalyticsDetails = () => {
    setSelectedAnalytics(null)
    setAnalyticsStudents([])
    setAnalyticsPage(1)
    setAnalyticsError('')
  }

  const changeAnalyticsPage = (page: number) => {
    if (
      page < 1 ||
      page > analyticsPagination.totalPages ||
      analyticsLoading
    ) return

    if (selectedAnalytics) {
      openAnalyticsDetails(selectedAnalytics, page)
    }
  }

  const ann = announcements[slide]

  /* ── Timeline edit handlers ──────────────────────────────────────────── */
  const startEdit = (item: TimelineEvent) => {
    if (item.event_id === undefined) {
      showToast('This timeline event cannot be edited (missing event_id)')
      return
    }
    setEditingId(item.event_id)
    setEditTitle(item.title)
    setEditDescription(item.description || '')
    setEditDate(item.date)
    setEditError('')
  }

  const handleTimelineSave = async () => {
    if (editingId === null) return

    if (!editTitle.trim()) {
      setEditError('Title is required.')
      return
    }

    if (!editDate || !/^\d{4}-\d{2}-\d{2}$/.test(editDate)) {
      setEditError('Please select a valid date.')
      return
    }

    setEditSaving(true)
    setEditError('')

    try {
      // Save changes to PostgreSQL through backend API
      await updateTimeline(editingId, {
        title: editTitle.trim(),
        description: editDescription.trim(),
        event_date: editDate,
      })

      // Fetch latest data from database
      const updatedTimeline = await getTimeline()

      setTimelineFull(updatedTimeline)
      setEditingId(null)

      showToast('Timeline updated successfully!')
    } catch (error) {
      console.error('Timeline update failed:', error)
      setEditError('Unable to save changes. Please try again.')
    } finally {
      setEditSaving(false)
    }
  }

  const openAllEvents = async () => {
    setShowAllEvents(true)
    setEventError('')

    try {
      const data = await getAllAnnouncements()
      setAllEvents(data)
    } catch {
      setEventError('Unable to load events. Please try again.')
    }
  }

  const startEventEdit = (event: Announcement) => {
    setEventEditingId(event.id)
    setEventTitle(event.title)
    setEventBody(event.body)
    setEventDeadline(event.deadline || '')
    setEventError('')
  }

  const saveEvent = async () => {
    if (eventEditingId === null) return

    if (!eventTitle.trim()) {
      setEventError('Event title is required.')
      return
    }

    setEventSaving(true)
    setEventError('')

    try {
      const updated = await updateAnnouncement(eventEditingId, {
        title: eventTitle.trim(),
        body: eventBody,
        deadline: eventDeadline,
      })

      setAllEvents(prev =>
        prev.map(event => event.id === updated.id ? updated : event)
      )

      setAnnouncements(prev =>
        prev.map(event => event.id === updated.id ? updated : event)
      )

      setEventEditingId(null)
      showToast('Event updated successfully')
    } catch {
      setEventError('Unable to save event. Please try again.')
    } finally {
      setEventSaving(false)
    }
  }


  return (
    <div className="page-wrapper">

      <PageHeader
        title={`Welcome back, ${getSession()?.user?.name?.split(' ')[0] ?? 'User'}`}
        subtitle="Your dashboard at a glance. Stay updated with important events and announcements."
        right={<AcademicYearSelect value={academicYear} onChange={setAcademicYear} />}
      />

      {/* Stat cards — eligibility snapshot */}
      {analytics && (
        <div className="stats-row" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
          <StatCard label="Total Students" value={analytics.totalStudents} />
          <StatCard label="Eligible" value={analytics.eligible} sub={analytics.eligiblePct + '%'} />
          <StatCard label="Year-Back" value={analytics.yearBack} sub={analytics.yearBackPct + '%'} />
          <StatCard label="Not Eligible" value={analytics.notEligible} sub={analytics.notEligiblePct + '%'} />
        </div>
      )}

      {/* Announcement carousel */}
      {ann && (
        <div className="dash-carousel">
          <button className="dash-carousel-arrow" aria-label="Previous" onClick={prevSlide}>
            <ChevronLeft size={16} />
          </button>
          <span className="dash-carousel-counter" aria-hidden="true">{slide + 1}/{announcements.length}</span>
          <div className="dash-carousel-content">
            <strong>{ann.title}</strong>
            <p>{ann.body}</p>
          </div>
          <button className="dash-carousel-view" onClick={openAllEvents}>View All</button>
          <button className="dash-carousel-arrow" aria-label="Next" onClick={nextSlide}>
            <ChevronRight size={16} />
          </button>
          <div className="dash-carousel-dots" aria-label="Slides">
            {announcements.map((_, i) => (
              <button
                key={i}
                className={`dash-dot${i === slide ? ' active' : ''}`}
                aria-label={`Slide ${i + 1}`}
                onClick={() => setSlide(i)}
              />
            ))}
          </div>
        </div>
      )}


      {/* Two-panel row */}
      <div className="dash-grid">

        {/* Timeline */}
        <section className="content-panel">
          <div className="panel-header">
            <span className="panel-title"><CalendarDays size={16} /> Timeline</span>
            {timelineFull.length > 3 && (
              <button className="btn btn-ghost btn-sm" onClick={() => setTimeline(true)}>
                View All →
              </button>
            )}
          </div>
          <div className="dash-timeline-list">
            {timelineShort.map((item, i) => (
              <div className="dash-timeline-item" key={i}>
                <div className="dash-timeline-date">
                  <span className="dash-tl-month">{item.month}</span>
                  <span className="dash-tl-day">{item.day}</span>
                  <span className="dash-tl-dow">{item.weekday}</span>
                </div>
                <span className="dash-tl-label">{item.title}</span>
                <button
                  className="btn btn-ghost btn-sm"
                  style={{ marginLeft: 'auto', fontSize: 11 }}
                  onClick={() => {
                    setTimeline(true)
                    startEdit(item)
                  }}
                  title="Edit this event"
                >
                  Edit
                </button>
              </div>
            ))}
            {!timelineShort.length && (
              <p className="dash-empty">No upcoming events.</p>
            )}
          </div>
        </section>

        {/* Analytics */}
        <section className="content-panel">
          <div className="panel-header">
            <span className="panel-title">Eligibility Analytics</span>
            {analytics && (
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                {analytics.totalStudents.toLocaleString()} students
              </span>
            )}
          </div>
          <div className="dash-donut-wrap">
            {analytics === null && (
              <p className="dash-empty">Loading...</p>
            )}
            {analytics !== null && analytics.totalStudents === 0 && (
              <svg viewBox="0 0 200 200" style={{ width: '100%', maxWidth: 200 }}>
                <circle cx="100" cy="100" r="70" fill="none" stroke="#e5e7eb" strokeWidth="30" />
                <text x="100" y="100" textAnchor="middle" dominantBaseline="middle" fontSize="13" fill="#9ca3af">No approved records yet</text>
              </svg>
            )}
            {analytics !== null && analytics.totalStudents > 0 && (() => {
              const CIRCUMFERENCE = 2 * Math.PI * 70
              const segments = [
                { label: 'Eligible',     color: '#269C70', pct: analytics.eligiblePct,    count: analytics.eligible },
                { label: 'Year-Back',    color: '#E7A23C', pct: analytics.yearBackPct,    count: analytics.yearBack },
                { label: 'Not Eligible', color: '#E47F6A', pct: analytics.notEligiblePct, count: analytics.notEligible },
              ]
              let cumulativeDash = 0
              return (
                <>
                  <svg viewBox="0 0 200 200" style={{ width: '100%', maxWidth: 200 }}>
                    <circle cx="100" cy="100" r="70" fill="none" stroke="#f3f4f6" strokeWidth="30" />
                    {segments.map(({ label, color, pct }) => {
                      const dashLen = (pct / 100) * CIRCUMFERENCE
                      const offset = -cumulativeDash
                      cumulativeDash += dashLen
                      return (
                        <circle
                          key={label}
                          cx="100"
                          cy="100"
                          r="70"
                          fill="none"
                          stroke={color}
                          strokeWidth="30"
                          strokeDasharray={`${dashLen} ${CIRCUMFERENCE}`}
                          strokeDashoffset={offset}
                          strokeLinecap="butt"
                          style={{ transformOrigin: '100px 100px', transform: 'rotate(-90deg)', cursor: 'pointer' }}
                          onClick={() => openAnalyticsDetails(label, 1)}
                        />
                      )
                    })}
                    <text x="100" y="95" textAnchor="middle" dominantBaseline="middle" fontSize="22" fontWeight="700" fill="var(--text)">{analytics.totalStudents.toLocaleString()}</text>
                    <text x="100" y="114" textAnchor="middle" dominantBaseline="middle" fontSize="11" fill="var(--muted)">Students</text>
                  </svg>
                  <div className="dash-donut-legend">
                    {segments.map(({ label, color, pct, count }) => (
                      <div
                        key={label}
                        className="dash-donut-legend-row"
                        onClick={() => openAnalyticsDetails(label, 1)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') openAnalyticsDetails(label, 1) }}
                        aria-label={`View ${label} student records`}
                      >
                        <span className="dash-donut-dot" style={{ background: color }} />
                        <span className="dash-donut-label">{label}</span>
                        <span className="dash-donut-count">{count}</span>
                        <span className="dash-donut-pct">{pct}%</span>
                      </div>
                    ))}
                  </div>
                </>
              )
            })()}
          </div>
        </section>
      </div>

      {/* All Events Modal */}
      {showAllEvents && (
        <div
          className="ds-modal-backdrop"
          onMouseDown={() => {
            setShowAllEvents(false)
            setEventEditingId(null)
          }}
          role="presentation"
        >
          <div
            className="ds-modal"
            style={{ width: 'min(650px, 94vw)' }}
            onMouseDown={e => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="ds-modal-header">
              <span className="ds-modal-title">All Events & Announcements</span>
              <button
                className="ds-modal-close"
                onClick={() => {
                  setShowAllEvents(false)
                  setEventEditingId(null)
                }}
              >
                ×
              </button>
            </div>

            <div className="ds-modal-body" style={{ padding: 20 }}>
              {eventError && (
                <p style={{ color: 'var(--danger)' }}>{eventError}</p>
              )}

              {!allEvents.length && !eventError && (
                <p className="dash-empty">No events available.</p>
              )}

              {allEvents.map(event => (
                <div
                  key={event.id}
                  style={{
                    padding: 14,
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}>
                    <div>
                      <strong>{event.title}</strong>
                      <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                        {event.body}
                      </p>
                      <small style={{ color: 'var(--muted)' }}>
                        Deadline: {event.deadline || 'Not specified'}
                      </small>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => startEventEdit(event)}
                    >
                      Edit
                    </Button>
                  </div>

                  {eventEditingId === event.id && (
                    <div style={{
                      display: 'grid',
                      gap: 10,
                      marginTop: 14,
                    }}>
                      <input
                        className="ds-select sm"
                        value={eventTitle}
                        onChange={e => setEventTitle(e.target.value)}
                        placeholder="Event title"
                      />

                      <textarea
                        className="ds-select sm"
                        value={eventBody}
                        onChange={e => setEventBody(e.target.value)}
                        placeholder="Event description"
                        rows={3}
                      />

                      <input
                        className="ds-select sm"
                        type="date"
                        value={eventDeadline}
                        onChange={e => setEventDeadline(e.target.value)}
                      />

                      {eventError && (
                        <p style={{ color: 'var(--danger)', fontSize: 12 }}>
                          {eventError}
                        </p>
                      )}

                      <div style={{ display: 'flex', gap: 8 }}>
                        <Button
                          variant="primary"
                          size="sm"
                          disabled={eventSaving}
                          onClick={saveEvent}
                        >
                          {eventSaving ? 'Saving...' : 'Save Changes'}
                        </Button>

                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setEventEditingId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Analytics Student Details Panel */}
      {selectedAnalytics && (
        <div
          className="analytics-modal-overlay"
          onClick={closeAnalyticsDetails}
        >
          <section
            className="content-panel analytics-details-panel"
            onClick={e => e.stopPropagation()}
          >
            <div className="panel-header analytics-details-header">

              <div>
                <span className="panel-title">
                  {selectedAnalytics} Students
                </span>

                <p className="analytics-details-subtitle">
                  Student-wise subject eligibility details
                </p>
              </div>

              <button
                className="btn btn-ghost btn-sm"
                onClick={closeAnalyticsDetails}
              >
                ✕ Close
              </button>

            </div>

            <div className="analytics-details-content">

              {analyticsLoading && (
                <p className="dash-empty">
                  Loading student records...
                </p>
              )}

              {analyticsError && (
                <p className="analytics-error">
                  {analyticsError}
                </p>
              )}

              {!analyticsLoading &&
                !analyticsError &&
                analyticsStudents.length === 0 && (
                  <p className="dash-empty">
                    No students found for this category.
                  </p>
                )}

              {!analyticsLoading &&
                !analyticsError &&
                analyticsStudents.length > 0 && (

                  <div className="analytics-table-wrapper">

                    <table className="analytics-student-table">

                      <thead>
                        <tr>
                          <th>Sl. No.</th>
                          <th>USN</th>
                          <th>Student Name</th>
                          <th>Subject Code</th>
                          <th>Attendance</th>
                          <th>Marks</th>
                        </tr>
                      </thead>

                      <tbody>
                        {analyticsStudents.map((student, index) => (
                          <tr key={`${student.usn}-${student.subjectCode}`}>
                            <td>
                              {(analyticsPage - 1) * 10 + index + 1}
                            </td>

                            <td>{student.usn}</td>

                            <td>{student.name}</td>

                            <td>{student.subjectCode}</td>

                            <td>
                              {student.attendance.toFixed(1)}%
                            </td>

                            <td>
                              {student.marks.toFixed(1)}
                            </td>
                          </tr>
                        ))}
                      </tbody>

                    </table>

                  </div>
                )}

              {/* Pagination */}
              {!analyticsLoading &&
                analyticsPagination.totalPages > 0 && (

                  <div className="analytics-pagination">

                    <span className="analytics-page-info">
                      Showing {
                        (analyticsPage - 1) * 10 + 1
                      }–{
                        Math.min(
                          analyticsPage * 10,
                          analyticsPagination.total
                        )
                      } of {analyticsPagination.total} records
                    </span>

                    <div className="analytics-page-controls">

                      <button
                        className="analytics-page-btn"
                        disabled={analyticsPage <= 1 || analyticsLoading}
                        onClick={() => changeAnalyticsPage(analyticsPage - 1)}
                      >
                        Previous
                      </button>

                      <span className="analytics-page-number">
                        {analyticsPage} / {analyticsPagination.totalPages}
                      </span>

                      <button
                        className="analytics-page-btn"
                        disabled={
                          analyticsPage >= analyticsPagination.totalPages ||
                          analyticsLoading
                        }
                        onClick={() => changeAnalyticsPage(analyticsPage + 1)}
                      >
                        Next
                      </button>

                    </div>

                  </div>
                )}

            </div>
          </section>
          </div>
      )}


          {/* Timeline modal */}
          {timelineOpen && (
            <div
              className="ds-modal-backdrop"
              onMouseDown={() => { setTimeline(false); setEditingId(null) }}
              role="presentation"
            >
              <div
                className="ds-modal"
                style={{ width: 'min(480px, 94vw)' }}
                onMouseDown={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="tl-modal-title"
              >
                <div className="ds-modal-header">
                  <span className="ds-modal-title" id="tl-modal-title">
                    <CalendarDays size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                    Timeline
                  </span>
                  <button className="ds-modal-close" onClick={() => { setTimeline(false); setEditingId(null) }} aria-label="Close">×</button>
                </div>
                <div className="ds-modal-body" style={{ padding: '8px 24px 20px' }}>
                  {timelineFull.map((item, i) => (
                    <div key={item.event_id ?? i}>
                      <div className="dash-modal-item">
                        <div className="dash-modal-date">
                          <span className="dash-tl-month">{item.month}</span>
                          <span className="dash-tl-day">{item.day}</span>
                          <span className="dash-tl-dow">{item.weekday}</span>
                        </div>
                        <span className="dash-modal-dot" aria-hidden="true" />
                        <div style={{ flex: 1 }}>
                          <strong style={{ fontSize: 14, display: 'block', marginBottom: 2 }}>{item.title}</strong>
                          <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.4 }}>{item.description}</p>
                        </div>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => startEdit(item)}
                          title="Edit this event"
                        >
                          Edit
                        </button>
                      </div>
                      {editingId !== null && editingId === item.event_id && (
                        <div style={{ padding: '10px 0 10px 14px', borderBottom: '1px dashed var(--border)', display: 'grid', gap: 8, marginBottom: 6 }}>
                          <label style={{ fontSize: 12, color: 'var(--muted)', display: 'grid', gap: 4 }}>
                            Title *
                            <input className="ds-select sm" value={editTitle} onChange={e => setEditTitle(e.target.value)} />
                          </label>
                          <label style={{ fontSize: 12, color: 'var(--muted)', display: 'grid', gap: 4 }}>
                            Date *
                            <input className="ds-select sm" type="date" value={editDate} onChange={e => setEditDate(e.target.value)} />
                          </label>
                          <label style={{ fontSize: 12, color: 'var(--muted)', display: 'grid', gap: 4 }}>
                            Description
                            <textarea
                              className="ds-select sm"
                              value={editDescription}
                              onChange={e => setEditDescription(e.target.value)}
                              placeholder="Enter event description"
                              rows={4}
                              style={{ resize: 'vertical', minHeight: 85 }}
                            />
                          </label>
                          {editError && <span style={{ fontSize: 12, color: 'var(--danger, #c0392b)' }}>{editError}</span>}
                          <div style={{ display: 'flex', gap: 8 }}>
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={editSaving}
                              onClick={handleTimelineSave}
                            >
                              {editSaving ? 'Saving...' : 'Save Changes'}
                            </Button>
                            <Button variant="secondary" size="sm" onClick={() => setEditingId(null)}>
                              Cancel
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <Toast message={toast} />
        </div>
      )
      }

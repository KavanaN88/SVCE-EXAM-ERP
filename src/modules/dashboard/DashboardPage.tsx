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
  updateTimeline,
  type Announcement,
  type TimelineEvent,
  type AnalyticsSummary,
} from '../../services/dashboardService'
import './dashboard.css'

export function DashboardPage() {
  const [announcements, setAnnouncements] = useState<Announcement[]>([])
  const [timelineFull, setTimelineFull]   = useState<TimelineEvent[]>([])
  const [analytics, setAnalytics]         = useState<AnalyticsSummary | null>(null)
  const [academicYear, setAcademicYear]   = useState('2025–26')
  const [slide, setSlide]                 = useState(0)
  const [timelineOpen, setTimeline]       = useState(false)
  const { message: toast, show: showToast } = useToast(2800)

  /* Timeline edit state */
  const [editingId, setEditingId]       = useState<number | null>(null)
  const [editTitle, setEditTitle]       = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editDate, setEditDate]         = useState('')
  const [editSaving, setEditSaving]     = useState(false)
  const [editError, setEditError]       = useState('')

  useEffect(() => {
    getAnnouncements().then(setAnnouncements).catch(() => {})
    getTimeline().then(setTimelineFull).catch(() => {})
    getAnalytics().then(setAnalytics).catch(() => {})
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

  const analyticsRows = analytics
    ? [
        { label: 'Eligible',              pct: analytics.eligible,       barPct: 100 },
        { label: 'Medical Review',         pct: analytics.medicalPending, barPct: (analytics.medicalPending / analytics.eligible) * 100 },
        { label: 'Not Eligible',           pct: analytics.notEligible,    barPct: (analytics.notEligible / analytics.eligible) * 100 },
      ]
    : []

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
    setEditError('')
    if (!editTitle.trim()) {
      setEditError('Title is required.')
      return
    }
    if (!editDate || isNaN(Date.parse(editDate))) {
      setEditError('A valid date is required.')
      return
    }
    setEditSaving(true)
    try {
      await updateTimeline(editingId, {
        title: editTitle.trim(),
        description: editDescription,
        event_date: editDate,
      })
      await getTimeline().then(setTimelineFull)
      setEditingId(null)
      showToast('Timeline updated')
    } catch {
      setEditError('Update failed. Please try again.')
    } finally {
      setEditSaving(false)
    }
  }

  return (
    <div className="page-wrapper">

      <PageHeader
        title="Welcome back, Sunil"
        subtitle="Your dashboard at a glance. Stay updated with important events and announcements."
        right={<AcademicYearSelect value={academicYear} onChange={setAcademicYear} />}
      />

      {/* Stat cards — eligibility snapshot */}
      {analytics && (
        <div className="stats-row" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr))' }}>
          <StatCard label="Total Students" value={analytics.totalStudents} />
          <StatCard label="Eligible" value={`${analytics.eligible}%`} sub="of enrolled students" />
          <StatCard label="Medical Review" value={`${analytics.medicalPending}%`} sub="pending clearance" />
          <StatCard label="Not Eligible" value={`${analytics.notEligible}%`} sub="attendance / internal" />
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
          <button className="dash-carousel-view" onClick={() => showToast(ann.title)}>View</button>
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
                  onClick={() => { setTimeline(true); setTimeout(() => startEdit(item), 50) }}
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
          <div className="dash-analytics">
            {analyticsRows.map(({ label, pct, barPct }) => (
              <div className="dash-bar-col" key={label}>
                <span className="dash-bar-pct">{pct}%</span>
                <div className="dash-bar-track" role="img" aria-label={`${label}: ${pct}%`}>
                  <div className="dash-bar-fill" style={{ height: `${barPct}%` }} />
                </div>
                <span className="dash-bar-label">{label}</span>
              </div>
            ))}
            {!analyticsRows.length && <p className="dash-empty">Loading…</p>}
          </div>
        </section>
      </div>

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
                        <input className="ds-select sm" value={editDescription} onChange={e => setEditDescription(e.target.value)} />
                      </label>
                      {editError && <span style={{ fontSize: 12, color: 'var(--danger, #c0392b)' }}>{editError}</span>}
                      <div style={{ display: 'flex', gap: 8 }}>
                        <Button variant="primary" size="sm" disabled={editSaving} onClick={handleTimelineSave}>
                          {editSaving ? 'Saving…' : 'Save'}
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

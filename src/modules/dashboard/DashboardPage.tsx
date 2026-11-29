import { useEffect, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  AcademicYearSelect,
  PageHeader,
  StatCard,
  Toast,
  useToast,
} from '../../components/ui'
import {
  getAnnouncements,
  getTimeline,
  getAnalytics,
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
          onMouseDown={() => setTimeline(false)}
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
              <button className="ds-modal-close" onClick={() => setTimeline(false)} aria-label="Close">×</button>
            </div>
            <div className="ds-modal-body" style={{ padding: '8px 24px 20px' }}>
              {timelineFull.map((item, i) => (
                <div className="dash-modal-item" key={i}>
                  <div className="dash-modal-date">
                    <span className="dash-tl-month">{item.month}</span>
                    <span className="dash-tl-day">{item.day}</span>
                    <span className="dash-tl-dow">{item.weekday}</span>
                  </div>
                  <span className="dash-modal-dot" aria-hidden="true" />
                  <div>
                    <strong style={{ fontSize: 14, display: 'block', marginBottom: 2 }}>{item.title}</strong>
                    <p style={{ fontSize: 13, color: 'var(--muted)', lineHeight: 1.4 }}>{item.description}</p>
                  </div>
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

import { useEffect, useMemo, useState } from 'react'
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Layers3,
  Printer,
  Search,
  X,
} from 'lucide-react'
import { jsPDF } from 'jspdf'
import QRCode from 'qrcode'
import logo from '../../assets/svce-logo.jpg'
import type { Filters, Student } from './types'
import { DEPARTMENT_NAMES, initialFilters } from './mockData'
import {
  AcademicYearSelect,
  Button,
  ConfirmModal,
  PageHeader,
  Pagination,
  StatCard,
  StatusBadge,
  Toast,
  useToast,
} from '../../components/ui'
import { getHallTicketStudents, generateHallTickets, getHallTicketStats, type HallTicketStats } from '../../services/hallTicketService'

/* ════════════════════════════════════════════════════════════════════════════
   Hall Ticket Preview card (shared between inline and modal)
   ════════════════════════════════════════════════════════════════════════════ */
function HallTicket({ student, qr }: { student: Student; qr: string }) {
  return (
    <article className="ticket-paper">
      <div className="ticket-head">
        <img src={logo} alt="SVCE crest" />
        <div>
          <h3>Sri Venkateshwara College of Engineering</h3>
          <strong>EXAMINATION HALL TICKET</strong>
          <span>{student.programme} ({DEPARTMENT_NAMES[student.department]})</span>
          <span>Semester {student.semester} – End Semester Examination</span>
        </div>
        {qr
          ? <img className="qr" src={qr} alt={`QR for ${student.usn}`} />
          : <div className="qr-skeleton" />
        }
      </div>
      <div className="student-details">
        <div className="student-photo" aria-label={`Photo placeholder for ${student.name}`}>
          <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
            <circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
          </svg>
          <span>{student.name.split(' ').slice(0, 2).map(p => p[0]).join('')}</span>
        </div>
        <dl>
          {[
            ['USN',           student.usn],
            ['Student Name',  student.name],
            ['Programme',     `${student.programme} – ${DEPARTMENT_NAMES[student.department]}`],
            ['Semester',      student.semester],
            ['Academic Year', student.year],
          ].map(([dt, dd]) => (
            <div key={dt}><dt>{dt}</dt><dd>{dd}</dd></div>
          ))}
        </dl>
      </div>
      <table className="subject-table">
        <thead>
          <tr><th>Sl.</th><th>Subject Code</th><th>Subject Name</th></tr>
        </thead>
        <tbody>
          {student.subjects.map((s, i) => (
            <tr key={s.code}><td>{i + 1}</td><td>{s.code}</td><td>{s.name}</td></tr>
          ))}
        </tbody>
      </table>
    </article>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Generation Filters
   ════════════════════════════════════════════════════════════════════════════ */
const FILTER_OPTIONS: Record<keyof Filters, string[]> = {
  year:       ['2024-25', '2025-26', '2026-27'],
  semester:   ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'],
  department: ['CSE', 'ECE', 'EEE', 'MECH', 'CIVIL'],
  programme:  ['B.E.', 'B.Tech.', 'M.E.', 'M.Tech.'],
}
const FILTER_LABELS: Record<keyof Filters, string> = {
  year: 'Academic Year', semester: 'Semester',
  department: 'Department', programme: 'Programme',
}

function FiltersPanel({ filters, onChange }: {
  filters: Filters
  onChange: (key: keyof Filters, value: string) => void
}) {
  return (
    <div className="filter-panel">
      {(Object.keys(FILTER_OPTIONS) as (keyof Filters)[]).map(key => (
        <div key={key}>
          <label className="filter-label" htmlFor={`ht-filter-${key}`}>{FILTER_LABELS[key]}</label>
          <select
            id={`ht-filter-${key}`}
            className="ds-select"
            style={{ width: '100%' }}
            value={filters[key]}
            onChange={e => onChange(key, e.target.value)}
          >
            {FILTER_OPTIONS[key].map(opt => <option key={opt}>{opt}</option>)}
          </select>
        </div>
      ))}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Student Table
   ════════════════════════════════════════════════════════════════════════════ */
const PAGE_SIZE = 5

function StudentTable({ students, selected, activeId, onToggle, onSelectAll, onActivate }: {
  students: Student[]
  selected: Set<string>
  activeId: string
  onToggle: (s: Student) => void
  onSelectAll: (rows: Student[], checked: boolean) => void
  onActivate: (s: Student) => void
}) {
  const [search, setSearch] = useState('')
  const [page, setPage]     = useState(1)

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    if (!q) return students
    return students.filter(s =>
      s.usn.toLowerCase().includes(q) || s.name.toLowerCase().includes(q),
    )
  }, [search, students])

  useEffect(() => setPage(1), [search, students])

  const pageRows     = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const allSelected  = pageRows.length > 0 && pageRows.every(s => selected.has(s.id))

  return (
    <section className="content-panel ht-students-panel">
      {/* Panel header with inline search */}
      <div className="panel-header">
        <span className="panel-title">
          Eligible Students
          <span className="ht-count-pill">{filtered.length.toLocaleString()}</span>
        </span>
        <label className="toolbar-search" style={{ maxWidth: 260 }}>
          <Search size={15} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search USN or name…"
            aria-label="Search students"
          />
          {search && (
            <button onClick={() => setSearch('')} aria-label="Clear" style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', color: 'var(--muted)' }}>
              <X size={13} />
            </button>
          )}
        </label>
      </div>

      <div className="table-wrap">
        <table className="ds-table">
          <thead>
            <tr>
              <th style={{ width: 40 }}>
                <input
                  type="checkbox"
                  aria-label="Select all on page"
                  checked={allSelected}
                  onChange={e => onSelectAll(pageRows, e.target.checked)}
                />
              </th>
              <th>USN</th>
              <th>Student Name</th>
              <th>Subjects</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map(student => (
              <tr
                key={student.id}
                className={[
                  activeId === student.id ? 'ht-row-active' : '',
                  selected.has(student.id) ? 'ht-row-selected' : '',
                ].filter(Boolean).join(' ')}
                onClick={() => { onActivate(student); if (!selected.has(student.id)) onToggle(student) }}
                style={{ cursor: 'pointer' }}
              >
                <td onClick={e => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selected.has(student.id)}
                    onChange={() => { onActivate(student); onToggle(student) }}
                    aria-label={`Select ${student.name}`}
                  />
                </td>
                <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{student.usn}</td>
                <td>{student.name}</td>
                <td style={{ color: 'var(--muted)', fontSize: 13 }}>{student.subjects.map(s => s.code).join(', ')}</td>
                <td><StatusBadge status={student.status} /></td>
              </tr>
            ))}
            {!pageRows.length && (
              <tr>
                <td colSpan={5} className="table-empty">No students match "{search}".</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={filtered.length}
        onChange={setPage}
      />
    </section>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Preview Panel
   ════════════════════════════════════════════════════════════════════════════ */
function PreviewPanel({ student, qr, onPreview }: {
  student: Student
  qr: string
  onPreview: () => void
}) {
  return (
    <section className="content-panel ht-preview-panel">
      <div className="panel-header">
        <span className="panel-title">Hall Ticket Preview</span>
        <Button variant="ghost" size="sm" onClick={onPreview}>
          <Eye size={14} /> Preview full size
        </Button>
      </div>
      <div className="ht-ticket-frame">
        <HallTicket student={student} qr={qr} />
      </div>
    </section>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Root View
   ════════════════════════════════════════════════════════════════════════════ */
export function HallTicketView() {
  const [filters, setFilters]           = useState<Filters>(initialFilters)
  const [statusOvr, setStatusOvr]       = useState<Record<string, Student['status']>>({})
  const [baseStudents, setBaseStudents] = useState<Student[]>([])
  const [loading, setLoading]           = useState(false)
  const [stats, setStats]               = useState<HallTicketStats>({ total: 0, eligible: 0, pendingVerification: 0, generated: 0 })

  /* Fetch students from backend whenever filters change */
  useEffect(() => {
    setLoading(true)
    setBaseStudents([])
    Promise.all([
      getHallTicketStudents(filters),
      getHallTicketStats(filters),
    ])
      .then(([students, s]) => { setBaseStudents(students); setStats(s) })
      .catch(() => { setBaseStudents([]); })
      .finally(() => setLoading(false))
  }, [filters])

  const students = useMemo(
    () => baseStudents.map(s => ({ ...s, status: statusOvr[s.id] ?? s.status })),
    [baseStudents, statusOvr],
  )

  const [selected, setSelected]         = useState<Set<string>>(new Set())
  const [activeId, setActiveId]         = useState(students[0]?.id ?? '')
  const [qr, setQr]                     = useState('')
  const [previewOpen, setPreviewOpen]   = useState(false)
  const [confirm, setConfirm]           = useState<'selected' | 'bulk' | null>(null)
  const [bulkProgress, setBulkProgress] = useState<number | null>(null)
  const { message: toast, show: showToast } = useToast(3000)

  const active           = students.find(s => s.id === activeId) ?? students[0]
  const selectedStudents = students.filter(s => selected.has(s.id))

  /* Reset on filter change */
  useEffect(() => {
    setActiveId(students[0]?.id ?? '')
    setSelected(new Set())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters])

  /* Generate QR for active student */
  useEffect(() => {
    if (!active) return
    QRCode.toDataURL(
      `SVCE|${active.usn}|${active.year}|SEM-${active.semester}`,
      { width: 180, margin: 1, color: { dark: '#292B2D', light: '#FFF9F0' } },
    ).then(setQr)
  }, [active?.id, active?.usn, active?.year, active?.semester])

  const updateFilter = (key: keyof Filters, value: string) =>
    setFilters(cur => ({ ...cur, [key]: value }))

  const toggleStudent = (s: Student) =>
    setSelected(cur => { const n = new Set(cur); n.has(s.id) ? n.delete(s.id) : n.add(s.id); return n })

  const selectAll = (rows: Student[], checked: boolean) =>
    setSelected(cur => {
      const n = new Set(cur)
      rows.forEach(s => checked ? n.add(s.id) : n.delete(s.id))
      return n
    })

  /* Re-fetch students + stats after a successful generation */
  const refreshData = async () => {
    try {
      const [students, s] = await Promise.all([
        getHallTicketStudents(filters),
        getHallTicketStats(filters),
      ])
      setBaseStudents(students)
      setStats(s)
      setStatusOvr({})
    } catch {
      /* keep whatever is on screen */
    }
  }

  /* Generate selected */
  const generateSelected = async () => {
    const eligible = selectedStudents.filter(s => s.status === 'Ready')
    if (!eligible.length) {
      showToast('No eligible (Ready) students in selection.')
      setConfirm(null)
      return
    }
    setConfirm(null)
    try {
      const { generated } = await generateHallTickets(eligible.map(s => s.id))
      await refreshData()
      showToast(
        generated > 0
          ? `${generated} hall ticket${generated === 1 ? '' : 's'} generated.`
          : 'Selected hall tickets were already issued.',
      )
    } catch (err) {
      showToast(`Generation failed: ${err instanceof Error ? err.message : 'network error'}`)
    }
  }

  /* Bulk generate */
  const generateBulk = async () => {
    setConfirm(null)
    const eligible = students.filter(s => s.status !== 'Pending Verification')
    if (!eligible.length) {
      showToast('No verified students to generate for.')
      return
    }
    const ids = eligible.map(s => s.id)
    const chunks: string[][] = []
    for (let i = 0; i < ids.length; i += 25) chunks.push(ids.slice(i, i + 25))

    setBulkProgress(0)
    let totalGenerated = 0
    try {
      for (let i = 0; i < chunks.length; i++) {
        const { generated } = await generateHallTickets(chunks[i])
        totalGenerated += generated
        setBulkProgress(Math.round(((i + 1) / chunks.length) * 100))
      }
      await refreshData()
      setBulkProgress(null)
      showToast(
        totalGenerated > 0
          ? `Bulk generation complete — ${totalGenerated} hall ticket${totalGenerated === 1 ? '' : 's'} issued.`
          : 'All verified students already have issued hall tickets.',
      )
    } catch (err) {
      setBulkProgress(null)
      showToast(`Bulk generation failed: ${err instanceof Error ? err.message : 'network error'}`)
    }
  }

  /* PDF export */
  const createPdf = async () => {
    const targets = selectedStudents.length ? selectedStudents : [active]
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
    for (let i = 0; i < targets.length; i++) {
      const s = targets[i]
      if (i > 0) doc.addPage('a4', 'landscape')
      const ticketQr = await QRCode.toDataURL(
        `SVCE|${s.usn}|${s.year}|SEM-${s.semester}`, { width: 220, margin: 1 },
      )
      doc.setDrawColor(41, 43, 45); doc.setLineWidth(0.5); doc.rect(12, 10, 273, 188)
      doc.addImage(logo, 'JPEG', 20, 17, 28, 28)
      doc.addImage(ticketQr, 'PNG', 249, 16, 27, 27)
      doc.setTextColor(41, 43, 45); doc.setFont('helvetica', 'bold'); doc.setFontSize(18)
      doc.text('Sri Venkateshwara College of Engineering', 148.5, 21, { align: 'center' })
      doc.setFontSize(13); doc.text('EXAMINATION HALL TICKET', 148.5, 29, { align: 'center' })
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10)
      doc.text(`${s.programme} (${DEPARTMENT_NAMES[s.department]})`, 148.5, 36, { align: 'center' })
      doc.text(`Semester ${s.semester} – End Semester Examination`, 148.5, 42, { align: 'center' })
      doc.line(12, 49, 285, 49)
      const details = [
        ['USN', s.usn], ['Student Name', s.name],
        ['Programme', `${s.programme} – ${DEPARTMENT_NAMES[s.department]}`],
        ['Semester', s.semester], ['Academic Year', s.year],
      ]
      doc.setFillColor(233, 223, 209); doc.roundedRect(21, 57, 38, 44, 2, 2, 'F')
      doc.setFont('helvetica', 'bold'); doc.setFontSize(18)
      doc.text(s.name.split(' ').slice(0, 2).map(p => p[0]).join(''), 40, 82, { align: 'center' })
      details.forEach(([label, value], row) => {
        const y = 61 + row * 9
        doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(label, 70, y)
        doc.text(':', 104, y); doc.setFont('helvetica', 'normal'); doc.text(value, 110, y)
        doc.setDrawColor(217, 206, 191); doc.line(68, y + 2, 276, y + 2)
      })
      let y = 114
      doc.setFillColor(233, 223, 209); doc.rect(21, y, 256, 10, 'F')
      doc.setFont('helvetica', 'bold')
      doc.text('Sl.', 33, y + 6, { align: 'center' })
      doc.text('Subject Code', 69, y + 6, { align: 'center' })
      doc.text('Subject Name', 185, y + 6, { align: 'center' })
      s.subjects.forEach((sub, si) => {
        const ry = y + 10 + si * 11
        doc.setFont('helvetica', 'normal')
        doc.text(String(si + 1), 33, ry + 7, { align: 'center' })
        doc.text(sub.code, 69, ry + 7, { align: 'center' })
        doc.text(sub.name, 98, ry + 7)
      })
      const tableH = 10 + s.subjects.length * 11
      doc.rect(21, y, 256, tableH)
      doc.line(45, y, 45, y + tableH); doc.line(93, y, 93, y + tableH)
      for (let l = 1; l <= s.subjects.length; l++)
        doc.line(21, y + 10 + l * 11, 277, y + 10 + l * 11)
    }
    doc.save(`SVCE-Hall-Tickets-${targets.length}.pdf`)
    showToast(`Downloaded ${targets.length} hall ticket PDF${targets.length !== 1 ? 's' : ''}.`)
  }

  /* Print */
  const printTickets = () => {
    const targets = selectedStudents.length ? selectedStudents : [active]
    const win = window.open('', '_blank', 'noopener,noreferrer')
    if (!win) { showToast('Allow pop-ups to print.'); return }
    win.document.write(`<!doctype html><html><head><title>SVCE Hall Tickets</title>
<style>body{font-family:Inter,Arial,sans-serif;color:#292b2d;margin:0}
.ticket{border:2px solid #292b2d;padding:18px;margin:12mm;page-break-after:always}
.head{display:grid;grid-template-columns:75px 1fr;text-align:center;align-items:center;border-bottom:1px solid #777;padding-bottom:12px;gap:12px}
h1{font-size:18px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin-top:12px}
th,td{border:1px solid #ccc;padding:6px 10px;font-size:12px}th{background:#e9dfd1}
</style></head><body>`)
    targets.forEach(s => {
      win.document.write(`<div class="ticket"><div class="head"><div></div>
<div><h1>Sri Venkateshwara College of Engineering</h1>
<b>EXAMINATION HALL TICKET</b><br><span>Semester ${s.semester} – End Semester Examination</span></div></div>
<p><b>USN:</b> ${s.usn} &nbsp; <b>Name:</b> ${s.name} &nbsp; <b>Year:</b> ${s.year}</p>
<table><thead><tr><th>Sl.</th><th>Code</th><th>Subject</th></tr></thead><tbody>
${s.subjects.map((sub, i) => `<tr><td>${i + 1}</td><td>${sub.code}</td><td>${sub.name}</td></tr>`).join('')}
</tbody></table></div>`)
    })
    win.document.write('</body></html>')
    win.document.close()
    win.print()
    showToast(`Sent ${targets.length} ticket${targets.length !== 1 ? 's' : ''} to printer.`)
  }

  if (!active) return (
    <div className="page-wrapper">
      <PageHeader title="Hall Ticket Generation" subtitle="Generate, preview, and distribute hall tickets." />
      <p style={{ padding: 32, color: 'var(--muted)' }}>{loading ? 'Loading students…' : 'No eligible students found for the selected filters.'}</p>
    </div>
  )

  /* ── Render ──────────────────────────────────────────────────────────────── */
  return (
    <div className="page-wrapper">

      {/* Page header */}
      <PageHeader
        title="Hall Ticket Generation"
        subtitle="Generate, preview, and distribute hall tickets for the upcoming examinations."
        right={<AcademicYearSelect value={filters.year} onChange={v => updateFilter('year', v)} />}
      />

      {/* Stat cards */}
      <div className="stats-row">
        <StatCard label="Total Students" value={stats.total} />
        <StatCard label="Eligible" value={stats.eligible} sub={stats.total ? `${((stats.eligible / stats.total) * 100).toFixed(1)}% of total` : ''} />
        <StatCard label="Pending Verification" value={stats.pendingVerification} sub={stats.total ? `${((stats.pendingVerification / stats.total) * 100).toFixed(1)}% of total` : ''} />
        <StatCard label="Generated" value={stats.generated} sub={stats.total ? `${((stats.generated / stats.total) * 100).toFixed(1)}% of total` : ''} />
      </div>

      {/* Generation Filters */}
      <section className="content-panel" style={{ marginBottom: 16 }}>
        <div className="panel-header">
          <span className="panel-title">Generation Filters</span>
        </div>
        <FiltersPanel filters={filters} onChange={updateFilter} />
      </section>

      {/* Action toolbar */}
      <div className="ht-action-bar">
        <Button
          variant="primary"
          size="md"
          onClick={() => setConfirm('selected')}
          disabled={selectedStudents.length === 0}
          title={selectedStudents.length === 0 ? 'Select students from the table first' : undefined}
        >
          <Check size={16} />
          Generate Selected ({selectedStudents.length})
        </Button>
        <Button variant="secondary" size="md" onClick={() => setConfirm('bulk')}
          title="Generate for all verified students">
          <Layers3 size={16} /> Bulk Generate
        </Button>
        <Button variant="secondary" size="md" onClick={createPdf}
          title={selectedStudents.length ? `${selectedStudents.length} selected` : 'Active student'}>
          <Download size={16} /> Download PDF
        </Button>
        <Button variant="secondary" size="md" onClick={printTickets}
          title={selectedStudents.length ? `${selectedStudents.length} selected` : 'Active student'}>
          <Printer size={16} /> Print
        </Button>
      </div>

      {/* Workspace: table (left) + preview (right) */}
      <div className="ht-workspace">
        <div className="ht-left">
          <StudentTable
            students={students}
            selected={selected}
            activeId={activeId}
            onToggle={toggleStudent}
            onSelectAll={selectAll}
            onActivate={s => setActiveId(s.id)}
          />
        </div>
        <div className="ht-right">
          <PreviewPanel student={active} qr={qr} onPreview={() => setPreviewOpen(true)} />
        </div>
      </div>

      {/* Full-size preview modal */}
      {previewOpen && (
        <div
          className="ds-modal-backdrop"
          onMouseDown={() => setPreviewOpen(false)}
          role="presentation"
        >
          <div
            className="ds-modal ht-preview-modal"
            onMouseDown={e => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Hall ticket full preview"
          >
            <div className="ds-modal-header">
              <span className="ds-modal-title">Hall Ticket – {active.name}</span>
              <button className="ds-modal-close" onClick={() => setPreviewOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="ds-modal-body" style={{ padding: 20 }}>
              <HallTicket student={active} qr={qr} />
            </div>
          </div>
        </div>
      )}

      {/* Confirm dialogs */}
      {confirm === 'selected' && (
        <ConfirmModal
          title="Generate Hall Tickets"
          message={`Generate hall tickets for ${selectedStudents.filter(s => s.status === 'Ready').length} eligible student(s)?`}
          confirmLabel="Generate"
          onConfirm={generateSelected}
          onClose={() => setConfirm(null)}
        />
      )}
      {confirm === 'bulk' && (
        <ConfirmModal
          title="Bulk Generate Hall Tickets"
          message="Generate hall tickets for all verified students? Students with 'Pending Verification' status will be skipped."
          confirmLabel="Bulk Generate"
          onConfirm={generateBulk}
          onClose={() => setConfirm(null)}
        />
      )}

      {/* Bulk progress */}
      {bulkProgress !== null && (
        <div className="ds-progress-toast" role="status">
          Generating hall tickets… {bulkProgress}%
          <div className="ds-progress-track">
            <div className="ds-progress-fill" style={{ width: `${bulkProgress}%` }} />
          </div>
        </div>
      )}

      <Toast message={toast} />
    </div>
  )
}

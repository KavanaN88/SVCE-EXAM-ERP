/**
 * EligibilityView — fetches real data from the backend API.
 */
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import {
  AcademicYearSelect,
  Button,
  PageHeader,
  Pagination,
  StatCard,
  StatusBadge,
  Toast,
  useToast,
} from '../../components/ui'
import type { Student } from './types'
import { semesterNames } from './mockData'
import { getEligibilityRecords } from '../../services/eligibilityService'

function determineStatus(attendance: number, internal: number): Pick<Student, 'status' | 'reason' | 'medical'> {
  if (attendance < 70 || internal < 38) {
    const reasons = [
      attendance < 75 ? 'Attendance < 75%' : '',
      internal < 40 ? 'Internal marks < 40' : '',
    ].filter(Boolean)
    return { status: 'Not Eligible', reason: reasons.join(', '), medical: '–' }
  }
  if (attendance < 75 || internal < 40) {
    return {
      status: 'Medical Review',
      reason: attendance < 75 ? 'Medical certificate pending' : 'Internal marks < 40',
      medical: 'Pending',
    }
  }
  return { status: 'Eligible', reason: '–', medical: '–' }
}

export function EligibilityView() {
  const [records, setRecords]       = useState<Student[]>([])
  const [loading, setLoading]       = useState(false)
  const [department, setDepartment] = useState('CSE')
  const [semester, setSemester]    = useState(3)
  const [subject, setSubject]      = useState('All Subjects')
  const [eligibility, setEligibility] = useState('All')
  const [search, setSearch]        = useState('')
  const [academicYear, setAcademicYear] = useState('2025–26')
  const [page, setPage]            = useState(1)
  const [importOpen, setImportOpen] = useState(false)
  const [importRows, setImportRows] = useState<Student[]>([])
  const [importError, setImportError] = useState('')
  const { message: toast, show: showToast } = useToast(2600)
  const fileRef = useRef<HTMLInputElement>(null)
  const perPage = 8

  /* ── Fetch from backend ───────────────────────────────────────────────── */
  useEffect(() => {
    setLoading(true)
    setSubject('All Subjects')
    getEligibilityRecords({ department, semester })
      .then(data => setRecords(data))
      .catch(() => setRecords([]))
      .finally(() => setLoading(false))
  }, [department, semester])

  /* ── Derived data ─────────────────────────────────────────────────────── */
  const subjects = useMemo(() => Array.from(new Set(records.map(r => r.subject))), [records])

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim()
    return records.filter(r =>
      (subject === 'All Subjects' || r.subject === subject) &&
      (eligibility === 'All' || r.status === eligibility) &&
      (!q || [r.name, r.usn, r.subject, r.subjectCode].some(v => v.toLowerCase().includes(q))),
    )
  }, [records, subject, eligibility, search])

  const counts = useMemo(() => ({
    eligible:   filtered.filter(r => r.status === 'Eligible').length,
    medical:    filtered.filter(r => r.status === 'Medical Review').length,
    notEligible: filtered.filter(r => r.status === 'Not Eligible').length,
  }), [filtered])

  useEffect(() => setPage(1), [department, semester, subject, eligibility, search])

  /* ── Import ───────────────────────────────────────────────────────────── */
  const parseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    setImportRows([]); setImportError('')
    if (!file) return
    try {
      const XLSX = await import('xlsx')
      const data = await file.arrayBuffer()
      const wb   = XLSX.read(data)
      const raw  = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' })
      const parsed = raw.map((row, idx) => {
        const attendance = Number(row.Attendance ?? row.attendance ?? 0)
        const internal   = Number(row['Internal (50)'] ?? row.Internal ?? row.internal ?? 0)
        const cca        = Number(row['CCA (50)'] ?? row.CCA ?? row.cca ?? 0)
        return {
          usn: String(row.USN ?? row.usn ?? `IMPORTED${idx + 1}`),
          name: String(row['Student Name'] ?? row.Name ?? row.name ?? 'Unnamed Student'),
          department: String(row.Department ?? row.department ?? department).toUpperCase(),
          semester: Number(row.Semester ?? row.semester ?? semester),
          subjectCode: String(row['Subject Code'] ?? row.subjectCode ?? 'N/A'),
          subject: String(row['Subject Name'] ?? row.Subject ?? row.subject ?? 'General'),
          attendance, internal, cca,
          ...determineStatus(attendance, internal),
        } satisfies Student
      }).filter(r => r.name !== 'Unnamed Student' || r.usn !== 'IMPORTED1')
      if (!parsed.length) throw new Error('No records found.')
      setImportRows(parsed)
    } catch {
      setImportError('Could not read this file. Check that the first sheet contains column headings.')
    }
  }

  const confirmImport = () => {
    // Merge imported rows into local state (they are already parsed client-side)
    setRecords(cur => [...importRows, ...cur])
    setImportOpen(false)
    showToast(`${importRows.length} records imported successfully`)
    setImportRows([])
    if (fileRef.current) fileRef.current.value = ''
  }

  /* ── Render ────────────────────────────────────────────────────────────── */
  return (
    <div className="page-wrapper">

      <PageHeader
        title="Eligibility Check"
        subtitle="Subject-wise eligibility based on attendance and internal marks"
        right={
          <>
            <AcademicYearSelect value={academicYear} onChange={setAcademicYear} />
            <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
              <Upload size={14} /> Import Data
            </Button>
          </>
        }
      />

      {/* Summary cards */}
      <div className="stats-row">
        <StatCard label="Eligible" value={counts.eligible} sub={`${((counts.eligible / Math.max(filtered.length, 1)) * 100).toFixed(1)}% of shown`} />
        <StatCard label="Medical Review" value={counts.medical} sub={`${((counts.medical / Math.max(filtered.length, 1)) * 100).toFixed(1)}% of shown`} />
        <StatCard label="Not Eligible" value={counts.notEligible} sub={`${((counts.notEligible / Math.max(filtered.length, 1)) * 100).toFixed(1)}% of shown`} />
        <StatCard label="Total Shown" value={filtered.length} sub="matching current filters" />
      </div>

      {/* Main table */}
      <section className="content-panel" aria-label="Eligibility records">

        {/* Panel header + filters */}
        <div className="panel-header">
          <span className="panel-title">Student-wise View</span>
          <div className="panel-actions">
            <select className="ds-select sm" value={department}
              onChange={e => { setDepartment(e.target.value); setSubject('All Subjects') }}
              aria-label="Department">
              {['CSE', 'ECE', 'MECH', 'CIVIL', 'EEE'].map(d => <option key={d}>{d}</option>)}
            </select>
            <select className="ds-select sm" value={semester}
              onChange={e => { setSemester(Number(e.target.value)); setSubject('All Subjects') }}
              aria-label="Semester">
              {semesterNames.map((s, i) => <option key={s} value={i + 1}>Sem {s}</option>)}
            </select>
          </div>
        </div>

        {/* Toolbar: subject + eligibility filter + search */}
        <div className="toolbar">
          <select className="ds-select" style={{ width: 200 }} value={subject} onChange={e => setSubject(e.target.value)} aria-label="Subject">
            <option>All Subjects</option>
            {subjects.map(s => <option key={s}>{s}</option>)}
          </select>
          <select className="ds-select" style={{ width: 160 }} value={eligibility} onChange={e => setEligibility(e.target.value)} aria-label="Eligibility">
            <option value="All">All Statuses</option>
            <option>Eligible</option>
            <option>Medical Review</option>
            <option>Not Eligible</option>
          </select>
          <div className="toolbar-spacer" />
          <label className="toolbar-search" style={{ maxWidth: 280 }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
            </svg>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search USN / name…"
              aria-label="Search records"
            />
          </label>
        </div>

        {/* Table */}
        <div className="table-wrap">
          <table className="ds-table" style={{ minWidth: 1160 }}>
            <thead>
              <tr>
                {['USN', 'Student Name', 'Subject Code', 'Subject Name', 'Attendance', 'Internal (50)', 'CCA (50)', 'Medical Cert.', 'Eligibility', 'Reason'].map(h => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={10} className="table-empty">Loading records…</td>
                </tr>
              )}
              {!loading && filtered.slice((page - 1) * perPage, page * perPage).map(r => (
                <tr key={`${r.usn}-${r.subjectCode}`}>
                  <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{r.usn}</td>
                  <td>{r.name}</td>
                  <td>{r.subjectCode}</td>
                  <td>{r.subject}</td>
                  <td className="td-right">{r.attendance}%</td>
                  <td className="td-right">{r.internal}</td>
                  <td className="td-right">{r.cca}</td>
                  <td>{r.medical}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td style={{ color: 'var(--muted)', fontSize: 13 }}>{r.reason}</td>
                </tr>
              ))}
              {!loading && !filtered.length && (
                <tr>
                  <td colSpan={10} className="table-empty">No records match the selected filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination page={page} pageSize={perPage} total={filtered.length} onChange={setPage} />
      </section>

      {/* Import modal */}
      {importOpen && (
        <div className="ds-modal-backdrop" onMouseDown={() => setImportOpen(false)}>
          <div
            className="ds-modal"
            style={{ width: 'min(650px, 100%)' }}
            onMouseDown={e => e.stopPropagation()}
            role="dialog" aria-modal="true" aria-labelledby="import-title"
          >
            <div className="ds-modal-header">
              <div>
                <span className="ds-modal-title" id="import-title">Import student data</span>
                <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                  Upload a CSV or Excel workbook to add eligibility records.
                </p>
              </div>
              <button className="ds-modal-close" onClick={() => setImportOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="ds-modal-body">
              <button
                className="elig-upload-zone"
                onClick={() => fileRef.current?.click()}
              >
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M6 3h8l4 4v14H6z" /><path d="M14 3v5h5M9 13h6M9 17h6" />
                </svg>
                <strong>Choose an Excel or CSV file</strong>
                <span>.xlsx, .xls or .csv · first sheet will be imported</span>
              </button>
              <input ref={fileRef} hidden type="file" accept=".csv,.xlsx,.xls" onChange={parseFile} />
              {importError && <p className="elig-import-error">{importError}</p>}
              {importRows.length > 0 && (
                <div className="elig-import-preview">
                  <div className="elig-import-preview-head">
                    <strong>Preview</strong>
                    <span>{importRows.length} records found</span>
                  </div>
                  <div className="table-wrap">
                    <table className="ds-table" style={{ minWidth: 480 }}>
                      <thead>
                        <tr><th>USN</th><th>Name</th><th>Subject</th><th>Eligibility</th></tr>
                      </thead>
                      <tbody>
                        {importRows.slice(0, 5).map(r => (
                          <tr key={r.usn}>
                            <td>{r.usn}</td><td>{r.name}</td><td>{r.subject}</td>
                            <td><StatusBadge status={r.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {importRows.length > 5 && (
                    <small style={{ display: 'block', marginTop: 6, fontSize: 12, color: 'var(--muted)' }}>
                      And {importRows.length - 5} more records
                    </small>
                  )}
                </div>
              )}
            </div>
            <div className="ds-modal-footer">
              <Button variant="secondary" onClick={() => setImportOpen(false)}>Cancel</Button>
              <Button variant="primary" disabled={!importRows.length} onClick={confirmImport}>
                Confirm Import
              </Button>
            </div>
          </div>
        </div>
      )}

      <Toast message={toast} />
    </div>
  )
}

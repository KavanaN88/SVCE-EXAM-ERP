/**
 * EligibilityView — fetches real data from the backend API.
 * Features: debounced search (F1), dynamic analytics (F4), filter fix (F5),
 *           medical docs modal (F6), duplicates modal (F7), change status (F8).
 */
import { type ChangeEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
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
import {
  getEligibilityRecords,
  getEligibilitySummary,
  getStudentDocuments,
  changeEligibilityStatus,
  getDuplicates,
  importEligibilityData,
  type EligibilitySummary,
  type DocumentRecord,
  type DuplicateGroup,
  type ImportSummary,
} from '../../services/eligibilityService'

function determineStatus(attendance: number, internal: number, cca: number): Pick<Student, 'status' | 'reason' | 'medical'> {
  const marksOK = internal + cca >= 40
  const attOK = attendance >= 75
  if (marksOK && attOK) return { status: 'Eligible', reason: '–', medical: '–' }
  if (attendance >= 60) {
    return {
      status: 'Medical Review',
      reason: attOK ? 'Internal + CCA below 40' : 'Attendance below 75% — medical certificate review',
      medical: 'Pending',
    }
  }
  return { status: 'Not Eligible', reason: 'Attendance below 60%', medical: '–' }
}

export function EligibilityView() {
  const [searchParams] = useSearchParams()
  const urlSearch = searchParams.get('search') ?? ''

  const [records, setRecords]       = useState<Student[]>([])
  const [loading, setLoading]       = useState(false)
  const [department, setDepartment] = useState('CSE')
  const [semester, setSemester]    = useState(3)
  const [subject, setSubject]      = useState('All Subjects')
  const [eligibility, setEligibility] = useState('All')
  const [search, setSearch]        = useState(urlSearch)
  const [searchDebounced, setSearchDebounced] = useState(urlSearch)
  const [academicYear, setAcademicYear] = useState('2024–25')
  const [page, setPage]            = useState(1)
  const [importOpen, setImportOpen] = useState(false)
  const [importRows, setImportRows] = useState<Student[]>([])
  const [importError, setImportError] = useState('')
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importSummary, setImportSummary] = useState<ImportSummary | null>(null)
  const [importing, setImporting] = useState(false)
  const { message: toast, show: showToast } = useToast(2600)
  const fileRef = useRef<HTMLInputElement>(null)
  const debounceRef = useRef<number | undefined>(undefined)
  const perPage = 8

  /* ── F4: Summary state ────────────────────────────────────────────────── */
  const [summary, setSummary] = useState<EligibilitySummary | null>(null)

  /* ── F6: Docs modal state ─────────────────────────────────────────────── */
  const [docsModal, setDocsModal] = useState<{ studentId: number; studentName: string } | null>(null)
  const [docsList, setDocsList]   = useState<DocumentRecord[]>([])
  const [docsLoading, setDocsLoading] = useState(false)

  /* ── F7: Duplicates modal state ───────────────────────────────────────── */
  const [duplicatesOpen, setDuplicatesOpen] = useState(false)
  const [duplicatesData, setDuplicatesData] = useState<{ usnDuplicates: DuplicateGroup[]; admissionNoDuplicates: DuplicateGroup[] } | null>(null)
  const [duplicatesLoading, setDuplicatesLoading] = useState(false)

  /* ── F8: Change status modal state ───────────────────────────────────── */
  const [statusModal, setStatusModal] = useState<{ row: Student } | null>(null)
  const [newStatus, setNewStatus]     = useState('Eligible')
  const [statusReason, setStatusReason] = useState('')
  const [statusSaving, setStatusSaving] = useState(false)

  /* ── F1 debounce for search input ─────────────────────────────────────── */
  const handleSearchChange = (e: ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value)
    if (debounceRef.current !== undefined) window.clearTimeout(debounceRef.current)
    debounceRef.current = window.setTimeout(() => {
      setSearchDebounced(e.target.value)
    }, 400)
  }

  /* Sync search from URL param (global search bar) */
  useEffect(() => {
    if (urlSearch) {
      setSearch(urlSearch)
      setSearchDebounced(urlSearch)
    }
  }, [urlSearch])

  /* ── F5 clear filters ─────────────────────────────────────────────────── */
  const clearFilters = () => {
    setDepartment('CSE')
    setSemester(3)
    setSubject('All Subjects')
    setEligibility('All')
    setSearch('')
    setSearchDebounced('')
  }

  /* ── Re-fetch records + summary (shared by filters and import) ────────── */
  const refreshData = () => {
    setLoading(true)
    getEligibilityRecords({
      department,
      semester,
      subject: subject !== 'All Subjects' ? subject : undefined,
      status: eligibility !== 'All' ? eligibility : undefined,
      search: searchDebounced || undefined,
    })
      .then(data => setRecords(data))
      .catch(() => setRecords([]))
      .finally(() => setLoading(false))
    getEligibilitySummary(department, semester, academicYear)
      .then(setSummary)
      .catch(() => setSummary(null))
  }

  useEffect(refreshData, [department, semester, subject, eligibility, searchDebounced, academicYear])

  /* Reset subject when department changes */
  useEffect(() => { setSubject('All Subjects') }, [department])

  /* ── Derived data ─────────────────────────────────────────────────────── */
  const subjects = useMemo(() => Array.from(new Set(records.map(r => r.subject))), [records])

  /* Table uses already-fetched (backend-filtered) records directly */
  const filtered = records

  useEffect(() => setPage(1), [department, semester, subject, eligibility, searchDebounced])

  /* ── F6: Open docs modal ──────────────────────────────────────────────── */
  const openDocs = (r: Student) => {
    if (!r.studentId) {
      showToast('No student ID available for this record')
      return
    }
    setDocsModal({ studentId: r.studentId, studentName: r.name })
    setDocsLoading(true)
    setDocsList([])
    getStudentDocuments(r.studentId)
      .then(d => { setDocsList(d); setDocsLoading(false) })
      .catch(() => setDocsLoading(false))
  }

  /* ── F7: Open duplicates modal ────────────────────────────────────────── */
  const openDuplicates = () => {
    setDuplicatesOpen(true)
    setDuplicatesLoading(true)
    getDuplicates()
      .then(d => { setDuplicatesData(d); setDuplicatesLoading(false) })
      .catch(() => setDuplicatesLoading(false))
  }

  /* ── F8: Confirm status change ────────────────────────────────────────── */
  const handleStatusChange = async () => {
    if (!statusModal) return
    const { row } = statusModal
    if (!statusReason.trim()) { showToast('Reason is required'); return }
    if (!row.studentId || !row.subjectId) { showToast('Missing student/subject ID'); return }
    setStatusSaving(true)
    try {
      await changeEligibilityStatus(row.studentId, row.subjectId, newStatus, statusReason.trim(), 'Exam Cell')
      showToast('Status updated successfully')
      setStatusModal(null)
      setStatusReason('')
      // Refresh records and summary
      setLoading(true)
      getEligibilityRecords({
        department, semester,
        subject: subject !== 'All Subjects' ? subject : undefined,
        status: eligibility !== 'All' ? eligibility : undefined,
        search: searchDebounced || undefined,
      }).then(setRecords).catch(() => setRecords([])).finally(() => setLoading(false))
      getEligibilitySummary(department, semester, academicYear).then(setSummary).catch(() => {})
    } catch {
      showToast('Failed to update status')
    } finally {
      setStatusSaving(false)
    }
  }

  /* ── Import ───────────────────────────────────────────────────────────── */
  const parseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    setImportRows([]); setImportError(''); setImportFile(null); setImportSummary(null)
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
          ...determineStatus(attendance, internal, cca),
        } satisfies Student
      }).filter(r => r.name !== 'Unnamed Student' || r.usn !== 'IMPORTED1')
      if (!parsed.length) throw new Error('No records found.')
      setImportRows(parsed)
      setImportFile(file)
    } catch {
      setImportError('Could not read this file. Check that the first sheet contains column headings.')
    }
  }

  const closeImport = () => {
    setImportOpen(false)
    setImportRows([])
    setImportFile(null)
    setImportSummary(null)
    setImportError('')
    if (fileRef.current) fileRef.current.value = ''
  }

  const confirmImport = async () => {
    if (!importFile) { showToast('Choose a file to import first'); return }
    setImporting(true)
    try {
      const result = await importEligibilityData(importFile)
      setImportSummary(result)
      if (result.imported > 0) {
        showToast(`${result.imported} records imported, ${result.duplicates} duplicates skipped`)
      } else if (result.duplicates > 0) {
        showToast(`${result.duplicates} duplicates skipped — no new records imported`)
      } else {
        showToast('No records were imported — check the validation errors')
      }
      setImportRows([])
      setImportFile(null)
      if (fileRef.current) fileRef.current.value = ''
      // Re-fetch records + summary from the database
      refreshData()
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Import failed')
    } finally {
      setImporting(false)
    }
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
            <Button variant="secondary" size="sm" onClick={openDuplicates}>
              Duplicates
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
              <Upload size={14} /> Import Data
            </Button>
          </>
        }
      />

      {/* F4: Summary cards driven by API summary */}
      <div className="stats-row">
        <StatCard
          label="Eligible"
          value={summary?.eligible ?? 0}
          sub={summary ? `${summary.total > 0 ? ((summary.eligible / summary.total) * 100).toFixed(1) : '0.0'}% of total` : 'Loading…'}
        />
        <StatCard
          label="Medical Review"
          value={summary?.medicalReview ?? 0}
          sub={summary ? `${summary.total > 0 ? ((summary.medicalReview / summary.total) * 100).toFixed(1) : '0.0'}% of total` : 'Loading…'}
        />
        <StatCard
          label="Not Eligible"
          value={summary?.notEligible ?? 0}
          sub={summary ? `${summary.total > 0 ? ((summary.notEligible / summary.total) * 100).toFixed(1) : '0.0'}% of total` : 'Loading…'}
        />
        <StatCard
          label="Total Students"
          value={summary?.total ?? 0}
          sub="in selected dept/semester"
        />
      </div>

      {/* F4: bySubject breakdown */}
      {summary && summary.bySubject && summary.bySubject.length > 0 && (
        <section className="content-panel" aria-label="Subject-wise breakdown">
          <div className="panel-header">
            <span className="panel-title">Subject-wise Breakdown</span>
          </div>
          <div className="table-wrap">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>Subject</th>
                  <th>Eligible</th>
                  <th>Medical Review</th>
                  <th>Not Eligible</th>
                </tr>
              </thead>
              <tbody>
                {summary.bySubject.map(s => (
                  <tr key={s.subject}>
                    <td>{s.subject}</td>
                    <td className="td-right">{s.eligible}</td>
                    <td className="td-right">{s.medicalReview}</td>
                    <td className="td-right">{s.notEligible}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Main table */}
      <section className="content-panel" aria-label="Eligibility records">

        {/* Panel header + filters */}
        <div className="panel-header">
          <span className="panel-title">Student-wise View</span>
          <div className="panel-actions">
            <select className="ds-select sm" value={department}
              onChange={e => setDepartment(e.target.value)}
              aria-label="Department">
              {['CSE', 'ECE', 'MECH', 'CIVIL', 'EEE'].map(d => <option key={d}>{d}</option>)}
            </select>
            <select className="ds-select sm" value={semester}
              onChange={e => setSemester(Number(e.target.value))}
              aria-label="Semester">
              {semesterNames.map((s, i) => <option key={s} value={i + 1}>Sem {s}</option>)}
            </select>
          </div>
        </div>

        {/* Toolbar: subject + eligibility filter + search + clear */}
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
          <Button variant="secondary" size="sm" onClick={clearFilters}>Clear Filters</Button>
          <div className="toolbar-spacer" />
          <label className="toolbar-search" style={{ maxWidth: 280 }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
            </svg>
            <input
              value={search}
              onChange={handleSearchChange}
              placeholder="Search USN / name…"
              aria-label="Search records"
            />
          </label>
        </div>

        {/* Table */}
        <div className="table-wrap">
          <table className="ds-table" style={{ minWidth: 1260 }}>
            <thead>
              <tr>
                {['USN', 'Student Name', 'Subject Code', 'Subject Name', 'Attendance', 'Internal (50)', 'CCA (50)', 'Medical Cert.', 'Eligibility', 'Reason', 'Actions'].map(h => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={11} className="table-empty">Loading records…</td>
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
                  <td>
                    {r.status === 'Medical Review' ? (
                      <button className="btn btn-ghost btn-sm" onClick={() => openDocs(r)}>
                        View Docs
                      </button>
                    ) : (
                      r.medical
                    )}
                  </td>
                  <td><StatusBadge status={r.status} /></td>
                  <td style={{ color: 'var(--muted)', fontSize: 13 }}>{r.reason}</td>
                  <td>
                    <button
                      className="btn btn-ghost btn-sm"
                      onClick={() => { setStatusModal({ row: r }); setNewStatus(r.status); setStatusReason('') }}
                    >
                      Change
                    </button>
                  </td>
                </tr>
              ))}
              {!loading && !filtered.length && (
                <tr>
                  <td colSpan={11} className="table-empty">No records match the selected filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <Pagination page={page} pageSize={perPage} total={filtered.length} onChange={setPage} />
      </section>

      {/* ── F6: Medical Docs Modal ─────────────────────────────────────────── */}
      {docsModal && (
        <div className="ds-modal-backdrop" onMouseDown={() => setDocsModal(null)}>
          <div
            className="ds-modal"
            style={{ width: 'min(560px, 94vw)' }}
            onMouseDown={e => e.stopPropagation()}
            role="dialog" aria-modal="true" aria-labelledby="docs-modal-title"
          >
            <div className="ds-modal-header">
              <div>
                <span className="ds-modal-title" id="docs-modal-title">
                  Documents for {docsModal.studentName}
                </span>
              </div>
              <button className="ds-modal-close" onClick={() => setDocsModal(null)} aria-label="Close">×</button>
            </div>
            <div className="ds-modal-body">
              {docsLoading ? (
                <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '24px 0' }}>Loading documents…</p>
              ) : docsList.length === 0 ? (
                <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '24px 0' }}>No documents uploaded yet.</p>
              ) : (
                <div className="table-wrap">
                  <table className="ds-table">
                    <thead>
                      <tr>
                        <th>File Name</th>
                        <th>Type</th>
                        <th>Uploaded At</th>
                      </tr>
                    </thead>
                    <tbody>
                      {docsList.map(d => (
                        <tr key={d.doc_id}>
                          <td>{d.file_name}</td>
                          <td>{d.file_type}</td>
                          <td style={{ fontSize: 12, color: 'var(--muted)' }}>
                            {new Date(d.uploaded_at).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="ds-modal-footer">
              <Button variant="secondary" onClick={() => setDocsModal(null)}>Close</Button>
            </div>
          </div>
        </div>
      )}

      {/* ── F7: Duplicates Modal ───────────────────────────────────────────── */}
      {duplicatesOpen && (
        <div className="ds-modal-backdrop" onMouseDown={() => setDuplicatesOpen(false)}>
          <div
            className="ds-modal"
            style={{ width: 'min(640px, 94vw)' }}
            onMouseDown={e => e.stopPropagation()}
            role="dialog" aria-modal="true" aria-labelledby="dup-modal-title"
          >
            <div className="ds-modal-header">
              <span className="ds-modal-title" id="dup-modal-title">Duplicate Student Records</span>
              <button className="ds-modal-close" onClick={() => setDuplicatesOpen(false)} aria-label="Close">×</button>
            </div>
            <div className="ds-modal-body">
              {duplicatesLoading ? (
                <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '24px 0' }}>Checking for duplicates…</p>
              ) : !duplicatesData ? (
                <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '24px 0' }}>Failed to load duplicates data.</p>
              ) : (duplicatesData.usnDuplicates.length === 0 && duplicatesData.admissionNoDuplicates.length === 0) ? (
                <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '24px 0' }}>No duplicates found.</p>
              ) : (
                <>
                  {duplicatesData.usnDuplicates.length > 0 && (
                    <div style={{ marginBottom: 20 }}>
                      <strong style={{ fontSize: 14 }}>Duplicate USNs</strong>
                      <div className="table-wrap" style={{ marginTop: 8 }}>
                        <table className="ds-table">
                          <thead>
                            <tr><th>USN</th><th>Count</th><th>Student Names</th><th>IDs</th></tr>
                          </thead>
                          <tbody>
                            {duplicatesData.usnDuplicates.map((g, i) => (
                              <tr key={i}>
                                <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{g.usn}</td>
                                <td>{g.count}</td>
                                <td>{g.names.join(', ')}</td>
                                <td style={{ fontSize: 12, color: 'var(--muted)' }}>{g.student_ids.join(', ')}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                  {duplicatesData.admissionNoDuplicates.length > 0 && (
                    <div>
                      <strong style={{ fontSize: 14 }}>Duplicate Admission Numbers</strong>
                      <div className="table-wrap" style={{ marginTop: 8 }}>
                        <table className="ds-table">
                          <thead>
                            <tr><th>Admission No</th><th>Count</th><th>Student Names</th><th>IDs</th></tr>
                          </thead>
                          <tbody>
                            {duplicatesData.admissionNoDuplicates.map((g, i) => (
                              <tr key={i}>
                                <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{g.admission_no}</td>
                                <td>{g.count}</td>
                                <td>{g.names.join(', ')}</td>
                                <td style={{ fontSize: 12, color: 'var(--muted)' }}>{g.student_ids.join(', ')}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
            <div className="ds-modal-footer">
              <Button variant="secondary" onClick={() => setDuplicatesOpen(false)}>Close</Button>
            </div>
          </div>
        </div>
      )}

      {/* ── F8: Change Status Modal ────────────────────────────────────────── */}
      {statusModal && (
        <div className="ds-modal-backdrop" onMouseDown={() => setStatusModal(null)}>
          <div
            className="ds-modal"
            style={{ width: 'min(460px, 94vw)' }}
            onMouseDown={e => e.stopPropagation()}
            role="dialog" aria-modal="true" aria-labelledby="status-modal-title"
          >
            <div className="ds-modal-header">
              <div>
                <span className="ds-modal-title" id="status-modal-title">Change Eligibility Status</span>
                <p style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>
                  {statusModal.row.name} — {statusModal.row.usn}
                </p>
              </div>
              <button className="ds-modal-close" onClick={() => setStatusModal(null)} aria-label="Close">×</button>
            </div>
            <div className="ds-modal-body" style={{ display: 'grid', gap: 16 }}>
              <div>
                <span style={{ fontSize: 12, color: 'var(--muted)', display: 'block', marginBottom: 6 }}>Current Status</span>
                <StatusBadge status={statusModal.row.status} />
              </div>
              <label style={{ fontSize: 12, color: 'var(--muted)', display: 'grid', gap: 6 }}>
                New Status *
                <select
                  className="ds-select"
                  value={newStatus}
                  onChange={e => setNewStatus(e.target.value)}
                >
                  <option value="Eligible">Eligible</option>
                  <option value="Medical Review">Medical Review</option>
                  <option value="Not Eligible">Not Eligible</option>
                </select>
              </label>
              <label style={{ fontSize: 12, color: 'var(--muted)', display: 'grid', gap: 6 }}>
                Reason for change *
                <textarea
                  className="ds-select"
                  style={{ resize: 'vertical', minHeight: 72, fontFamily: 'inherit', fontSize: 13, padding: '8px 10px' }}
                  value={statusReason}
                  onChange={e => setStatusReason(e.target.value)}
                  placeholder="Enter reason…"
                  required
                />
              </label>
            </div>
            <div className="ds-modal-footer">
              <Button variant="secondary" onClick={() => setStatusModal(null)}>Cancel</Button>
              <Button
                variant="primary"
                disabled={statusSaving || !statusReason.trim()}
                onClick={handleStatusChange}
              >
                {statusSaving ? 'Saving…' : 'Confirm'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Import modal */}
      {importOpen && (
        <div className="ds-modal-backdrop" onMouseDown={closeImport}>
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
              <button className="ds-modal-close" onClick={closeImport} aria-label="Close">×</button>
            </div>
            <div className="ds-modal-body">
              {!importSummary ? (
                <>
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
                </>
              ) : (
                <div className="elig-import-preview">
                  <div className="elig-import-preview-head">
                    <strong>Import complete</strong>
                    <span>Saved to the database</span>
                  </div>
                  <div className="stats-row" style={{ gap: 12 }}>
                    <StatCard label="Imported" value={importSummary.imported} sub="new records created" />
                    <StatCard label="Duplicates" value={importSummary.duplicates} sub="existing USNs skipped" />
                    <StatCard label="Row Errors" value={importSummary.errors.length} sub="rows not imported" />
                  </div>
                  {importSummary.importedUsns.length > 0 && (
                    <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 12 }}>
                      New USNs: {importSummary.importedUsns.join(', ')}
                    </p>
                  )}
                  {importSummary.errors.length > 0 && (
                    <div className="table-wrap" style={{ marginTop: 12 }}>
                      <table className="ds-table" style={{ minWidth: 480 }}>
                        <thead>
                          <tr><th>Row</th><th>Problem</th></tr>
                        </thead>
                        <tbody>
                          {importSummary.errors.map((e, i) => (
                            <tr key={i}>
                              <td className="td-right">{e.row}</td>
                              <td style={{ color: 'var(--status-danger-text)' }}>{e.message}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="ds-modal-footer">
              <Button variant="secondary" onClick={closeImport}>{importSummary ? 'Close' : 'Cancel'}</Button>
              {!importSummary && (
                <Button variant="primary" disabled={!importRows.length || importing} onClick={confirmImport}>
                  {importing ? 'Importing…' : 'Confirm Import'}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      <Toast message={toast} />
    </div>
  )
}

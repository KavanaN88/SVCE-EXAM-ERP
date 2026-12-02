/**
 * SubmissionsListPage.tsx
 * Faculty / Admin view of all their eligibility submissions (FEAT-003).
 */

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  PageHeader,
  Button,
  StatusBadge,
  Pagination,
  Toast,
  useToast,
} from '../../components/ui'
import {
  getSubmissions,
  getSubmission,
  type SubmissionListItem,
  type SubmissionDetail,
} from '../../services/eligibilityWorkflowService'

const PAGE_SIZE = 15

export function SubmissionsListPage() {
  const navigate = useNavigate()

  const [submissions, setSubmissions]       = useState<SubmissionListItem[]>([])
  const [loading, setLoading]               = useState(true)
  const [filterStatus, setFilterStatus]     = useState('All')
  const [filterSemester, setFilterSemester] = useState(0)
  const [searchText, setSearchText]         = useState('')
  const [page, setPage]                     = useState(1)

  const [selectedId, setSelectedId]           = useState<number | null>(null)
  const [selectedDetail, setSelectedDetail]   = useState<SubmissionDetail | null>(null)
  const [detailLoading, setDetailLoading]     = useState(false)

  const { message: toast, show: showToast } = useToast()

  /* Load on mount */
  useEffect(() => {
    setLoading(true)
    getSubmissions()
      .then(data => setSubmissions(data))
      .catch(() => showToast('Failed to load submissions.'))
      .finally(() => setLoading(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ── Client-side filtering ──────────────────────────────────────────── */
  const filtered = submissions.filter(s => {
    if (filterStatus !== 'All' && s.approval_status !== filterStatus) return false
    if (filterSemester !== 0 && s.semester !== filterSemester) return false
    if (searchText) {
      const q = searchText.toLowerCase()
      if (!s.usn.toLowerCase().includes(q) && !s.full_name.toLowerCase().includes(q)) return false
    }
    return true
  })

  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  /* Reset page on filter change */
  useEffect(() => { setPage(1) }, [filterStatus, filterSemester, searchText])

  /* ── Expand row detail ──────────────────────────────────────────────── */
  function toggleDetail(id: number) {
    if (selectedId === id) {
      setSelectedId(null)
      setSelectedDetail(null)
      return
    }
    setSelectedId(id)
    setSelectedDetail(null)
    setDetailLoading(true)
    getSubmission(id)
      .then(d => setSelectedDetail(d))
      .catch(() => showToast('Failed to load submission details.'))
      .finally(() => setDetailLoading(false))
  }

  /* ── Render ─────────────────────────────────────────────────────────── */
  return (
    <div className="page-wrapper">
      <PageHeader
        title="Eligibility Submissions"
        subtitle="Your submitted and draft eligibility records"
        right={
          <Button variant="primary" onClick={() => navigate('/eligibility/data-entry')}>
            + New Entry
          </Button>
        }
      />

      {/* Filters */}
      <div className="toolbar" style={{ marginBottom: 12 }}>
        <label className="toolbar-search">
          <input
            value={searchText}
            onChange={e => setSearchText(e.target.value)}
            placeholder="Search USN / Name…"
            aria-label="Search submissions"
          />
        </label>
        <select
          className="ds-select sm"
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="All">All Statuses</option>
          <option value="Draft">Draft</option>
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
          <option value="Returned">Returned</option>
        </select>
        <select
          className="ds-select sm"
          value={filterSemester}
          onChange={e => setFilterSemester(Number(e.target.value))}
          aria-label="Filter by semester"
        >
          <option value={0}>All Semesters</option>
          {[1, 2, 3, 4, 5, 6, 7, 8].map(s => (
            <option key={s} value={s}>Sem {s}</option>
          ))}
        </select>
      </div>

      <div className="content-panel">
        {loading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>Loading…</div>
        ) : (
          <div className="table-wrap">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>USN</th>
                  <th>Student Name</th>
                  <th>Sem</th>
                  <th>Section</th>
                  <th>Proposed Category</th>
                  <th>Status</th>
                  <th>Submitted At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 && (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>
                      No submissions found.
                    </td>
                  </tr>
                )}
                {paginated.map((row, idx) => (
                  <>
                    <tr key={row.submission_id}>
                      <td>{(page - 1) * PAGE_SIZE + idx + 1}</td>
                      <td>{row.usn}</td>
                      <td>
                        {row.full_name}
                        {row.is_year_back && (
                          <span
                            className="badge badge-info"
                            style={{ marginLeft: 6, fontSize: 11 }}
                          >
                            Year-Back
                          </span>
                        )}
                      </td>
                      <td>{row.semester}</td>
                      <td>{row.section}</td>
                      <td><StatusBadge status={row.proposed_category} /></td>
                      <td><StatusBadge status={row.approval_status} /></td>
                      <td>
                        {row.submitted_at
                          ? new Date(row.submitted_at).toLocaleDateString()
                          : '—'}
                      </td>
                      <td style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        {(row.approval_status === 'Draft' || row.approval_status === 'Returned') && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => navigate(`/eligibility/data-entry?id=${row.submission_id}`)}
                          >
                            Edit
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleDetail(row.submission_id)}
                        >
                          {selectedId === row.submission_id ? 'Hide' : 'View'}
                        </Button>
                      </td>
                    </tr>
                    {selectedId === row.submission_id && (
                      <tr key={`detail-${row.submission_id}`}>
                        <td colSpan={9} style={{ background: 'var(--bg, #f8fafc)', padding: '12px 20px' }}>
                          {detailLoading ? (
                            <span style={{ color: 'var(--muted)', fontSize: 13 }}>Loading details…</span>
                          ) : selectedDetail ? (
                            <SubmissionDetailPanel detail={selectedDetail} />
                          ) : null}
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Pagination
        page={page}
        pageSize={PAGE_SIZE}
        total={filtered.length}
        onChange={setPage}
      />

      <Toast message={toast} />
    </div>
  )
}

/* ── Inline detail panel ───────────────────────────────────────────────── */
function SubmissionDetailPanel({ detail }: { detail: SubmissionDetail }) {
  return (
    <div style={{ fontSize: 13 }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
          gap: '8px 16px',
          marginBottom: 12,
        }}
      >
        <span><strong>USN:</strong> {detail.usn}</span>
        <span><strong>Name:</strong> {detail.full_name}</span>
        <span><strong>Email:</strong> {detail.email}</span>
        <span><strong>Dept:</strong> {detail.dept_code}</span>
        <span><strong>Semester:</strong> {detail.semester}</span>
        <span><strong>Section:</strong> {detail.section}</span>
        <span><strong>Category:</strong> {detail.proposed_category}</span>
        <span><strong>Status:</strong> <StatusBadge status={detail.approval_status} /></span>
        {detail.hod_remarks && (
          <span style={{ gridColumn: '1 / -1' }}>
            <strong>HOD Remarks:</strong> {detail.hod_remarks}
          </span>
        )}
      </div>

      {detail.subjects.length > 0 && (
        <div className="table-wrap">
          <table className="ds-table" style={{ fontSize: 12 }}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Subject</th>
                <th>IA</th>
                <th>Assignment</th>
                <th>Attendance %</th>
                <th>No-Due</th>
                <th>Remarks</th>
              </tr>
            </thead>
            <tbody>
              {detail.subjects.map((s, i) => (
                <tr key={i}>
                  <td>{s.subject_code}</td>
                  <td>{s.subject_name}</td>
                  <td>{s.ia_marks ?? '—'}</td>
                  <td>{s.assignment_marks ?? '—'}</td>
                  <td>{s.attendance_percentage ?? '—'}</td>
                  <td>{s.subject_no_due_status ? '✓' : '✗'}</td>
                  <td>{s.remarks || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

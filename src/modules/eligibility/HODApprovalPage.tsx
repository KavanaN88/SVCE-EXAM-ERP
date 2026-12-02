/**
 * HODApprovalPage.tsx
 * HOD portal for reviewing and approving eligibility submissions (FEAT-003).
 */

import { useEffect, useState } from 'react'
import {
  PageHeader,
  Button,
  StatCard,
  StatusBadge,
  Toast,
  useToast,
} from '../../components/ui'
import {
  getSubmissions,
  getSubmission,
  getHODDashboard,
  approveSubmission,
  rejectSubmission,
  returnSubmission,
  type SubmissionListItem,
  type SubmissionDetail,
  type HODDashboard,
} from '../../services/eligibilityWorkflowService'

type ActionType = 'approve' | 'reject' | 'return'

interface ActionModal {
  type: ActionType
  submissionId: number
}

export function HODApprovalPage() {
  /* Data */
  const [submissions, setSubmissions]       = useState<SubmissionListItem[]>([])
  const [dashboard, setDashboard]           = useState<HODDashboard | null>(null)
  const [loading, setLoading]               = useState(true)

  /* Detail panel */
  const [selectedId, setSelectedId]           = useState<number | null>(null)
  const [selectedDetail, setSelectedDetail]   = useState<SubmissionDetail | null>(null)
  const [detailLoading, setDetailLoading]     = useState(false)

  /* Filters */
  const [filterStatus, setFilterStatus]       = useState('All')
  const [filterSemester, setFilterSemester]   = useState(0)
  const [filterSection, setFilterSection]     = useState('')
  const [filterSearch, setFilterSearch]       = useState('')
  const [filterCategory, setFilterCategory]   = useState('All')

  /* Action modal */
  const [actionModal, setActionModal]         = useState<ActionModal | null>(null)
  const [actionRemarks, setActionRemarks]     = useState('')
  const [actionFinalCategory, setActionFinalCategory] = useState('Eligible')
  const [actionSaving, setActionSaving]       = useState(false)

  const { message: toast, show: showToast } = useToast()

  /* ── Load data ──────────────────────────────────────────────────────── */
  function loadAll() {
    setLoading(true)
    Promise.all([getHODDashboard(), getSubmissions()])
      .then(([dash, subs]) => {
        setDashboard(dash)
        setSubmissions(subs)
      })
      .catch(() => showToast('Failed to load data.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadAll()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ── Filtering ──────────────────────────────────────────────────────── */
  const filtered = submissions.filter(s => {
    if (filterStatus !== 'All' && s.approval_status !== filterStatus) return false
    if (filterSemester !== 0 && s.semester !== filterSemester) return false
    if (filterSection && !s.section.toLowerCase().includes(filterSection.toLowerCase())) return false
    if (filterCategory !== 'All' && s.proposed_category !== filterCategory) return false
    if (filterSearch) {
      const q = filterSearch.toLowerCase()
      if (!s.usn.toLowerCase().includes(q) && !s.full_name.toLowerCase().includes(q)) return false
    }
    return true
  })

  /* ── Detail expand ──────────────────────────────────────────────────── */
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
      .catch(() => showToast('Failed to load details.'))
      .finally(() => setDetailLoading(false))
  }

  /* ── Open action modal ──────────────────────────────────────────────── */
  function openAction(type: ActionType, submissionId: number) {
    setActionRemarks('')
    setActionFinalCategory('Eligible')
    setActionModal({ type, submissionId })
  }

  /* ── Confirm action ─────────────────────────────────────────────────── */
  async function confirmAction() {
    if (!actionModal) return
    const { type, submissionId } = actionModal

    if (type !== 'approve' && !actionRemarks.trim()) {
      showToast('Remarks are required for reject / return.')
      return
    }

    setActionSaving(true)
    try {
      if (type === 'approve') {
        await approveSubmission(submissionId, {
          final_category: actionFinalCategory,
          remarks: actionRemarks || undefined,
        })
        showToast('Submission approved.')
      } else if (type === 'reject') {
        await rejectSubmission(submissionId, { remarks: actionRemarks })
        showToast('Submission rejected.')
      } else {
        await returnSubmission(submissionId, { remarks: actionRemarks })
        showToast('Submission returned for correction.')
      }
      setActionModal(null)
      /* Refresh the detail if it was open */
      if (selectedId === submissionId) {
        setSelectedDetail(null)
        getSubmission(submissionId)
          .then(d => setSelectedDetail(d))
          .catch(() => {})
      }
      loadAll()
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Action failed.')
    } finally {
      setActionSaving(false)
    }
  }

  /* ── Render ─────────────────────────────────────────────────────────── */
  const D = dashboard ?? { total: 0, pending: 0, approved: 0, rejected: 0, year_back: 0 }

  return (
    <div className="page-wrapper">
      <PageHeader
        title="HOD Eligibility Approval"
        subtitle="Review and finalise student eligibility submissions for your department"
      />

      {/* Stats */}
      <div className="stats-row" style={{ marginBottom: 20 }}>
        <StatCard label="Total Submitted" value={D.total} />
        <StatCard label="Pending Approvals" value={D.pending} />
        <StatCard label="Approved" value={D.approved} />
        <StatCard label="Rejected" value={D.rejected} />
        <StatCard label="Year-Back" value={D.year_back} />
      </div>

      {/* Filters */}
      <div className="toolbar" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
        <label className="toolbar-search">
          <input
            value={filterSearch}
            onChange={e => setFilterSearch(e.target.value)}
            placeholder="Search USN / Name…"
            aria-label="Search"
          />
        </label>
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
        <input
          className="ds-input"
          style={{ width: 90 }}
          value={filterSection}
          onChange={e => setFilterSection(e.target.value)}
          placeholder="Section"
          aria-label="Filter by section"
        />
        <select
          className="ds-select sm"
          value={filterStatus}
          onChange={e => setFilterStatus(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="All">All Statuses</option>
          <option value="Pending">Pending</option>
          <option value="Approved">Approved</option>
          <option value="Rejected">Rejected</option>
          <option value="Returned">Returned</option>
        </select>
        <select
          className="ds-select sm"
          value={filterCategory}
          onChange={e => setFilterCategory(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="All">All Categories</option>
          <option value="Eligible">Eligible</option>
          <option value="Not Eligible">Not Eligible</option>
          <option value="Year-Back">Year-Back</option>
        </select>
      </div>

      {/* Table */}
      <div className="content-panel">
        {loading ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)' }}>Loading…</div>
        ) : (
          <div className="table-wrap">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>USN</th>
                  <th>Student Name</th>
                  <th>Dept</th>
                  <th>Sem</th>
                  <th>Section</th>
                  <th>Proposed Category</th>
                  <th>Status</th>
                  <th>Submitted At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={9} style={{ textAlign: 'center', color: 'var(--muted)', padding: 24 }}>
                      No submissions found.
                    </td>
                  </tr>
                )}
                {filtered.map(row => (
                  <>
                    <tr key={row.submission_id}>
                      <td>{row.usn}</td>
                      <td>
                        {row.full_name}
                        {row.is_year_back && (
                          <span className="badge badge-info" style={{ marginLeft: 6, fontSize: 11 }}>
                            Year-Back
                          </span>
                        )}
                      </td>
                      <td>—</td>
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
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleDetail(row.submission_id)}
                        >
                          {selectedId === row.submission_id ? 'Hide' : 'Details'}
                        </Button>
                        {row.approval_status === 'Pending' && (
                          <>
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => openAction('approve', row.submission_id)}
                            >
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              className="btn-danger-sm"
                              onClick={() => openAction('reject', row.submission_id)}
                            >
                              Reject
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => openAction('return', row.submission_id)}
                            >
                              Return
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                    {selectedId === row.submission_id && (
                      <tr key={`detail-${row.submission_id}`}>
                        <td
                          colSpan={9}
                          style={{ background: 'var(--bg, #f8fafc)', padding: '12px 20px' }}
                        >
                          {detailLoading ? (
                            <span style={{ color: 'var(--muted)', fontSize: 13 }}>
                              Loading details…
                            </span>
                          ) : selectedDetail ? (
                            <HODDetailPanel
                              detail={selectedDetail}
                              onAction={openAction}
                            />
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

      {/* Action Modal */}
      {actionModal && (
        <div className="ds-modal-backdrop" onMouseDown={() => !actionSaving && setActionModal(null)}>
          <div
            className="ds-modal"
            style={{ width: 'min(480px, 95vw)' }}
            onMouseDown={e => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="ds-modal-header">
              <span className="ds-modal-title">
                {actionModal.type === 'approve'
                  ? 'Approve Submission'
                  : actionModal.type === 'reject'
                  ? 'Reject Submission'
                  : 'Return for Correction'}
              </span>
              {!actionSaving && (
                <button
                  className="ds-modal-close"
                  onClick={() => setActionModal(null)}
                  aria-label="Close"
                >
                  ×
                </button>
              )}
            </div>

            <div className="ds-modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {actionModal.type === 'approve' && (
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                  Final Eligibility Category *
                  <select
                    className="ds-select"
                    value={actionFinalCategory}
                    onChange={e => setActionFinalCategory(e.target.value)}
                  >
                    <option value="Eligible">Eligible</option>
                    <option value="Not Eligible">Not Eligible</option>
                    <option value="Year-Back">Year-Back</option>
                  </select>
                </label>
              )}
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
                {actionModal.type === 'approve' ? 'Remarks (optional)' : 'Remarks *'}
                <textarea
                  style={{
                    padding: '8px 10px',
                    borderRadius: 6,
                    border: '1px solid var(--border)',
                    fontSize: 13,
                    minHeight: 80,
                    resize: 'vertical',
                    fontFamily: 'inherit',
                  }}
                  value={actionRemarks}
                  onChange={e => setActionRemarks(e.target.value)}
                  placeholder={
                    actionModal.type === 'approve'
                      ? 'Optional remarks…'
                      : 'Provide reason / correction notes…'
                  }
                />
              </label>
            </div>

            <div className="ds-modal-footer">
              <Button
                variant="secondary"
                onClick={() => setActionModal(null)}
                disabled={actionSaving}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={confirmAction}
                disabled={actionSaving}
              >
                {actionSaving ? 'Saving…' : 'Confirm'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <Toast message={toast} />
    </div>
  )
}

/* ── Detail panel rendered inside expanded table row ───────────────────── */
function HODDetailPanel({
  detail,
  onAction,
}: {
  detail: SubmissionDetail
  onAction: (type: ActionType, id: number) => void
}) {
  return (
    <div style={{ fontSize: 13 }}>
      {/* Student info grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))',
          gap: '8px 16px',
          marginBottom: 14,
        }}
      >
        <span><strong>USN:</strong> {detail.usn}</span>
        <span><strong>Name:</strong> {detail.full_name}</span>
        <span><strong>Email:</strong> {detail.email}</span>
        <span><strong>Dept:</strong> {detail.dept_code}</span>
        <span><strong>Semester:</strong> {detail.semester}</span>
        <span><strong>Section:</strong> {detail.section}</span>
        <span>
          <strong>Proposed:</strong>{' '}
          <StatusBadge status={detail.proposed_category} />
        </span>
        <span>
          <strong>Status:</strong>{' '}
          <StatusBadge status={detail.approval_status} />
        </span>
        <span>
          <strong>Submitted:</strong>{' '}
          {detail.submitted_at ? new Date(detail.submitted_at).toLocaleString() : '—'}
        </span>
        {detail.hod_remarks && (
          <span style={{ gridColumn: '1 / -1' }}>
            <strong>HOD Remarks:</strong> {detail.hod_remarks}
          </span>
        )}
      </div>

      {/* Subject table */}
      {detail.subjects.length > 0 && (
        <div className="table-wrap" style={{ marginBottom: 14 }}>
          <table className="ds-table" style={{ fontSize: 12 }}>
            <thead>
              <tr>
                <th>Code</th>
                <th>Subject</th>
                <th>IA Marks</th>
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

      {/* Quick action buttons */}
      {detail.approval_status === 'Pending' && (
        <div style={{ display: 'flex', gap: 8 }}>
          <Button
            variant="primary"
            size="sm"
            onClick={() => onAction('approve', detail.submission_id)}
          >
            Approve
          </Button>
          <Button
            size="sm"
            onClick={() => onAction('reject', detail.submission_id)}
          >
            Reject
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onAction('return', detail.submission_id)}
          >
            Return for Correction
          </Button>
        </div>
      )}
    </div>
  )
}

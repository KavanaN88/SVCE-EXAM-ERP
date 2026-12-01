/**
 * ReportsPage — per-department eligibility aggregates, live from PostgreSQL.
 */
import { useEffect, useState } from 'react'
import { PageHeader, StatCard, StatusBadge, Toast, useToast } from '../../components/ui'
import { getDepartmentReports, type DepartmentReportRow } from '../../services/eligibilityService'

export function ReportsPage() {
  const [rows, setRows] = useState<DepartmentReportRow[]>([])
  const [loading, setLoading] = useState(true)
  const { message: toast, show: showToast } = useToast()

  useEffect(() => {
    let cancelled = false
    getDepartmentReports()
      .then(r => { if (!cancelled) setRows(r) })
      .catch(() => showToast('Could not load the eligibility report. Please try again.'))
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [showToast])

  const totals = rows.reduce(
    (acc, r) => ({
      eligible:      acc.eligible + r.eligible,
      medicalReview: acc.medicalReview + r.medical_review,
      notEligible:   acc.notEligible + r.not_eligible,
      total:         acc.total + r.total,
    }),
    { eligible: 0, medicalReview: 0, notEligible: 0, total: 0 },
  )

  return (
    <div className="page-wrapper">
      <PageHeader
        title="Reports"
        subtitle="Department-wise eligibility aggregates (live from the database)"
      />

      <div className="stats-row">
        <StatCard label="Total Records" value={loading ? '…' : totals.total} />
        <StatCard label="Eligible" value={loading ? '…' : totals.eligible} sub="ct + hod approved" />
        <StatCard label="Medical Review" value={loading ? '…' : totals.medicalReview} sub="pending clearance" />
        <StatCard label="Not Eligible" value={loading ? '…' : totals.notEligible} sub="rejected" />
      </div>

      <div className="content-panel" style={{ padding: 24 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 12 }}>
          Eligibility by Department
        </div>
        <div className="table-wrap">
          <table className="ds-table">
            <thead>
              <tr>
                <th>Department</th>
                <th className="th-right">Eligible</th>
                <th className="th-right">Medical Review</th>
                <th className="th-right">Not Eligible</th>
                <th className="th-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr><td colSpan={5} className="table-empty">Loading report…</td></tr>
              )}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={5} className="table-empty">No eligibility records found.</td></tr>
              )}
              {!loading && rows.map(r => (
                <tr key={r.dept_code}>
                  <td>
                    <strong>{r.dept_code}</strong>
                    <span style={{ color: 'var(--muted)', marginLeft: 8, fontSize: 12 }}>{r.dept_name}</span>
                  </td>
                  <td className="td-right"><StatusBadge status="Eligible" /> {r.eligible}</td>
                  <td className="td-right"><StatusBadge status="Medical Review" /> {r.medical_review}</td>
                  <td className="td-right"><StatusBadge status="Not Eligible" /> {r.not_eligible}</td>
                  <td className="td-right"><strong>{r.total}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Toast message={toast} />
    </div>
  )
}

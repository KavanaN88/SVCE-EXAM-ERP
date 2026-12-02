import './fees.css'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download } from 'lucide-react'
import {
  AcademicYearSelect,
  Button,
  ConfirmModal,
  PageHeader,
  Pagination,
  StatCard,
  StatusBadge,
  Toolbar,
  Toast,
  useToast,
} from '../../components/ui'
import {
  CalendarDialog,
  ExportDialog,
  FilterDialog,
} from './Overlays'
import { amount, emptyFilters, exportRecords, type Student } from './model'
import {
  getFeeRecords,
  sendFeeNotification,
} from '../../services/feesService'


/** Stat summary from the current records */
function useFeeStats(records: Student[]) {
  return useMemo(() => {
    const paid = records.filter(r => r.status === 'Paid')
    const pending = records.filter(r => r.status === 'Pending')
    const overdue = records.filter(r => r.status === 'Overdue')
    const toLakh = (n: number) => `₹${(n / 100_000).toFixed(2)}L`
    return {
      paidCount: paid.length,
      paidAmt: toLakh(paid.reduce((s, r) => s + amount(r.paid), 0)),
      pendingCount: pending.length,
      pendingBal: toLakh(pending.reduce((s, r) => s + amount(r.balance), 0)),
      overdueCount: overdue.length,
      overdueBal: toLakh(overdue.reduce((s, r) => s + amount(r.balance), 0)),
      total: records.length,
      totalFees: toLakh(records.reduce((s, r) => s + amount(r.fee), 0)),
    }
  }, [records])
}

export function FeesModule({ onNavigate: _onNavigate }: { onNavigate?: (m: string) => void }) {
  /* ── State ─────────────────────────────────────────────────────────────── */
  const [overlay, setOverlay] = useState<'filter' | 'sort' | 'export' | 'calendar' | 'reminder-confirm' | null>(null)
  const [reminder, setReminder] = useState<Student | null>(null)
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState({ ...emptyFilters })
  const [sort, setSort] = useState({ ...emptyFilters })
  const [date, setDate] = useState(new Date(2026, 10, 20))
  const [academicYear, setAcademicYear] = useState('2024–25')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [allRows, setAllRows] = useState<Student[]>([])
  const [loading, setLoading] = useState(false)
  const { message: toast, show: showToast } = useToast(4000)

  const notifyWrapRef = useRef<HTMLDivElement>(null)
  const [notifyOpen, setNotifyOpen] = useState(false)

  const close = useCallback(() => { setOverlay(null); setReminder(null) }, [])

  /* ── Fetch from backend ───────────────────────────────────────────────── */
  useEffect(() => {
    let cancelled = false

    async function loadFeeRecords() {
      setLoading(true)

      try {
        const data = await getFeeRecords(
          query,
          filters,
          sort,
          academicYear,
        )

        if (!cancelled) {
          setAllRows(data)
        }
      } catch (error) {
        console.error('Failed to load fee records:', error)

        if (!cancelled) {
          setAllRows([])
          showToast('Unable to load fee records. Check the backend and database.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadFeeRecords()

    return () => {
      cancelled = true
    }
  }, [query, filters, sort, academicYear])


  /* Reset page when filters change */
  useEffect(() => {
    setPage(1)
    setSelected(new Set())
  }, [query, filters, sort, academicYear])

  /* Close notify dropdown on outside click */
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (!notifyWrapRef.current?.contains(e.target as Node)) setNotifyOpen(false)
    }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])

  /* ── Derived data ──────────────────────────────────────────────────────── */
  const stats = useFeeStats(allRows)

  const PAGE_SIZE = 10
  const pageRows = useMemo(() => allRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [allRows, page])

  const selectedStudents = allRows.filter(r => selected.has(r.usn))
  const handleSelectedNotification = async (
    type: 'student' | 'classteacher' | 'all',
  ) => {
    const targets =
      type === 'all'
        ? allRows.filter(row => row.status !== 'Paid')
        : selectedStudents.filter(row => row.status !== 'Paid')

    if (!targets.length) {
      showToast('No unpaid students to notify.')
      return
    }

    try {
      await sendFeeNotification(
        targets.map(row => row.usn),
        type,
      )

      showToast(`Notification request sent for ${targets.length} student(s).`)
      setNotifyOpen(false)
    } catch (error) {
      console.error(error)
      showToast('Could not send notification request.')
    }
  }

  const handleIndividualReminder = async () => {
    if (!reminder) return

    try {
      await sendFeeNotification([reminder.usn], 'student')
      showToast(`Notification request sent for ${reminder.name}.`)
    } catch (error) {
      console.error(error)
      showToast('Could not send notification request.')
    } finally {
      setReminder(null)
      setOverlay(null)
    }
  }

  const allOnPageSelected = pageRows.length > 0 && pageRows.every(r => selected.has(r.usn))

  /* ── Selection helpers ─────────────────────────────────────────────────── */
  const toggleRow = (usn: string) =>
    setSelected(s => { const n = new Set(s); n.has(usn) ? n.delete(usn) : n.add(usn); return n })

  const togglePage = (checked: boolean) =>
    setSelected(s => {
      const n = new Set(s)
      pageRows.forEach(r => checked ? n.add(r.usn) : n.delete(r.usn))
      return n
    })

  /* ── Page header right slot ────────────────────────────────────────────── */
  const dateStr = date.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })

  /* ── Render ────────────────────────────────────────────────────────────── */
  return (
    <div className="page-wrapper">

      {/* Page header */}
      <PageHeader
        title="Fee Payment Details"
        subtitle="View fee payment status and outstanding dues for your students."
        right={
          <>
            <span className="page-header-date">{dateStr}</span>
            <AcademicYearSelect value={academicYear} onChange={setAcademicYear} />
            <Button variant="secondary" size="sm" onClick={() => setOverlay('calendar')}>
              Change Date
            </Button>
          </>
        }
      />

      {/* Stat cards */}
      <div className="stats-row">
        <StatCard label="Paid" value={stats.paidCount} sub={`${stats.paidAmt} collected`} />
        <StatCard label="Pending" value={stats.pendingCount} sub={`${stats.pendingBal} balance`} />
        <StatCard label="Overdue" value={stats.overdueCount} sub={`${stats.overdueBal} overdue`} />
        <StatCard label="Total Students" value={stats.total} sub={`${stats.totalFees} total fees`} />
      </div>

      {/* Main table card */}
      <section className="content-panel" aria-label="Student Fee Records">

        {/* Panel header */}
        <div className="panel-header">
          <span className="panel-title">Student Fee Records</span>
          <div className="panel-actions">
            {/* Notify selected */}
            {selected.size > 0 && (
              <div ref={notifyWrapRef} style={{ position: 'relative' }}>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setNotifyOpen(v => !v)}
                >
                  Notify selected ({selected.size})
                </Button>
                {notifyOpen && (
                  <div className="fees-notify-menu" role="menu">
                    {[
                      { label: 'Notify Students', type: 'student' as const },
                      { label: 'Notify Class Teachers', type: 'classteacher' as const },
                      { label: 'Notify All Unpaid Students', type: 'all' as const },
                    ].map(item => (
                      <button
                        key={item.type}
                        role="menuitem"
                        onClick={() => handleSelectedNotification(item.type)}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <Button variant="secondary" size="sm" onClick={() => setOverlay('filter')}>
              Filter{Object.values(filters).some(Boolean) ? ' ●' : ''}
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setOverlay('sort')}>
              Sort
            </Button>
            <Button variant="icon" size="sm" onClick={() => setOverlay('export')} title="Export records">
              <Download size={15} />
            </Button>
          </div>
        </div>

        {/* Search toolbar */}
        <Toolbar
          search={query}
          onSearch={v => { setQuery(v); setPage(1) }}
          searchPlaceholder="Search by USN, name, or status…"
        />

        {/* Table */}
        <div className="table-wrap">
          <table className="ds-table" aria-label="Student fee records">
            <thead>
              <tr>
                <th style={{ width: 40 }}>
                  <input
                    type="checkbox"
                    aria-label="Select all on page"
                    checked={allOnPageSelected}
                    onChange={e => togglePage(e.target.checked)}
                  />
                </th>
                <th>USN</th>
                <th>Student Name</th>
                <th>Sem</th>
                <th>Sec</th>
                <th className="th-right">Fee Amount</th>
                <th className="th-right">Paid</th>
                <th className="th-right">Balance</th>
                <th>Status</th>
                <th style={{ width: 80 }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={10} className="table-empty">Loading records…</td>
                </tr>
              )}
              {!loading && pageRows.map(row => {
                const bal = amount(row.balance)
                return (
                  <tr key={row.usn}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selected.has(row.usn)}
                        onChange={() => toggleRow(row.usn)}
                        aria-label={`Select ${row.name}`}
                      />
                    </td>
                    <td style={{ fontFamily: 'monospace', fontSize: 13 }}>{row.usn}</td>
                    <td>{row.name}</td>
                    <td>{row.sem}</td>
                    <td>{row.sec}</td>
                    <td className="td-right td-currency">{row.fee}</td>
                    <td className="td-right td-currency">{row.paid}</td>
                    <td className={`td-right td-currency${bal > 0 ? ' td-balance-nonzero' : ''}`}>
                      {row.balance}
                    </td>
                    <td><StatusBadge status={row.status} /></td>
                    <td>
                      {row.notify && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => { setReminder(row); setOverlay('reminder-confirm') }}
                        >
                          Notify
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              })}
              {!loading && !pageRows.length && (
                <tr>
                  <td colSpan={10} className="table-empty">No matching student records.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <Pagination page={page} pageSize={PAGE_SIZE} total={allRows.length} onChange={setPage} />
      </section>

      {/* Overlays */}
      {overlay === 'filter' && (
        <FilterDialog kind="filter" initial={filters} onApply={v => { setFilters(v); close() }} onClose={close} />
      )}
      {overlay === 'sort' && (
        <FilterDialog kind="sort" initial={sort} onApply={v => { setSort(v); close() }} onClose={close} />
      )}
      {overlay === 'calendar' && (
        <CalendarDialog selected={date} onSelect={v => { setDate(v); close() }} onClose={close} />
      )}
      {overlay === 'export' && (
        <ExportDialog
          onClose={close}
          onExport={fmt => {
            exportRecords(allRows, fmt)
              .then(() => { close(); showToast('Export complete.') })
              .catch(() => showToast('Export failed. Please try again.'))
          }}
        />
      )}
      {overlay === 'reminder-confirm' && reminder && (
        <ConfirmModal
          title="Send Fee Reminder"
          message={`Send a fee reminder to ${reminder.name} (${reminder.usn})? Balance: ${reminder.balance}.`}
          confirmLabel="Send Reminder"
          onConfirm={handleIndividualReminder}
          onClose={() => { setReminder(null); setOverlay(null) }}
        />
      )}

      <Toast message={toast} />
    </div>
  )
}

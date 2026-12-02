/**
 * Shared design-system components.
 * Import from here on every page — do not create one-off duplicates.
 */
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react'

/* ════════════════════════════════════════════════════════════════════════════
   StatusBadge
   ════════════════════════════════════════════════════════════════════════════ */
type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

const BADGE_MAP: Record<string, BadgeVariant> = {
  // Fees
  Paid:    'success',
  Pending: 'warning',
  Overdue: 'danger',
  // Hall Ticket
  Ready:                 'success',
  Generated:             'info',
  'Pending Verification':'neutral',
  // Eligibility
  Eligible:        'success',
  'Not Eligible':  'danger',
  // Workflow statuses
  Draft:     'neutral',
  Approved:  'success',
  Rejected:  'danger',
  Returned:  'warning',
  'Year-Back': 'info',
}

export function StatusBadge({ status }: { status: string }) {
  const variant = BADGE_MAP[status] ?? 'neutral'
  return <span className={`badge badge-${variant}`}>{status}</span>
}

/* ════════════════════════════════════════════════════════════════════════════
   PageHeader
   ════════════════════════════════════════════════════════════════════════════ */
export function PageHeader({
  title,
  subtitle,
  right,
}: {
  title: string
  subtitle?: string
  right?: ReactNode
}) {
  return (
    <div className="page-header">
      <div className="page-header-left">
        <div className="page-header-accent" aria-hidden="true" />
        <div>
          <h1 className="page-header-title">{title}</h1>
          {subtitle && <p className="page-header-subtitle">{subtitle}</p>}
        </div>
      </div>
      {right && <div className="page-header-right">{right}</div>}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   AcademicYearSelect
   ════════════════════════════════════════════════════════════════════════════ */
const YEARS = ['2023–24', '2024–25', '2025–26', '2026–27']

export function AcademicYearSelect({
  value,
  onChange,
}: {
  value: string
  onChange?: (v: string) => void
}) {
  return (
    <div className="page-header-year-select">
      <span>Academic Year</span>
      <select
        className="ds-select sm"
        value={value}
        onChange={e => onChange?.(e.target.value)}
        aria-label="Academic year"
      >
        {YEARS.map(y => <option key={y}>{y}</option>)}
      </select>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   StatCard
   ════════════════════════════════════════════════════════════════════════════ */
export function StatCard({
  label,
  value,
  sub,
}: {
  label: string
  value: string | number
  sub?: string
}) {
  const display = typeof value === 'number' ? value.toLocaleString() : value
  return (
    <div className="stat-card">
      <span className="stat-card-label">{label}</span>
      <span className="stat-card-value">{display}</span>
      {sub && <span className="stat-card-sub">{sub}</span>}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Button
   ════════════════════════════════════════════════════════════════════════════ */
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'icon'
type ButtonSize = 'md' | 'sm'

export function Button({
  variant = 'secondary',
  size = 'md',
  children,
  disabled,
  onClick,
  title,
  type = 'button',
  className = '',
}: {
  variant?: ButtonVariant
  size?: ButtonSize
  children: ReactNode
  disabled?: boolean
  onClick?: () => void
  title?: string
  type?: 'button' | 'submit' | 'reset'
  className?: string
}) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} btn-${size} ${className}`}
      disabled={disabled}
      onClick={onClick}
      title={title}
    >
      {children}
    </button>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Toolbar  (search + right-side actions slot)
   ════════════════════════════════════════════════════════════════════════════ */
export function Toolbar({
  search,
  onSearch,
  searchPlaceholder = 'Search…',
  children,
}: {
  search: string
  onSearch: (v: string) => void
  searchPlaceholder?: string
  children?: ReactNode
}) {
  return (
    <div className="toolbar">
      <label className="toolbar-search">
        <Search size={15} />
        <input
          value={search}
          onChange={e => onSearch(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
        />
        {search && (
          <button onClick={() => onSearch('')} aria-label="Clear search" style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', color: 'var(--muted)' }}>
            <X size={14} />
          </button>
        )}
      </label>
      <div className="toolbar-spacer" />
      {children}
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Pagination
   ════════════════════════════════════════════════════════════════════════════ */
export function Pagination({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number
  pageSize: number
  total: number
  onChange: (p: number) => void
}) {
  const pages   = Math.max(1, Math.ceil(total / pageSize))
  const from    = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to      = Math.min(page * pageSize, total)

  const nums = Array.from(
    new Set([1, 2, page - 1, page, page + 1, pages - 1, pages]),
  ).filter(n => n >= 1 && n <= pages).sort((a, b) => a - b)

  return (
    <div className="pagination-bar">
      <span className="pagination-info">
        {total === 0 ? 'No results' : `Showing ${from.toLocaleString()}–${to.toLocaleString()} of ${total.toLocaleString()}`}
      </span>
      <div className="pagination-controls">
        <button
          onClick={() => onChange(page - 1)}
          disabled={page === 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} />
        </button>
        {nums.map((n, idx) => (
          <span key={n} style={{ display: 'contents' }}>
            {idx > 0 && n - nums[idx - 1] > 1 && <i>…</i>}
            <button
              className={n === page ? 'active' : ''}
              onClick={() => onChange(n)}
              aria-current={n === page ? 'page' : undefined}
            >
              {n}
            </button>
          </span>
        ))}
        <button
          onClick={() => onChange(page + 1)}
          disabled={page === pages}
          aria-label="Next page"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   ConfirmModal
   ════════════════════════════════════════════════════════════════════════════ */
export function ConfirmModal({
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onClose,
}: {
  title: string
  message: string
  confirmLabel?: string
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <div className="ds-modal-backdrop" onMouseDown={onClose}>
      <div
        className="ds-modal"
        style={{ width: 'min(420px, 94vw)' }}
        onMouseDown={e => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
      >
        <div className="ds-modal-header">
          <span className="ds-modal-title" id="confirm-title">{title}</span>
          <button className="ds-modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="ds-modal-body">
          <p style={{ fontSize: 14, color: 'var(--muted)', lineHeight: 1.6 }}>{message}</p>
        </div>
        <div className="ds-modal-footer">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════════════════════════════════════════
   Toast  (renders itself — just call useState in the parent)
   ════════════════════════════════════════════════════════════════════════════ */
export function Toast({ message }: { message: string }) {
  if (!message) return null
  return <div className="ds-toast" role="status">{message}</div>
}


/* ════════════════════════════════════════════════════════════════════════════
   useToast helper hook
   ════════════════════════════════════════════════════════════════════════════ */
export function useToast(durationMs = 3000) {
  const [message, setMessage] = useState('')
  const timerRef = useRef<number | null>(null)

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  useEffect(() => clearTimer, [])

  const show = (msg: string) => {
    clearTimer()
    setMessage(msg)
    timerRef.current = window.setTimeout(() => {
      setMessage('')
      timerRef.current = null
    }, durationMs)
  }

  return { message, show }
}



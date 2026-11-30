import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  ChevronDown,
  Grid2X2,
  IndianRupee,
  LogOut,
  MoreHorizontal,
  Search,
  Settings,
  Ticket,
  User,
} from 'lucide-react'
import {
  getNotifications,
  markNotificationRead,
  type Notification,
} from '../services/dashboardService'
import './shell.css'

/* ── Types ───────────────────────────────────────────────────────────────── */
interface NavItem {
  label: string
  path: string
  icon: React.ReactNode
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard',   path: '/dashboard',   icon: <Grid2X2 size={20} /> },
  { label: 'Fees',        path: '/fees',         icon: <IndianRupee size={20} /> },
  { label: 'Data',        path: '/data',         icon: <BarChart3 size={20} /> },
  { label: 'Hall Ticket', path: '/hall-ticket',  icon: <Ticket size={20} /> },
]

/* ── Shell ───────────────────────────────────────────────────────────────── */
export function AppShell() {
  const navigate = useNavigate()
  const location = useLocation()

  const [notifOpen, setNotifOpen]     = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [moreOpen, setMoreOpen]       = useState(false)
  const [logoutOpen, setLogoutOpen]   = useState(false)
  const [toast, setToast]             = useState('')
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [searchQuery, setSearchQuery] = useState('')

  const notifRef   = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)
  const moreRef    = useRef<HTMLDivElement>(null)

  /* Load real notifications from backend */
  useEffect(() => {
    getNotifications().then(setNotifications).catch(() => {})
  }, [])

  /* Close dropdowns on outside click */
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (!notifRef.current?.contains(e.target as Node))   setNotifOpen(false)
      if (!profileRef.current?.contains(e.target as Node)) setProfileOpen(false)
      if (!moreRef.current?.contains(e.target as Node))    setMoreOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  /* Auto-dismiss toast */
  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(''), 2800)
    return () => window.clearTimeout(t)
  }, [toast])

  const closeAll = () => {
    setNotifOpen(false)
    setProfileOpen(false)
    setMoreOpen(false)
  }

  const activePath = location.pathname

  return (
    <div className="shell-wrapper">
      {/* ── Top bar ──────────────────────────────────────────────────────── */}
      <header className="shell-topbar">
        {/* Brand */}
        <div className="shell-brand">
          <img src="/college-logo.svg" alt="SVCE crest" />
          <div className="shell-brand-copy">
            <strong>Sri Venkateshwara College of Engineering</strong>
            <span>An Autonomous Institution, Affiliated to Anna University, Chennai</span>
          </div>
        </div>

        {/* Search */}
        <label className="shell-search">
          <Search size={16} />
          <input
            aria-label="Search"
            placeholder="Search USN / name…"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && searchQuery.trim()) {
                navigate(`/data?search=${encodeURIComponent(searchQuery.trim())}`)
                setSearchQuery('')
              }
            }}
          />
          <kbd>⌘ K</kbd>
        </label>

        {/* Actions */}
        <div className="shell-header-actions">
          {/* Notifications */}
          <div ref={notifRef} style={{ position: 'relative' }}>
            <button
              className="shell-icon-btn"
              aria-label="Notifications"
              onClick={() => { setNotifOpen(v => !v); setProfileOpen(false) }}
            >
              <Bell size={20} />
              {notifications.length > 0 && <span className="shell-notif-dot" />}
            </button>

            {notifOpen && (
              <div className="shell-dropdown" style={{ width: 320 }}>
                <div className="shell-dropdown-title">
                  <span>Notifications</span>
                  <button onClick={() => setNotifOpen(false)}>✕</button>
                </div>
                {notifications.length === 0 && (
                  <div className="shell-notif-item">
                    <span className="shell-notif-text">No new notifications</span>
                  </div>
                )}
                {notifications.slice(0, 5).map(n => (
                  <div key={n.id} className="shell-notif-item">
                    <span className="shell-notif-bar" />
                    <span className="shell-notif-text">{n.title}</span>
                    <button
                      style={{ marginLeft: 'auto', fontSize: 11, background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 6, padding: '2px 8px', cursor: 'pointer', flexShrink: 0 }}
                      onClick={() => {
                        markNotificationRead(n.id).catch(() => {})
                        setNotifications(cur => cur.filter(x => x.id !== n.id))
                        setNotifOpen(false)
                        const path = n.link_type === 'fee' ? '/fees'
                          : n.link_type === 'hallticket' ? '/hall-ticket'
                          : '/data'
                        navigate(path)
                      }}
                    >
                      View
                    </button>
                  </div>
                ))}
                <button className="shell-notif-viewall" onClick={() => setNotifOpen(false)}>
                  View All Notifications →
                </button>
              </div>
            )}
          </div>

          {/* Profile */}
          <div ref={profileRef} style={{ position: 'relative' }}>
            <button
              className="shell-profile-btn"
              aria-label="My profile"
              onClick={() => { setProfileOpen(v => !v); setNotifOpen(false) }}
            >
              <span className="shell-avatar">S</span>
              <span className="shell-profile-name">Sunil</span>
              <ChevronDown size={15} />
            </button>

            {profileOpen && (
              <div className="shell-dropdown shell-profile-panel">
                <div className="shell-profile-summary">
                  <span className="shell-avatar" style={{ width: 42, height: 42, fontSize: 14 }}>S</span>
                  <div className="shell-profile-summary-copy">
                    <strong>Sunil</strong>
                    <small>sunil@svce.ac.in</small>
                    <small>Controller of Examinations (COE)</small>
                  </div>
                </div>
                <button
                  className="shell-profile-menu-item"
                  onClick={() => { closeAll(); setToast('Profile information — contact administrator to edit.') }}
                >
                  <User size={16} /> My Profile
                </button>
                <button
                  className="shell-profile-menu-item"
                  onClick={() => { closeAll(); setToast('Settings coming soon.') }}
                >
                  <Settings size={16} /> Settings
                </button>
                <button
                  className="shell-profile-menu-item danger"
                  onClick={() => { closeAll(); setLogoutOpen(true) }}
                >
                  <LogOut size={16} /> Log Out
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Page content ─────────────────────────────────────────────────── */}
      <div className="shell-outlet">
        <Outlet />
      </div>

      {/* ── Bottom navigation ────────────────────────────────────────────── */}
      <nav className="shell-bottom-nav" aria-label="Primary navigation">
        {NAV_ITEMS.map(({ label, path, icon }) => (
          <button
            key={path}
            className={`shell-nav-btn${activePath.startsWith(path) ? ' active' : ''}`}
            onClick={() => { navigate(path); closeAll() }}
          >
            {icon}
            <span>{label}</span>
          </button>
        ))}

        {/* More */}
        <div ref={moreRef} style={{ position: 'relative' }}>
          <button
            className={`shell-nav-btn${moreOpen ? ' active' : ''}`}
            style={{ width: '100%', height: '100%' }}
            onClick={() => setMoreOpen(v => !v)}
          >
            <MoreHorizontal size={20} />
            <span>More</span>
          </button>
          {moreOpen && (
            <div className="shell-more-menu">
              {['Reports', 'Settings', 'Help & Support'].map(item => (
                <button
                  key={item}
                  onClick={() => { setMoreOpen(false); setToast(`${item} — coming soon.`) }}
                >
                  {item}
                </button>
              ))}
            </div>
          )}
        </div>
      </nav>

      {/* ── Logout confirmation ───────────────────────────────────────────── */}
      {logoutOpen && (
        <div className="shell-modal-backdrop" onMouseDown={() => setLogoutOpen(false)}>
          <div
            className="shell-logout-dialog"
            onMouseDown={e => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-title"
          >
            <button className="shell-dialog-close" aria-label="Close" onClick={() => setLogoutOpen(false)}>×</button>
            <h3 id="logout-title">Confirm Logout</h3>
            <p>Are you sure you want to log out?</p>
            <div className="shell-dialog-actions">
              <button className="shell-btn-cancel" onClick={() => setLogoutOpen(false)}>Cancel</button>
              <button
                className="shell-btn-logout"
                onClick={() => { setLogoutOpen(false); setToast('You have been logged out.') }}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Toast ────────────────────────────────────────────────────────── */}
      {toast && <div className="shell-toast" role="status">{toast}</div>}
    </div>
  )
}

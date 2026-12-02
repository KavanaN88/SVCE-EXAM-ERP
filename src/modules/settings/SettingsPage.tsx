/**
 * SettingsPage — per-user application settings (Academic Year, notifications,
 * theme), persisted to PostgreSQL via PUT /settings.
 */
import { useEffect, useState } from 'react'
import { AcademicYearSelect, Button, PageHeader, Toast, useToast } from '../../components/ui'
import { getSettings, updateSettings } from '../../services/userService'

/** Backend stores years with a hyphen ("2024-25"); the UI select uses an en-dash. */
const toDisplay = (y: string) => y.replace('-', '\u2013')
const toStorage = (y: string) => y.replace('\u2013', '-')

export function SettingsPage() {
  const [academicYear, setAcademicYear] = useState('2024\u201325')
  const [notifications, setNotifications] = useState(true)
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [yearError, setYearError] = useState('')
  const { message: toast, show: showToast } = useToast()

  const applyTheme = (value: 'light' | 'dark') => {
    document.documentElement.dataset.theme = value
  }

  useEffect(() => {
    getSettings()
      .then(s => {
        setAcademicYear(toDisplay(s.academic_year))
        setNotifications(s.notifications_enabled)
        setTheme(s.theme)
        applyTheme(s.theme)
      })
      .catch(() => showToast('Could not load settings. Please try again.'))
      .finally(() => setLoading(false))
  }, [showToast])

  const handleThemeChange = (value: 'light' | 'dark') => {
    setTheme(value)
    applyTheme(value)
  }

  const handleSave = async () => {
    const year = toStorage(academicYear)
    if (!/^\d{4}-\d{2}$/.test(year)) {
      setYearError('Select a valid academic year (YYYY-YY).')
      return
    }
    setYearError('')

    setSaving(true)
    try {
      const saved = await updateSettings({
        academic_year: year,
        notifications_enabled: notifications,
        theme,
      })
      setAcademicYear(toDisplay(saved.academic_year))
      setNotifications(saved.notifications_enabled)
      setTheme(saved.theme)
      applyTheme(saved.theme)
      showToast('Settings saved successfully.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      showToast(
        msg.includes('400')
          ? 'Invalid settings value — please check the form.'
          : 'Could not save settings. Please try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-wrapper">
      <PageHeader
        title="Settings"
        subtitle="View and update your application settings"
        right={
          <Button variant="primary" onClick={handleSave} disabled={loading || saving}>
            {saving ? 'Saving…' : 'Save Settings'}
          </Button>
        }
      />
      <div className="content-panel" style={{ padding: 24 }}>
        {loading && <p style={{ color: 'var(--muted)', fontSize: 14 }}>Loading settings…</p>}

        {!loading && (
          <>
            <div style={{ marginBottom: 24 }}>
              <AcademicYearSelect value={academicYear} onChange={v => setAcademicYear(v)} />
              {yearError && <div style={{ color: 'var(--status-danger-text)', fontSize: 11, marginTop: 6 }}>{yearError}</div>}
            </div>

            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 }}>Notifications</div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={notifications}
                  onChange={e => setNotifications(e.target.checked)}
                  disabled={saving}
                />
                Enable in-app notifications for fee, eligibility and hall-ticket updates
              </label>
            </div>

            <div style={{ marginBottom: 8 }}>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 }}>Theme</div>
              <select
                className="ds-select sm"
                style={{ minWidth: 200 }}
                value={theme}
                onChange={e => handleThemeChange(e.target.value as 'light' | 'dark')}
                disabled={saving}
                aria-label="Theme"
              >
                <option value="light">Light (default)</option>
                <option value="dark">Dark</option>
              </select>
            </div>
          </>
        )}
      </div>

      <Toast message={toast} />
    </div>
  )
}

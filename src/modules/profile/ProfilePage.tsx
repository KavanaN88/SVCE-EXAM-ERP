/**
 * ProfilePage — view and manage the signed-in user's profile.
 * Read-only: role, department, code. Editable: name, email (PUT /auth/profile).
 */
import { useEffect, useState } from 'react'
import { PageHeader, Button, Toast, useToast } from '../../components/ui'
import { getProfile, updateProfile, type Profile } from '../../services/userService'
import { getSession, setSession } from '../../services/auth'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function roleLabel(role: string): string {
  const labels: Record<string, string> = {
    Principal: 'Principal',
    ExamCell:  'Exam Cell Officer',
    faculty:   'Faculty',
    hod:       'Head of Department',
  }
  return labels[role] ?? role
}

export function ProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [name, setName]       = useState('')
  const [email, setEmail]    = useState('')
  const [nameError, setNameError]     = useState('')
  const [emailError, setEmailError]   = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving]  = useState(false)
  const { message: toast, show: showToast } = useToast()

  useEffect(() => {
    getProfile()
      .then(p => {
        setProfile(p)
        setName(p.name)
        setEmail(p.email)
      })
      .catch(() => showToast('Could not load profile. Please try again.'))
      .finally(() => setLoading(false))
  }, [showToast])

  const validate = (): boolean => {
    let ok = true
    const n = name.trim()
    if (n.length < 3) { setNameError('Name must be at least 3 characters.'); ok = false }
    else setNameError('')
    if (!EMAIL_RE.test(email.trim())) { setEmailError('Enter a valid email address.'); ok = false }
    else setEmailError('')
    return ok
  }

  const handleSave = async () => {
    if (!validate()) return
    setSaving(true)
    try {
      const updated = await updateProfile({ name: name.trim(), email: email.trim() })
      setProfile(updated)
      setName(updated.name)
      setEmail(updated.email)
      /* keep the stored session user in sync so the shell header refreshes */
      const session = getSession()
      if (session) {
        setSession({ ...session, user: { ...session.user, name: updated.name, email: updated.email } })
      }
      showToast('Profile saved successfully.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      showToast(
        msg.includes('409')
          ? 'Email already in use by another account.'
          : msg.includes('400')
            ? 'Please check the name and email values.'
            : 'Could not save profile. Please try again.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page-wrapper">
      <PageHeader
        title="My Profile"
        subtitle="View and manage your account information"
        right={
          <Button variant="primary" onClick={handleSave} disabled={loading || saving}>
            {saving ? 'Saving…' : 'Save Changes'}
          </Button>
        }
      />

      <div className="content-panel" style={{ padding: 24 }}>
        {loading && <p style={{ color: 'var(--muted)', fontSize: 14 }}>Loading profile…</p>}

        {profile && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 24 }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 }}>Role</div>
                <div style={{ fontSize: 14 }}>{roleLabel(profile.role)}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 }}>Department</div>
                <div style={{ fontSize: 14 }}>{profile.department || '—'}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 }}>Code</div>
                <div style={{ fontSize: 14 }}>{profile.code || '—'}</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 20 }}>
              <label>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 }}>Full Name</div>
                <input
                  className="ds-select sm"
                  style={{ width: '100%', paddingLeft: 12 }}
                  value={name}
                  onChange={e => setName(e.target.value)}
                  disabled={saving}
                  placeholder="Full name"
                />
                {nameError && <div style={{ color: 'var(--status-danger-text)', fontSize: 11, marginTop: 6 }}>{nameError}</div>}
              </label>

              <label>
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 }}>Email</div>
                <input
                  className="ds-select sm"
                  style={{ width: '100%', paddingLeft: 12 }}
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  disabled={saving}
                  placeholder="name@svce.edu"
                />
                {emailError && <div style={{ color: 'var(--status-danger-text)', fontSize: 11, marginTop: 6 }}>{emailError}</div>}
              </label>
            </div>
          </>
        )}
      </div>

      <Toast message={toast} />
    </div>
  )
}

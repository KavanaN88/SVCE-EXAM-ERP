import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { login } from '../../services/auth'
import './login.css'

/**
 * LoginPage — email/code + password sign-in.
 * Demo backend accepts any password for seeded users.
 */
export function LoginPage() {
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [busy, setBusy]        = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')

    const user = username.trim()
    if (!user) { setError('Username is required (email or code).'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(user) && !/^[A-Za-z0-9-]+$/.test(user)) {
      setError('Username must be an email address or a staff/student code.')
      return
    }
    if (!password) { setError('Password is required.'); return }

    setBusy(true)
    try {
      await login(user, password)
      navigate('/dashboard')
    } catch (err) {
      setError(
        err instanceof Error && err.message === 'Invalid credentials'
          ? 'Invalid credentials — check your username and password.'
          : 'Login failed. Please try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-brand">
          <img src="/college-logo.svg" alt="SVCE crest" />
          <div>
            <strong>Sri Venkateshwara College of Engineering</strong>
            <span>An Autonomous Institution, Affiliated to Anna University, Bengaluru</span>
          </div>
        </div>

        <h1>Sign in to the Examination Portal</h1>

        <form onSubmit={handleSubmit} noValidate>
          <label className="login-field">
            <span>Username</span>
            <input
              type="text"
              autoComplete="username"
              placeholder="e.g. principal@svce.edu"
              value={username}
              onChange={e => setUsername(e.target.value)}
              disabled={busy}
            />
          </label>

          <label className="login-field">
            <span>Password</span>
            <input
              type="password"
              autoComplete="current-password"
              placeholder="Your password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={busy}
            />
          </label>

          {error && <div className="login-error" role="alert">{error}</div>}

          <button className="login-submit" type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div className="login-hint">
          Demo accounts accept any password — try <code>principal@svce.edu</code>.
        </div>
      </div>
    </div>
  )
}

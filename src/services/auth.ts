/**
 * auth.ts — session + authentication service.
 *
 * Sessions are stored in localStorage under 'svce_session' as { token, user }.
 * The backend keeps the authoritative session (in-memory token map); this
 * module just persists the token across page reloads.
 */
import { API_BASE } from './api'

export interface SessionUser {
  id: string
  name: string
  role: string
  email: string
  department?: string
}

export interface Session {
  token: string
  user: SessionUser
}

const STORAGE_KEY = 'svce_session'

export function setSession(session: Session): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Session
    return parsed?.token && parsed?.user ? parsed : null
  } catch {
    return null
  }
}

export function getToken(): string | null {
  return getSession()?.token ?? null
}

export function clearSession(): void {
  localStorage.removeItem(STORAGE_KEY)
}

/** POST /auth/login → { token, user }; throws Error('Invalid credentials') on 401. */
export async function login(username: string, password: string): Promise<Session> {
  const response = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  if (response.status === 401) throw new Error('Invalid credentials')
  if (!response.ok) {
    const text = await response.text().catch(() => response.statusText)
    throw new Error(`Login failed (${response.status}): ${text}`)
  }
  const data = (await response.json()) as Session
  setSession(data)
  return data
}

/** POST /auth/logout — best effort; always clears the local session. */
export async function logout(): Promise<void> {
  const token = getToken()
  clearSession()
  if (!token) return
  try {
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
  } catch {
    /* network failure — local session is already cleared */
  }
}

/** GET /auth/me — returns the session user, or null when the token is invalid. */
export async function me(): Promise<SessionUser | null> {
  const token = getToken()
  if (!token) return null
  const response = await fetch(`${API_BASE}/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!response.ok) return null
  return (await response.json()) as SessionUser
}

/**
 * api.ts — base fetch wrapper + environment configuration.
 *
 * Set VITE_API_BASE_URL in .env to switch from mock data to real backend APIs.
 * When VITE_API_BASE_URL is empty or absent, every service returns mock data.
 */

export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? ''

/** True when no backend URL is configured — services use mock data. */
export const USE_MOCKS = !API_BASE

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH'
  body?: unknown
  params?: Record<string, string | number | boolean | undefined>
}

/** Build a query string from a params object, omitting undefined values. */
function buildQS(params: Record<string, string | number | boolean | undefined>): string {
  const entries = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
  return entries.length ? `?${entries.join('&')}` : ''
}

/** Thin fetch wrapper — adds JSON headers, throws on non-2xx. */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, params } = options
  const qs  = params ? buildQS(params) : ''
  const url = `${API_BASE}${path}${qs}`

  // Attach the session token when present (backend /auth sessions).
  let auth: Record<string, string> = {}
  try {
    const token = JSON.parse(localStorage.getItem('svce_session') ?? 'null')?.token
    if (token) auth = { Authorization: `Bearer ${token}` }
  } catch { /* malformed stored session — proceed without header */ }

  const response = await fetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...auth,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (!response.ok) {
    const text = await response.text().catch(() => response.statusText)
    throw new Error(`API ${method} ${path} → ${response.status}: ${text}`)
  }

  // 204 No Content
  if (response.status === 204) return undefined as unknown as T

  return response.json() as Promise<T>
}

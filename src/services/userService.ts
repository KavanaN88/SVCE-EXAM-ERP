/**
 * userService.ts — profile + per-user settings API calls.
 * Auth token is attached automatically by apiFetch.
 */
import { apiFetch } from './api'

export interface Profile {
  id: string | number
  name: string
  email: string
  role: string
  department: string | null
  code: string
}

export interface UserSettings {
  academic_year: string
  notifications_enabled: boolean
  theme: 'light' | 'dark'
}

/** GET /auth/profile */
export function getProfile(): Promise<Profile> {
  return apiFetch<Profile>('/auth/profile')
}

/** PUT /auth/profile — { name, email } */
export function updateProfile(data: { name: string; email: string }): Promise<Profile> {
  return apiFetch<Profile>('/auth/profile', { method: 'PUT', body: data })
}

/** GET /settings */
export function getSettings(): Promise<UserSettings> {
  return apiFetch<UserSettings>('/settings')
}

/** PUT /settings — persists to PostgreSQL. */
export function updateSettings(settings: UserSettings): Promise<UserSettings> {
  return apiFetch<UserSettings>('/settings', { method: 'PUT', body: settings })
}

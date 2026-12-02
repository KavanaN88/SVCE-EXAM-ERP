/**
 * settings.js — per-user application settings, persisted in PostgreSQL.
 *
 * GET /settings → defaults overlaid with stored rows
 * PUT /settings → validate + upsert, returns the saved object
 *
 * user_key is `${role}:${id}` (e.g. "Principal:1").
 */
const express = require('express')
const { query } = require('../db/pool')
const { requireAuth } = require('./auth')

const router = express.Router()
router.use(requireAuth)

const DEFAULTS = {
  academic_year: '2024-25',
  notifications_enabled: true,
  theme: 'light',
}

const ALLOWED_THEMES = ['light', 'dark']

function userKey(session) {
  return `${session.role}:${session.id}`
}

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT setting_key, value FROM user_settings WHERE user_key = $1',
      [userKey(req.session)],
    )
    const settings = { ...DEFAULTS }
    for (const row of rows) {
      if (row.setting_key === 'notifications_enabled') {
        settings.notifications_enabled = row.value === 'true'
      } else if (row.setting_key in settings) {
        settings[row.setting_key] = row.value
      }
    }
    res.json(settings)
  } catch (err) { next(err) }
})

router.put('/', async (req, res, next) => {
  try {
    const body = req.body || {}

    const theme = body.theme !== undefined ? body.theme : DEFAULTS.theme
    if (!ALLOWED_THEMES.includes(theme)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'theme must be "light" or "dark"' })
    }

    const academicYear = body.academic_year !== undefined ? String(body.academic_year) : DEFAULTS.academic_year
    if (!/^\d{4}-\d{2}$/.test(academicYear)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'academic_year must match YYYY-YY (e.g. 2024-25)' })
    }

    const notifications = body.notifications_enabled !== undefined ? body.notifications_enabled : DEFAULTS.notifications_enabled
    if (typeof notifications !== 'boolean') {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'notifications_enabled must be a boolean' })
    }

    const key = userKey(req.session)
    const entries = [
      ['academic_year', academicYear],
      ['notifications_enabled', String(notifications)],
      ['theme', theme],
    ]
    for (const [settingKey, value] of entries) {
      await query(
        `INSERT INTO user_settings (user_key, setting_key, value)
         VALUES ($1, $2, $3)
         ON CONFLICT (user_key, setting_key)
         DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP`,
        [key, settingKey, value],
      )
    }

    res.json({
      academic_year: academicYear,
      notifications_enabled: notifications,
      theme,
    })
  } catch (err) { next(err) }
})

module.exports = router

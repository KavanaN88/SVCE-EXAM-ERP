/**
 * auth.js — authentication endpoints (demo / role-based, no JWT library needed).
 *
 * POST /auth/login   → { token, user }
 * POST /auth/logout  → 204
 * GET  /auth/me      → user profile (token required)
 */
const express = require('express')
const crypto = require('crypto')
const { query } = require('../db/pool')

const router = express.Router()

/* In-memory session store (fine for demo; replace with Redis for production). */
const sessions = new Map()

/** Lookup the calling user from an Authorization: Bearer <token> header. */
function getSession(req) {
  const auth = req.headers.authorization || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null
  return token ? sessions.get(token) : null
}

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body || {}
    if (!username || !password) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'username and password are required' })
    }

    // Try admin table first, then faculty, then HOD, then student (by email or code)
    const adminResult = await query(
      `SELECT admin_id AS id, full_name AS name, role_type AS role, email,
              NULL AS department
         FROM admin
        WHERE (email=$1 OR admin_code=$1) AND status='Active'`,
      [username],
    )
    const facultyResult = adminResult.rows.length === 0
      ? await query(
          `SELECT f.faculty_id AS id, f.full_name AS name, 'faculty' AS role, f.email,
                  d.dept_code AS department
             FROM faculty f
             JOIN department d ON d.dept_id = f.dept_id
            WHERE f.email=$1 OR f.faculty_code=$1`,
          [username],
        )
      : { rows: [] }
    const hodResult = adminResult.rows.length === 0 && facultyResult.rows.length === 0
      ? await query(
          `SELECT h.hod_id AS id, h.full_name AS name, 'hod' AS role, h.email,
                  d.dept_code AS department
             FROM hod h
             JOIN department d ON d.dept_id = h.dept_id
            WHERE h.email=$1 OR h.employee_code=$1`,
          [username],
        )
      : { rows: [] }

    const user =
      adminResult.rows[0] || facultyResult.rows[0] || hodResult.rows[0]

    // Demo: accept any password for seeded users; in production hash/compare
    if (!user) {
      return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Invalid credentials' })
    }

    const token = crypto.randomBytes(32).toString('hex')
    sessions.set(token, { id: String(user.id), name: user.name, role: user.role, email: user.email, department: user.department || '' })
    res.json({ token, user: sessions.get(token) })
  } catch (err) { next(err) }
})

router.post('/logout', (req, res) => {
  const auth = req.headers.authorization || ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null
  if (token) sessions.delete(token)
  res.sendStatus(204)
})

router.get('/me', (req, res) => {
  const session = getSession(req)
  if (!session) return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Not authenticated' })
  res.json(session)
})

module.exports = router

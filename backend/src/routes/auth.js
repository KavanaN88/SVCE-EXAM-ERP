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

/** Route middleware: 401 unless a valid Bearer token is present. */
function requireAuth(req, res, next) {
  const session = getSession(req)
  if (!session) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Not authenticated' })
  }
  req.session = session
  next()
}

/**
 * Resolve the full profile row for a session user across admin/faculty/hod.
 * Returns { id, name, email, role, department, code } or null.
 */
async function resolveProfile(session) {
  const id = Number(session.id)
  if (session.role === 'faculty') {
    const { rows } = await query(
      `SELECT f.faculty_id AS id, f.full_name AS name, f.email, 'faculty' AS role,
              d.dept_name AS department, f.faculty_code AS code
         FROM faculty f
         JOIN department d ON d.dept_id = f.dept_id
        WHERE f.faculty_id = $1`, [id],
    )
    return rows[0] || null
  }
  if (session.role === 'hod') {
    const { rows } = await query(
      `SELECT h.hod_id AS id, h.full_name AS name, h.email, 'hod' AS role,
              d.dept_name AS department, h.employee_code AS code
         FROM hod h
         JOIN department d ON d.dept_id = h.dept_id
        WHERE h.hod_id = $1`, [id],
    )
    return rows[0] || null
  }
  /* Admin roles (Principal, ExamCell, …) */
  const { rows } = await query(
    `SELECT admin_id AS id, full_name AS name, email, role_type AS role,
            NULL AS department, admin_code AS code
       FROM admin
      WHERE admin_id = $1`, [id],
  )
  return rows[0] || null
}

/** Keep every live token for this user in step with their updated name/email. */
function refreshSessions(user) {
  for (const entry of sessions.values()) {
    if (String(entry.id) === String(user.id) && entry.role === user.role) {
      entry.name = user.name
      entry.email = user.email
    }
  }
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

/* GET /auth/profile — full profile (name, email, role, department, code). */
router.get('/profile', requireAuth, async (req, res, next) => {
  try {
    const profile = await resolveProfile(req.session)
    if (!profile) return res.status(404).json({ error: 'NOT_FOUND', message: 'User not found' })
    res.json(profile)
  } catch (err) { next(err) }
})

/* PUT /auth/profile — update name + email for the logged-in user. */
router.put('/profile', requireAuth, async (req, res, next) => {
  try {
    const { name, email } = req.body || {}
    const cleanName  = typeof name === 'string' ? name.trim() : ''
    const cleanEmail = typeof email === 'string' ? email.trim() : ''

    if (cleanName.length < 3 || cleanName.length > 100) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Name must be 3–100 characters' })
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'A valid email address is required' })
    }

    const id  = Number(req.session.id)
    const role = req.session.role

    if (role === 'faculty') {
      await query('UPDATE faculty SET full_name=$1, email=$2 WHERE faculty_id=$3', [cleanName, cleanEmail, id])
    } else if (role === 'hod') {
      await query('UPDATE hod SET full_name=$1, email=$2 WHERE hod_id=$3', [cleanName, cleanEmail, id])
    } else {
      await query('UPDATE admin SET full_name=$1, email=$2 WHERE admin_id=$3', [cleanName, cleanEmail, id])
    }

    const profile = await resolveProfile(req.session)
    refreshSessions(profile)

    res.json(profile)
  } catch (err) {
    if (err && err.code === '23505') {
      return res.status(409).json({ error: 'CONFLICT', message: 'Email already in use' })
    }
    next(err)
  }
})

module.exports = router
module.exports.requireAuth = requireAuth

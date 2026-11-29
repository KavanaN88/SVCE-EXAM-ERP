/**
 * dashboard.js
 *
 * GET /dashboard/timeline       → upcoming exam events
 * GET /dashboard/announcements  → active notices
 * GET /dashboard/analytics      → eligibility percentages
 */
const express = require('express')
const { query } = require('../db/pool')

const router = express.Router()

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
const DAYS   = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']

function fmtDate(d) {
  if (!d) return null
  const dt = new Date(d)
  return {
    date:    dt.toISOString().slice(0, 10),
    day:     String(dt.getUTCDate()),
    month:   MONTHS[dt.getUTCMonth()],
    weekday: DAYS[dt.getUTCDay()],
  }
}

router.get('/timeline', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT event_date, title, description
         FROM timeline_event
        WHERE is_active = TRUE
        ORDER BY event_date ASC`,
    )
    res.json(rows.map(r => ({ ...fmtDate(r.event_date), title: r.title, description: r.description })))
  } catch (err) { next(err) }
})

router.get('/announcements', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT announcement_id AS id, title, body,
              TO_CHAR(deadline,'YYYY-MM-DD') AS deadline
         FROM announcement
        WHERE is_active = TRUE
        ORDER BY deadline ASC NULLS LAST`,
    )
    res.json(rows)
  } catch (err) { next(err) }
})

router.get('/analytics', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT
         COUNT(*) FILTER (WHERE ct_status='Approved' AND hod_status='Approved') AS eligible_count,
         COUNT(*) FILTER (WHERE ct_status='Pending'  OR  hod_status='Pending')  AS medical_count,
         COUNT(*) FILTER (WHERE ct_status='Rejected' OR  hod_status='Rejected') AS not_eligible_count,
         COUNT(*) AS total
       FROM eligibility_list`,
    )
    const r = rows[0]
    const total = Number(r.total) || 1 // avoid div-by-zero
    const totalStudents = (await query('SELECT COUNT(DISTINCT student_id)::int AS c FROM student')).rows[0].c
    res.json({
      eligible:       Math.round((Number(r.eligible_count) / total) * 1000) / 10,
      medicalPending: Math.round((Number(r.medical_count)  / total) * 1000) / 10,
      notEligible:    Math.round((Number(r.not_eligible_count) / total) * 1000) / 10,
      totalStudents,
    })
  } catch (err) { next(err) }
})

module.exports = router

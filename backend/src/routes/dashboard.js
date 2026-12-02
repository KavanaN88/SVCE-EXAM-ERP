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

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function fmtDate(d) {
  if (!d) return null
  const dt = new Date(d)
  return {
    date: dt.toISOString().slice(0, 10),
    day: String(dt.getUTCDate()),
    month: MONTHS[dt.getUTCMonth()],
    weekday: DAYS[dt.getUTCDay()],
  }
}

router.get('/timeline', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT event_id, event_date, title, description
         FROM timeline_event
        WHERE is_active = TRUE
        ORDER BY event_date ASC`,
    )
    res.json(rows.map(r => ({ event_id: r.event_id, ...fmtDate(r.event_date), title: r.title, description: r.description })))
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

// this is added for edit and view for announcement
// Get all active events/announcements
router.get('/announcements/all', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT announcement_id AS id,
              title,
              body,
              TO_CHAR(deadline, 'YYYY-MM-DD') AS deadline
       FROM announcement
       WHERE is_active = TRUE
       ORDER BY deadline ASC NULLS LAST`
    )

    res.json(rows)
  } catch (err) {
    next(err)
  }
})

// Update an event/announcement
router.patch('/announcements/:id', async (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10)
    const { title, body, deadline } = req.body || {}

    if (!Number.isInteger(id)) {
      return res.status(400).json({ message: 'Invalid event ID' })
    }

    if (!title || !String(title).trim()) {
      return res.status(400).json({ message: 'Title is required' })
    }

    if (deadline && !/^\\d{4}-\\d{2}-\\d{2}$/.test(deadline)) {
      return res.status(400).json({ message: 'Invalid deadline' })
    }

    const { rows } = await query(
      `UPDATE announcement
       SET title = $1,
           body = $2,
           deadline = $3
       WHERE announcement_id = $4
         AND is_active = TRUE
       RETURNING announcement_id AS id, title, body,
                 TO_CHAR(deadline, 'YYYY-MM-DD') AS deadline`,
      [String(title).trim(), body || '', deadline || null, id]
    )

    if (!rows.length) {
      return res.status(404).json({ message: 'Event not found' })
    }

    res.json(rows[0])
  } catch (err) {
    next(err)
  }
})


router.get('/analytics', async (_req, res, next) => {
  try {
    const totalStudents = (await query('SELECT COUNT(DISTINCT student_id)::int AS c FROM student')).rows[0].c

    // Prefer HOD-approved new-workflow submissions when any exist
    const newWorkflow = await query(
      `SELECT
         COUNT(DISTINCT student_id) FILTER (WHERE final_category='Eligible')     AS eligible_count,
         COUNT(DISTINCT student_id) FILTER (WHERE final_category='Not Eligible') AS not_eligible_count,
         COUNT(DISTINCT student_id) FILTER (WHERE final_category='Year-Back')    AS year_back_count,
         COUNT(DISTINCT student_id)                                               AS total_approved
       FROM eligibility_submissions
       WHERE approval_status='Approved'`
    )
    const nw = newWorkflow.rows[0]
    const newTotal = Number(nw.total_approved) || 0

    let eligibleCount, notEligibleCount, yearBackCount

    if (newTotal > 0) {
      // New workflow has approved records — use them
      eligibleCount    = Number(nw.eligible_count)    || 0
      notEligibleCount = Number(nw.not_eligible_count) || 0
      yearBackCount    = Number(nw.year_back_count)   || 0
    } else {
      // Fall back to legacy eligibility_list table
      const legacy = await query(
        `SELECT
           COUNT(DISTINCT student_id) FILTER (WHERE ct_status='Approved' AND hod_status='Approved' AND COALESCE(is_year_back,false)=false) AS eligible_count,
           COUNT(DISTINCT student_id) FILTER (WHERE (ct_status='Rejected' OR hod_status='Rejected') AND COALESCE(is_year_back,false)=false) AS not_eligible_count,
           COUNT(DISTINCT student_id) FILTER (WHERE COALESCE(is_year_back,false)=true)                                                       AS year_back_count
         FROM eligibility_list`
      )
      const lg = legacy.rows[0]
      eligibleCount    = Number(lg.eligible_count)    || 0
      notEligibleCount = Number(lg.not_eligible_count) || 0
      yearBackCount    = Number(lg.year_back_count)   || 0

      // If legacy table has no status data at all, derive from student_academic_performance
      if (eligibleCount === 0 && notEligibleCount === 0 && yearBackCount === 0) {
        const derived = await query(
          `SELECT
             COUNT(DISTINCT sap.student_id) FILTER (WHERE sap.attendance_percentage >= 75) AS eligible_count,
             COUNT(DISTINCT sap.student_id) FILTER (WHERE sap.attendance_percentage < 75)  AS not_eligible_count
           FROM student_academic_performance sap`
        )
        const dv = derived.rows[0]
        eligibleCount    = Number(dv.eligible_count)    || 0
        notEligibleCount = Number(dv.not_eligible_count) || 0
        yearBackCount    = 0
      }
    }

    const denom        = totalStudents || 1
    const eligiblePct    = Math.round((eligibleCount    / denom) * 1000) / 10
    const notEligiblePct = Math.round((notEligibleCount / denom) * 1000) / 10
    const yearBackPct    = Math.round((yearBackCount    / denom) * 1000) / 10

    res.json({
      eligible:      eligibleCount,
      notEligible:   notEligibleCount,
      yearBack:      yearBackCount,
      totalStudents,
      eligiblePct,
      notEligiblePct,
      yearBackPct,
    })
  } catch (err) { next(err) }
})

// GET /dashboard/analytics/details
// Returns paginated student-subject records for a selected eligibility category.
// Uses new eligibility_submissions when HOD-approved records exist, else falls
// back to the legacy eligibility_list table.
router.get('/analytics/details', async (req, res, next) => {
  try {
    const type  = String(req.query.type || '')
    const page  = Math.max(1, parseInt(req.query.page, 10) || 1)
    const limit = 10
    const offset = (page - 1) * limit

    const allowedTypes = ['Eligible', 'Not Eligible', 'Year-Back']
    if (!allowedTypes.includes(type)) {
      return res.status(400).json({ message: 'Invalid eligibility type' })
    }

    // Decide which source to use
    const newWorkflowCount = await query(
      `SELECT COUNT(*)::int AS c FROM eligibility_submissions WHERE approval_status='Approved'`
    )
    const useNewWorkflow = (newWorkflowCount.rows[0].c || 0) > 0

    let total, rows

    if (useNewWorkflow) {
      // ── New workflow path ────────────────────────────────────────────────
      if (type === 'Year-Back') {
        const cr = await query(
          `SELECT COUNT(*)::int AS total FROM eligibility_submissions
            WHERE final_category='Year-Back' AND approval_status='Approved'`
        )
        total = cr.rows[0].total;
        ({ rows } = await query(
          `SELECT s.usn, s.full_name AS name,
                  sub.subject_code,
                  COALESCE(ess.attendance_percentage,0) AS attendance,
                  COALESCE(ess.ia_marks,0)+COALESCE(ess.assignment_marks,0) AS marks
             FROM eligibility_submissions es
             JOIN student s ON s.student_id=es.student_id
             LEFT JOIN eligibility_submission_subjects ess ON ess.submission_id=es.submission_id
             LEFT JOIN subject sub ON sub.subject_id=ess.subject_id
            WHERE es.final_category='Year-Back' AND es.approval_status='Approved'
            ORDER BY s.usn, sub.subject_code
            LIMIT $1 OFFSET $2`, [limit, offset]
        ))
      } else {
        const cr = await query(
          `SELECT COUNT(DISTINCT student_id)::int AS total FROM eligibility_submissions
            WHERE final_category=$1 AND approval_status='Approved'`, [type]
        )
        total = cr.rows[0].total;
        ({ rows } = await query(
          `SELECT s.usn, s.full_name AS name,
                  sub.subject_code,
                  COALESCE(ess.attendance_percentage,0) AS attendance,
                  COALESCE(ess.ia_marks,0)+COALESCE(ess.assignment_marks,0) AS marks
             FROM eligibility_submissions es
             JOIN student s ON s.student_id=es.student_id
             LEFT JOIN eligibility_submission_subjects ess ON ess.submission_id=es.submission_id
             LEFT JOIN subject sub ON sub.subject_id=ess.subject_id
            WHERE es.final_category=$1 AND es.approval_status='Approved'
            ORDER BY s.usn, sub.subject_code
            LIMIT $2 OFFSET $3`, [type, limit, offset]
        ))
      }
    } else {
      // ── Legacy eligibility_list fallback ─────────────────────────────────
      if (type === 'Year-Back') {
        const cr = await query(
          `SELECT COUNT(DISTINCT el.student_id)::int AS total
             FROM eligibility_list el
            WHERE el.is_year_back=true`
        )
        total = cr.rows[0].total;
        ({ rows } = await query(
          `SELECT DISTINCT ON (s.student_id, sub.subject_id)
                  s.usn, s.full_name AS name,
                  sub.subject_code,
                  COALESCE(sap.attendance_pct,0) AS attendance,
                  COALESCE(sap.ia_marks,0) AS marks
             FROM eligibility_list el
             JOIN student s ON s.student_id=el.student_id
             JOIN subject sub ON sub.subject_id=el.subject_id
             LEFT JOIN student_academic_performance sap
               ON sap.student_id=el.student_id AND sap.subject_id=el.subject_id
            WHERE el.is_year_back=true
            ORDER BY s.student_id, sub.subject_id, s.usn
            LIMIT $1 OFFSET $2`, [limit, offset]
        ))
      } else if (type === 'Eligible') {
        const cr = await query(
          `SELECT COUNT(DISTINCT student_id)::int AS total
             FROM eligibility_list
            WHERE ct_status='Approved' AND hod_status='Approved'
              AND COALESCE(is_year_back,false)=false`
        )
        total = cr.rows[0].total;
        ({ rows } = await query(
          `SELECT DISTINCT ON (s.student_id, sub.subject_id)
                  s.usn, s.full_name AS name,
                  sub.subject_code,
                  COALESCE(sap.attendance_pct,0) AS attendance,
                  COALESCE(sap.ia_marks,0) AS marks
             FROM eligibility_list el
             JOIN student s ON s.student_id=el.student_id
             JOIN subject sub ON sub.subject_id=el.subject_id
             LEFT JOIN student_academic_performance sap
               ON sap.student_id=el.student_id AND sap.subject_id=el.subject_id
            WHERE el.ct_status='Approved' AND el.hod_status='Approved'
              AND COALESCE(el.is_year_back,false)=false
            ORDER BY s.student_id, sub.subject_id, s.usn
            LIMIT $1 OFFSET $2`, [limit, offset]
        ))
      } else {
        // Not Eligible
        const cr = await query(
          `SELECT COUNT(DISTINCT student_id)::int AS total
             FROM eligibility_list
            WHERE (ct_status='Rejected' OR hod_status='Rejected')
              AND COALESCE(is_year_back,false)=false`
        )
        total = cr.rows[0].total;
        ({ rows } = await query(
          `SELECT DISTINCT ON (s.student_id, sub.subject_id)
                  s.usn, s.full_name AS name,
                  sub.subject_code,
                  COALESCE(sap.attendance_pct,0) AS attendance,
                  COALESCE(sap.ia_marks,0) AS marks
             FROM eligibility_list el
             JOIN student s ON s.student_id=el.student_id
             JOIN subject sub ON sub.subject_id=el.subject_id
             LEFT JOIN student_academic_performance sap
               ON sap.student_id=el.student_id AND sap.subject_id=el.subject_id
            WHERE (el.ct_status='Rejected' OR el.hod_status='Rejected')
              AND COALESCE(el.is_year_back,false)=false
            ORDER BY s.student_id, sub.subject_id, s.usn
            LIMIT $1 OFFSET $2`, [limit, offset]
        ))
      }
    }

    res.json({
      records: rows.map(row => ({
        usn:         row.usn,
        name:        row.name,
        subjectCode: row.subject_code,
        attendance:  Number(row.attendance) || 0,
        marks:       Number(row.marks)      || 0,
      })),
      pagination: {
        page, limit, total,
        totalPages: Math.ceil(total / limit),
      },
    })

  } catch (err) {
    next(err)
  }
})


router.get('/notifications', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT notification_id AS id, title, body, link_type, link_id, is_read, created_at
         FROM notification WHERE is_read=FALSE ORDER BY created_at DESC`
    )
    res.json(rows)
  } catch (err) { next(err) }
})

router.patch('/notifications/:id/read', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10)
    if (isNaN(id)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'id must be an integer' })
    const { rows } = await query(
      `UPDATE notification SET is_read=TRUE WHERE notification_id=$1 RETURNING *`, [id]
    )
    if (!rows.length) return res.status(404).json({ error: 'NOT_FOUND', message: 'notification not found' })
    res.json(rows[0])
  } catch (err) { next(err) }
})

router.patch('/timeline/:id', async (req, res, next) => {
  try {
    const id = Number.parseInt(req.params.id, 10)

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'Invalid timeline event ID',
      })
    }

    const { title, description, event_date } = req.body || {}

    if (!title || !String(title).trim()) {
      return res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'Event title is required',
      })
    }

    // Validate YYYY-MM-DD without timezone conversion
    if (
      typeof event_date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(event_date)
    ) {
      return res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'Valid event date is required',
      })
    }

    const { rows } = await query(
      `UPDATE timeline_event
       SET title = $1,
           description = $2,
           event_date = $3
       WHERE event_id = $4
         AND is_active = TRUE
       RETURNING
         event_id,
         event_date,
         title,
         description`,
      [
        String(title).trim(),
        description || '',
        event_date,
        id,
      ]
    )

    if (!rows.length) {
      return res.status(404).json({
        error: 'NOT_FOUND',
        message: 'Timeline event not found',
      })
    }

    const updated = rows[0]

    res.json({
      event_id: updated.event_id,
      ...fmtDate(updated.event_date),
      title: updated.title,
      description: updated.description,
    })

  } catch (err) {
    next(err)
  }
})

module.exports = router

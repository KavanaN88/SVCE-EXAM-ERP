/**
 * eligibilityWorkflow.js — Two-stage eligibility submission & approval workflow.
 *
 * GET  /eligibility-workflow/submissions              → list submissions
 * GET  /eligibility-workflow/submissions/:id          → single submission with subjects
 * POST /eligibility-workflow/submissions              → create draft
 * PUT  /eligibility-workflow/submissions/:id          → update draft/returned
 * POST /eligibility-workflow/submissions/:id/submit   → submit for HOD approval
 * POST /eligibility-workflow/submissions/:id/approve  → HOD approve
 * POST /eligibility-workflow/submissions/:id/reject   → HOD reject
 * POST /eligibility-workflow/submissions/:id/return   → HOD return for correction
 * GET  /eligibility-workflow/hod-dashboard            → HOD summary counts
 * GET  /eligibility-workflow/subjects                 → list subjects by dept+semester
 */
const express = require('express')
const { query, pool } = require('../db/pool')
const { requireAuth } = require('./auth')

const router = express.Router()
router.use(requireAuth)

/* ── GET /submissions ────────────────────────────────────────────────────── */
router.get('/submissions', async (req, res, next) => {
  try {
    const session = req.session
    const deptCode = session.department

    // Resolve dept_id from dept_code stored in session
    const { rows: deptRows } = await query(
      'SELECT dept_id FROM department WHERE dept_code = $1',
      [deptCode]
    )
    if (!deptRows.length) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Department not found for session user' })
    }
    const deptId = deptRows[0].dept_id

    let sql
    let params

    if (session.role === 'hod') {
      sql = `
        SELECT es.submission_id, s.usn, s.full_name, es.semester, es.section,
               es.proposed_category, es.approval_status, es.submitted_at, es.is_year_back
          FROM eligibility_submissions es
          JOIN student s ON s.student_id = es.student_id
         WHERE es.department_id = $1
         ORDER BY es.submitted_at DESC NULLS LAST`
      params = [deptId]
    } else {
      sql = `
        SELECT es.submission_id, s.usn, s.full_name, es.semester, es.section,
               es.proposed_category, es.approval_status, es.submitted_at, es.is_year_back
          FROM eligibility_submissions es
          JOIN student s ON s.student_id = es.student_id
         WHERE es.department_id = $1
           AND es.submitted_by = $2
         ORDER BY es.submitted_at DESC NULLS LAST`
      params = [deptId, session.id]
    }

    const { rows } = await query(sql, params)
    res.json(rows)
  } catch (err) { next(err) }
})

/* ── GET /submissions/:id ────────────────────────────────────────────────── */
router.get('/submissions/:id', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10)
    if (isNaN(id)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'id must be an integer' })

    const { rows: subRows } = await query(
      `SELECT es.*, s.usn, s.full_name, s.email, d.dept_code
         FROM eligibility_submissions es
         JOIN student s ON s.student_id = es.student_id
         JOIN department d ON d.dept_id = es.department_id
        WHERE es.submission_id = $1`,
      [id]
    )
    if (!subRows.length) return res.status(404).json({ error: 'NOT_FOUND', message: 'Submission not found' })

    const { rows: subjects } = await query(
      `SELECT ess.*, sub.subject_code, sub.subject_name
         FROM eligibility_submission_subjects ess
         JOIN subject sub ON sub.subject_id = ess.subject_id
        WHERE ess.submission_id = $1`,
      [id]
    )

    res.json({ ...subRows[0], subjects })
  } catch (err) { next(err) }
})

/* ── POST /submissions ───────────────────────────────────────────────────── */
router.post('/submissions', async (req, res, next) => {
  const client = await pool.connect()
  try {
    const { student_id, department_id, semester, section, academic_year, proposed_category, is_year_back, subjects } = req.body || {}

    if (!student_id || !department_id || !semester || !proposed_category) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'student_id, department_id, semester and proposed_category are required' })
    }
    if (!Array.isArray(subjects) || subjects.length === 0) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'subjects array must be non-empty' })
    }

    await client.query('BEGIN')

    const { rows: ins } = await client.query(
      `INSERT INTO eligibility_submissions
         (student_id, department_id, semester, section, academic_year,
          submitted_by, submitted_by_role, proposed_category, is_year_back,
          approval_status, submitted_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Draft',NULL,NOW())
       RETURNING *`,
      [
        student_id, department_id, semester, section || null, academic_year || null,
        req.session.id, req.session.role,
        proposed_category, is_year_back || false,
      ]
    )
    const submission = ins[0]
    const submissionId = submission.submission_id

    for (const sub of subjects) {
      await client.query(
        `INSERT INTO eligibility_submission_subjects
           (submission_id, subject_id, ia_marks, assignment_marks, attendance_percentage,
            subject_no_due_status, remarks)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          submissionId,
          sub.subject_id,
          sub.ia_marks ?? null,
          sub.assignment_marks ?? null,
          sub.attendance_percentage ?? null,
          sub.subject_no_due_status !== false,
          sub.remarks || null,
        ]
      )
    }

    await client.query('COMMIT')
    res.status(201).json(submission)
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    next(err)
  } finally {
    client.release()
  }
})

/* ── PUT /submissions/:id ────────────────────────────────────────────────── */
router.put('/submissions/:id', async (req, res, next) => {
  const client = await pool.connect()
  try {
    const id = parseInt(req.params.id, 10)
    if (isNaN(id)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'id must be an integer' })

    await client.query('BEGIN')

    const { rows: existing } = await client.query(
      'SELECT approval_status FROM eligibility_submissions WHERE submission_id = $1 FOR UPDATE',
      [id]
    )
    if (!existing.length) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'NOT_FOUND', message: 'Submission not found' })
    }
    if (!['Draft', 'Returned'].includes(existing[0].approval_status)) {
      await client.query('ROLLBACK')
      return res.status(403).json({ error: 'FORBIDDEN', message: 'Cannot edit a submitted record' })
    }

    const { student_id, department_id, semester, section, academic_year, proposed_category, is_year_back, subjects } = req.body || {}

    const { rows: updated } = await client.query(
      `UPDATE eligibility_submissions
          SET student_id=$1, department_id=$2, semester=$3, section=$4,
              academic_year=$5, proposed_category=$6, is_year_back=$7, updated_at=NOW()
        WHERE submission_id=$8
        RETURNING *`,
      [student_id, department_id, semester, section || null, academic_year || null, proposed_category, is_year_back || false, id]
    )

    await client.query(
      'DELETE FROM eligibility_submission_subjects WHERE submission_id = $1',
      [id]
    )

    if (Array.isArray(subjects)) {
      for (const sub of subjects) {
        await client.query(
          `INSERT INTO eligibility_submission_subjects
             (submission_id, subject_id, ia_marks, assignment_marks, attendance_percentage,
              subject_no_due_status, remarks)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            id,
            sub.subject_id,
            sub.ia_marks ?? null,
            sub.assignment_marks ?? null,
            sub.attendance_percentage ?? null,
            sub.subject_no_due_status !== false,
            sub.remarks || null,
          ]
        )
      }
    }

    await client.query('COMMIT')
    res.json(updated[0])
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    next(err)
  } finally {
    client.release()
  }
})

/* ── POST /submissions/:id/submit ────────────────────────────────────────── */
router.post('/submissions/:id/submit', async (req, res, next) => {
  try {
    const id = parseInt(req.params.id, 10)
    if (isNaN(id)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'id must be an integer' })

    const { rows } = await query(
      'SELECT approval_status FROM eligibility_submissions WHERE submission_id = $1',
      [id]
    )
    if (!rows.length) return res.status(404).json({ error: 'NOT_FOUND', message: 'Submission not found' })
    if (!['Draft', 'Returned'].includes(rows[0].approval_status)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'Only Draft or Returned submissions can be submitted' })
    }

    await query(
      `UPDATE eligibility_submissions
          SET approval_status='Pending', submitted_at=NOW(), updated_at=NOW()
        WHERE submission_id=$1`,
      [id]
    )
    res.json({ success: true })
  } catch (err) { next(err) }
})

/* ── POST /submissions/:id/approve (HOD only) ────────────────────────────── */
router.post('/submissions/:id/approve', async (req, res, next) => {
  if (req.session.role !== 'hod') return res.status(403).json({ error: 'FORBIDDEN', message: 'HOD only' })
  const client = await pool.connect()
  try {
    const id = parseInt(req.params.id, 10)
    if (isNaN(id)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'id must be an integer' })

    await client.query('BEGIN')

    await client.query(
      `UPDATE eligibility_submissions
          SET approval_status='Approved', final_category=$1, updated_at=NOW()
        WHERE submission_id=$2`,
      [req.body.final_category || null, id]
    )

    await client.query(
      `INSERT INTO eligibility_approval_logs (submission_id, hod_id, action, remarks, action_timestamp)
       VALUES ($1,$2,'Approved',$3,NOW())`,
      [id, req.session.id, req.body.remarks || null]
    )

    await client.query('COMMIT')
    res.json({ success: true })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    next(err)
  } finally {
    client.release()
  }
})

/* ── POST /submissions/:id/reject (HOD only) ─────────────────────────────── */
router.post('/submissions/:id/reject', async (req, res, next) => {
  if (req.session.role !== 'hod') return res.status(403).json({ error: 'FORBIDDEN', message: 'HOD only' })
  const client = await pool.connect()
  try {
    const id = parseInt(req.params.id, 10)
    if (isNaN(id)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'id must be an integer' })

    await client.query('BEGIN')

    await client.query(
      `UPDATE eligibility_submissions
          SET approval_status='Rejected', hod_remarks=$1, updated_at=NOW()
        WHERE submission_id=$2`,
      [req.body.remarks || null, id]
    )

    await client.query(
      `INSERT INTO eligibility_approval_logs (submission_id, hod_id, action, remarks, action_timestamp)
       VALUES ($1,$2,'Rejected',$3,NOW())`,
      [id, req.session.id, req.body.remarks || null]
    )

    await client.query('COMMIT')
    res.json({ success: true })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    next(err)
  } finally {
    client.release()
  }
})

/* ── POST /submissions/:id/return (HOD only) ─────────────────────────────── */
router.post('/submissions/:id/return', async (req, res, next) => {
  if (req.session.role !== 'hod') return res.status(403).json({ error: 'FORBIDDEN', message: 'HOD only' })
  const client = await pool.connect()
  try {
    const id = parseInt(req.params.id, 10)
    if (isNaN(id)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'id must be an integer' })

    await client.query('BEGIN')

    await client.query(
      `UPDATE eligibility_submissions
          SET approval_status='Returned', hod_remarks=$1, updated_at=NOW()
        WHERE submission_id=$2`,
      [req.body.remarks || null, id]
    )

    await client.query(
      `INSERT INTO eligibility_approval_logs (submission_id, hod_id, action, remarks, action_timestamp)
       VALUES ($1,$2,'Returned',$3,NOW())`,
      [id, req.session.id, req.body.remarks || null]
    )

    await client.query('COMMIT')
    res.json({ success: true })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    next(err)
  } finally {
    client.release()
  }
})

/* ── GET /hod-dashboard (HOD only) ──────────────────────────────────────── */
router.get('/hod-dashboard', async (req, res, next) => {
  if (req.session.role !== 'hod') return res.status(403).json({ error: 'FORBIDDEN', message: 'HOD only' })
  try {
    const deptCode = req.session.department
    const { rows: deptRows } = await query(
      'SELECT dept_id FROM department WHERE dept_code = $1',
      [deptCode]
    )
    if (!deptRows.length) return res.status(400).json({ error: 'BAD_REQUEST', message: 'Department not found for session user' })
    const deptId = deptRows[0].dept_id

    const { rows } = await query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE approval_status='Pending')::int AS pending,
         COUNT(*) FILTER (WHERE approval_status='Approved')::int AS approved,
         COUNT(*) FILTER (WHERE approval_status='Rejected')::int AS rejected,
         COUNT(*) FILTER (WHERE is_year_back=true)::int AS year_back
       FROM eligibility_submissions
       WHERE department_id = $1`,
      [deptId]
    )
    res.json(rows[0])
  } catch (err) { next(err) }
})

/* ── GET /subjects?department=X&semester=N ───────────────────────────────── */
router.get('/subjects', async (req, res, next) => {
  try {
    const { department, semester } = req.query
    if (!department || !semester) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'department and semester query parameters are required' })
    }
    const semNum = parseInt(semester, 10)
    if (isNaN(semNum)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'semester must be an integer' })

    const { rows } = await query(
      `SELECT sub.subject_id, sub.subject_code, sub.subject_name
         FROM subject sub
         JOIN department d ON d.dept_id = sub.dept_id
        WHERE d.dept_code = $1
          AND sub.semester = $2
        ORDER BY sub.subject_code`,
      [department, semNum]
    )
    res.json(rows)
  } catch (err) { next(err) }
})

module.exports = router

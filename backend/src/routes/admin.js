/**
 * admin.js — administrative utility endpoints.
 *
 * GET /admin/duplicates            → detect duplicate student records by USN or admission_no
 * GET /admin/reports/eligibility   → per-department eligibility aggregates
 */
const express = require('express')
const { query } = require('../db/pool')

const router = express.Router()

router.get('/duplicates', async (_req, res, next) => {
  try {
    const { rows: usnDuplicates } = await query(
      `SELECT usn, COUNT(*)::int AS count,
              array_agg(student_id::text) AS student_ids,
              array_agg(full_name) AS names
         FROM student GROUP BY usn HAVING COUNT(*) > 1 ORDER BY count DESC`
    )
    const { rows: admissionNoDuplicates } = await query(
      `SELECT admission_no, COUNT(*)::int AS count,
              array_agg(student_id::text) AS student_ids,
              array_agg(full_name) AS names
         FROM student GROUP BY admission_no HAVING COUNT(*) > 1 ORDER BY count DESC`
    )
    res.json({ usnDuplicates, admissionNoDuplicates })
  } catch (err) { next(err) }
})

router.get('/reports/eligibility', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT d.dept_code,
              d.dept_name,
              COUNT(*) FILTER (WHERE e.ct_status = 'Approved' AND e.hod_status = 'Approved')::int AS eligible,
              COUNT(*) FILTER (WHERE e.ct_status = 'Pending'   OR  e.hod_status = 'Pending')::int  AS medical_review,
              COUNT(*) FILTER (WHERE e.ct_status = 'Rejected'  OR  e.hod_status = 'Rejected')::int AS not_eligible,
              COUNT(*)::int AS total
         FROM eligibility_list e
         JOIN student   s ON s.student_id = e.student_id
         JOIN department d ON d.dept_id    = s.dept_id
        GROUP BY d.dept_code, d.dept_name
        ORDER BY d.dept_code`
    )
    res.json(rows)
  } catch (err) { next(err) }
})

module.exports = router

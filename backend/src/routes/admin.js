/**
 * admin.js — administrative utility endpoints.
 *
 * GET /admin/duplicates → detect duplicate student records by USN or admission_no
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

module.exports = router

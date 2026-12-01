/**
 * hallticket.js — hall ticket generation endpoints.
 *
 * GET  /hallticket/students  → eligible students for ticket generation
 * POST /hallticket/generate  → mark studentIds as Generated
 * GET  /hallticket/stats     → generation statistics
 */
const express = require('express')
const { pool, query } = require('../db/pool')

const router = express.Router()

function romanToInt(s) {
  const map = { I:1,V:5,X:10,L:50,C:100,D:500,M:1000 }
  let r = 0
  for (let i = 0; i < s.length; i++) {
    const cur = map[s[i]], nxt = map[s[i+1]] || 0
    r += cur < nxt ? -cur : cur
  }
  return r
}
const SEM_ROMAN = { 1:'I',2:'II',3:'III',4:'IV',5:'V',6:'VI',7:'VII',8:'VIII' }

function deriveHallTicketStatus(row) {
  if (row.issued_status === 'Issued') return 'Generated'
  if (row.final_status === 'Approved') return 'Ready'
  return 'Pending Verification'
}

router.get('/students', async (req, res, next) => {
  try {
    const { year, semester, department, programme } = req.query
    const conditions = []
    const params = []
    let p = 1

    if (department) {
      conditions.push(`d.dept_code = $${p++}`)
      params.push(department)
    }
    if (semester) {
      const semNum = /^[IVX]+$/.test(String(semester)) ? romanToInt(semester) : parseInt(semester, 10)
      conditions.push(`s.semester = $${p++}`)
      params.push(isNaN(semNum) ? semester : semNum)
    }
    if (year) {
      conditions.push(`s.academic_year = $${p++}`)
      params.push(year.replace('\u2013', '-'))
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const sql = `
      SELECT tel.total_elig_id, tel.student_id, tel.subject_id,
             tel.final_status, tel.exam_id,
             s.usn, s.full_name AS name, s.semester, s.section, s.academic_year, s.batch_year,
             d.dept_code AS department,
             sub.subject_code, sub.subject_name,
             ht.issued_status
        FROM total_eligible_list tel
        JOIN student s ON s.student_id = tel.student_id
        JOIN subject sub ON sub.subject_id = tel.subject_id
        JOIN department d ON d.dept_id = s.dept_id
        LEFT JOIN hall_ticket ht ON ht.student_id = tel.student_id AND ht.exam_id = tel.exam_id
       ${where}
       ORDER BY s.usn, sub.subject_code`

    const { rows } = await query(sql, params)

    // Group rows by student
    const studentsMap = new Map()
    for (const r of rows) {
      const key = `${r.academic_year}-${SEM_ROMAN[r.semester] || r.semester}-${r.department}-${programme || 'B.E.'}-${r.student_id}`
      if (!studentsMap.has(key)) {
        studentsMap.set(key, {
          id:          key,
          usn:         r.usn,
          name:        r.name,
          subjects:    [],
          status:      deriveHallTicketStatus(r),
          programme:   programme || 'B.E.',
          semester:    SEM_ROMAN[r.semester] || String(r.semester),
          year:        r.academic_year,
          department:  r.department,
        })
      }
      studentsMap.get(key).subjects.push({ code: r.subject_code, name: r.subject_name })
    }
    res.json([...studentsMap.values()])
  } catch (err) { next(err) }
})

router.post('/generate', async (req, res, next) => {
  try {
    const { studentIds } = req.body || {}
    if (!Array.isArray(studentIds) || !studentIds.length) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'studentIds must be a non-empty array' })
    }

    // The whole batch runs inside a single transaction: either every
    // student's tickets are persisted or none are.
    const client = await pool.connect()
    let generated = 0
    let skipped = 0
    try {
      await client.query('BEGIN')

      for (const compositeId of studentIds) {
        // compositeId format: year-sem-dept-programme-student_id
        const parts = String(compositeId).split('-')
        const studentId = parseInt(parts[parts.length - 1], 10)
        if (isNaN(studentId)) { skipped++; continue }

        // Every total_eligible_list row for this student, one per distinct
        // exam (a student may sit for more than one exam).
        const { rows: telRows } = await client.query(
          `SELECT DISTINCT ON (exam_id) total_elig_id, exam_id
             FROM total_eligible_list
            WHERE student_id = $1
            ORDER BY exam_id, total_elig_id`,
          [studentId],
        )
        if (!telRows.length) { skipped++; continue }

        for (const tel of telRows) {
          const { rows: existing } = await client.query(
            'SELECT hall_ticket_id, issued_status FROM hall_ticket WHERE student_id=$1 AND exam_id=$2',
            [studentId, tel.exam_id],
          )
          if (existing.length) {
            if (existing[0].issued_status === 'Issued') { skipped++; continue }
            // A ticket row exists but was never issued — issue it now.
            await client.query(
              `UPDATE hall_ticket SET issued_status='Issued', issued_at=CURRENT_TIMESTAMP
                WHERE hall_ticket_id=$1`,
              [existing[0].hall_ticket_id],
            )
            generated++
            continue
          }
          const ticketNum = `HT-${tel.exam_id}-${tel.total_elig_id}`
          await client.query(
            `INSERT INTO hall_ticket (ticket_number, student_id, exam_id, total_elig_id, issued_status)
             VALUES ($1,$2,$3,$4,'Issued')`,
            [ticketNum, studentId, tel.exam_id, tel.total_elig_id],
          )
          generated++
        }
      }

      await client.query('COMMIT')
      res.json({ generated, skipped })
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {})
      next(err)
    } finally {
      client.release()
    }
  } catch (err) { next(err) }
})

router.get('/stats', async (req, res, next) => {
  try {
    const { year, semester, department } = req.query
    const conditions = []
    const params = []
    let p = 1

    if (department) {
      conditions.push(`d.dept_code = $${p++}`)
      params.push(department)
    }
    if (semester) {
      const semNum = /^[IVX]+$/.test(String(semester)) ? (['I','II','III','IV','V','VI','VII','VIII'].indexOf(semester) + 1) : parseInt(semester, 10)
      conditions.push(`s.semester = $${p++}`)
      params.push(semNum)
    }
    if (year) {
      conditions.push(`s.academic_year = $${p++}`)
      params.push(year.replace('\u2013', '-'))
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const totalStudents = await query(
      `SELECT COUNT(DISTINCT s.student_id)::int AS c FROM student s JOIN department d ON d.dept_id=s.dept_id ${where}`,
      params,
    )
    const eligible = await query(
      `SELECT COUNT(DISTINCT tel.student_id)::int AS c
         FROM total_eligible_list tel
         JOIN student s ON s.student_id = tel.student_id
         JOIN department d ON d.dept_id = s.dept_id
       ${where}`,
      params,
    )
    const pending = await query(
      `SELECT COUNT(DISTINCT tel.student_id)::int AS c
         FROM total_eligible_list tel
         JOIN student s ON s.student_id = tel.student_id
         JOIN department d ON d.dept_id = s.dept_id
         LEFT JOIN hall_ticket ht ON ht.student_id = tel.student_id AND ht.exam_id = tel.exam_id
        ${where ? where + ' AND' : 'WHERE'} (ht.hall_ticket_id IS NULL OR ht.issued_status != 'Issued')`,
      params,
    )
    const genCount = await query(
      `SELECT COUNT(DISTINCT ht.student_id)::int AS c
         FROM hall_ticket ht
         JOIN student s ON s.student_id = ht.student_id
         JOIN department d ON d.dept_id = s.dept_id
        WHERE ht.issued_status = 'Issued'
          ${conditions.length ? 'AND ' + conditions.join(' AND ') : ''}`,
      params,
    )

    res.json({
      total:               totalStudents.rows[0].c,
      eligible:            eligible.rows[0].c,
      pendingVerification: pending.rows[0].c,
      generated:           genCount.rows[0].c,
    })
  } catch (err) { next(err) }
})

module.exports = router

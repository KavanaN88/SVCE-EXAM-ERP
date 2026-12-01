/**
 * eligibility.js — eligibility data-check endpoints.
 *
 * GET  /eligibility/records              → eligibility records (filterable)
 * GET  /eligibility/summary              → aggregated counts
 * GET  /eligibility/:studentId/documents → list student medical documents
 * POST /eligibility/:studentId/documents → upload a medical document
 * PATCH /eligibility/:studentId/:subjectId/status → change eligibility status
 * POST /eligibility/import               → transactional import of a CSV/XLSX file
 */
const express = require('express')
const { query, pool } = require('../db/pool')

const router = express.Router()

function deriveStatus(row) {
  if (row.ct_status === 'Approved' && row.hod_status === 'Approved') return 'Eligible'
  if (row.ct_status === 'Pending'  || row.hod_status === 'Pending')  return 'Medical Review'
  return 'Not Eligible'
}

router.get('/records', async (req, res, next) => {
  try {
    const { department, semester, subject, status, search } = req.query
    const conditions = []
    const params = []
    let p = 1

    if (department) {
      conditions.push(`d.dept_code = $${p++}`)
      params.push(department)
    }
    if (semester) {
      conditions.push(`e.semester = $${p++}`)
      params.push(parseInt(semester, 10))
    }
    if (subject && subject !== 'All Subjects') {
      conditions.push(`(sub.subject_name ILIKE $${p} OR sub.subject_code ILIKE $${p})`)
      params.push(`%${subject}%`)
      p++
    }
    if (search) {
      conditions.push(`(s.usn ILIKE $${p} OR s.full_name ILIKE $${p} OR sub.subject_name ILIKE $${p} OR sub.subject_code ILIKE $${p} OR d.dept_name ILIKE $${p})`)
      params.push(`%${search}%`)
      p++
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const sql = `
      SELECT s.student_id AS "studentId",
             sub.subject_id AS "subjectId",
             s.usn,
             s.full_name AS name,
             d.dept_code AS department,
             e.semester,
             sub.subject_code AS "subjectCode",
             sub.subject_name AS subject,
             sap.attendance_pct AS attendance,
             sap.ia_marks AS internal,
             sap.assignment_marks AS cca,
             e.ct_status,
             e.hod_status,
             e.remarks
        FROM eligibility_list e
        JOIN student s ON s.student_id = e.student_id
        JOIN subject sub ON sub.subject_id = e.subject_id
        JOIN department d ON d.dept_id = s.dept_id
        LEFT JOIN student_academic_performance sap
          ON sap.student_id = e.student_id
         AND sap.subject_id = e.subject_id
       ${where}
       ORDER BY s.usn, sub.subject_code`

    const { rows } = await query(sql, params)

    const mapped = rows.map(r => ({
      studentId:   r.studentId,
      subjectId:   r.subjectId,
      usn:         r.usn,
      name:        r.name,
      department:  r.department,
      semester:    r.semester,
      subjectCode: r.subjectCode,
      subject:     r.subject,
      attendance:  Number(r.attendance) || 0,
      internal:    Number(r.internal) || 0,
      cca:         Number(r.cca) || 0,
      medical:     '–',
      status:      deriveStatus(r),
      reason:      r.remarks || '–',
    }))

    // Filter by status after derivation (SQL can't see derived field)
    const filtered = status && status !== 'All'
      ? mapped.filter(r => r.status === status)
      : mapped

    res.json(filtered)
  } catch (err) { next(err) }
})

router.get('/summary', async (req, res, next) => {
  try {
    const { department, semester, academic_year } = req.query
    if (!department || !semester) {
      return res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'department and semester query parameters are required',
      })
    }
    const semNum = parseInt(semester, 10)
    if (isNaN(semNum) || semNum < 1 || semNum > 8) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'semester must be 1-8' })
    }

    // Normalize en-dash to hyphen so UI year values ('2024–25') match seeded rows ('2024-25')
    const normYear = academic_year ? String(academic_year).replace(/\u2013/g, '-') : null

    const runAggregate = async (withYear) => {
      const params = withYear && normYear ? [department, semNum, normYear] : [department, semNum]
      const where = withYear && normYear
        ? `WHERE d.dept_code = $1 AND e.semester = $2 AND e.academic_year = $3`
        : `WHERE d.dept_code = $1 AND e.semester = $2`

      const { rows } = await query(
        `SELECT
           COUNT(*) FILTER (WHERE ct_status='Approved' AND hod_status='Approved') AS eligible,
           COUNT(*) FILTER (WHERE ct_status='Pending'  OR hod_status='Pending')  AS medical,
           COUNT(*) FILTER (WHERE ct_status='Rejected' OR hod_status='Rejected') AS not_eligible,
           COUNT(*) AS total
         FROM eligibility_list e
         JOIN student s ON s.student_id = e.student_id
         JOIN department d ON d.dept_id = s.dept_id
        ${where}`,
        params,
      )

      const { rows: subjectRows } = await query(
        `SELECT sub.subject_name AS subject,
           COUNT(*) FILTER (WHERE e.ct_status='Approved' AND e.hod_status='Approved') AS eligible,
           COUNT(*) FILTER (WHERE e.ct_status='Pending'  OR  e.hod_status='Pending')  AS medical_review,
           COUNT(*) FILTER (WHERE e.ct_status='Rejected' OR  e.hod_status='Rejected') AS not_eligible
         FROM eligibility_list e
         JOIN student s ON s.student_id = e.student_id
         JOIN department d ON d.dept_id = s.dept_id
         JOIN subject sub ON sub.subject_id = e.subject_id
        ${where}
        GROUP BY sub.subject_name
        ORDER BY sub.subject_name`,
        params,
      )

      return { rows, subjectRows }
    }

    // If the year-filtered aggregate comes back empty (year mismatch — records
    // listing ignores year), re-run once without the academic-year condition.
    let { rows, subjectRows } = await runAggregate(Boolean(normYear))
    if (normYear && Number(rows[0].total) === 0) {
      ({ rows, subjectRows } = await runAggregate(false))
    }

    const r = rows[0]
    res.json({
      eligible:      Number(r.eligible),
      medicalReview: Number(r.medical),
      notEligible:   Number(r.not_eligible),
      total:         Number(r.total),
      bySubject:     subjectRows.map(s => ({
        subject:       s.subject,
        eligible:      Number(s.eligible),
        medicalReview: Number(s.medical_review),
        notEligible:   Number(s.not_eligible),
      })),
    })
  } catch (err) { next(err) }
})

/* ── GET /:studentId/documents ──────────────────────────────────────────── */
router.get('/:studentId/documents', async (req, res, next) => {
  try {
    const studentId = parseInt(req.params.studentId, 10)
    if (isNaN(studentId)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'studentId must be integer' })
    const { rows } = await query(
      `SELECT doc_id, file_name, file_type, uploaded_at FROM medical_document WHERE student_id=$1 ORDER BY uploaded_at DESC`,
      [studentId]
    )
    res.json(rows)
  } catch (err) { next(err) }
})

/* ── PATCH /:studentId/:subjectId/status ────────────────────────────────── */
router.patch('/:studentId/:subjectId/status', async (req, res, next) => {
  const client = await pool.connect()
  try {
    const studentId = parseInt(req.params.studentId, 10)
    const subjectId = parseInt(req.params.subjectId, 10)
    if (isNaN(studentId) || isNaN(subjectId))
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'studentId and subjectId must be integers' })
    const { newStatus, reason, changedBy } = req.body || {}
    const VALID = ['Eligible', 'Medical Review', 'Not Eligible']
    if (!VALID.includes(newStatus))
      return res.status(400).json({ error: 'BAD_REQUEST', message: `newStatus must be one of ${VALID.join(', ')}` })
    if (!reason || !String(reason).trim())
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'reason is required' })

    await client.query('BEGIN')
    const { rows: existing } = await client.query(
      `SELECT ct_status, hod_status FROM eligibility_list WHERE student_id=$1 AND subject_id=$2 FOR UPDATE`,
      [studentId, subjectId]
    )
    if (!existing.length) {
      await client.query('ROLLBACK')
      return res.status(404).json({ error: 'NOT_FOUND', message: 'eligibility record not found' })
    }
    const oldStatus = deriveStatus(existing[0])

    let ctStatus, hodStatus, approvedAt
    if (newStatus === 'Eligible')            { ctStatus = 'Approved'; hodStatus = 'Approved'; approvedAt = new Date() }
    else if (newStatus === 'Medical Review') { ctStatus = 'Pending';  hodStatus = 'Pending';  approvedAt = null }
    else                                     { ctStatus = 'Rejected'; hodStatus = 'Rejected'; approvedAt = null }

    await client.query(
      `UPDATE eligibility_list SET ct_status=$1, hod_status=$2, approved_at=$3, remarks=$4
        WHERE student_id=$5 AND subject_id=$6`,
      [ctStatus, hodStatus, approvedAt, String(reason).trim(), studentId, subjectId]
    )
    await client.query(
      `INSERT INTO eligibility_status_log (student_id, subject_id, old_status, new_status, reason, changed_by)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [studentId, subjectId, oldStatus, newStatus, String(reason).trim(), changedBy || 'Unknown']
    )
    await client.query('COMMIT')
    res.json({ success: true, newStatus, oldStatus })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    next(err)
  } finally {
    client.release()
  }
})

/* ── POST /eligibility/import ─────────────────────────────────────────── */
const multer = require('multer')
const XLSX   = require('xlsx')

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } })

/* ── POST /:studentId/documents ─────────────────────────────────────────── */
router.post('/:studentId/documents', upload.single('file'), async (req, res, next) => {
  try {
    const studentId = parseInt(req.params.studentId, 10)
    if (isNaN(studentId)) return res.status(400).json({ error: 'BAD_REQUEST', message: 'studentId must be integer' })
    if (!req.file) return res.status(400).json({ error: 'BAD_REQUEST', message: 'file field is required' })
    const adminId = req.body.adminId ? parseInt(req.body.adminId, 10) : null
    const { rows } = await query(
      `INSERT INTO medical_document (student_id, file_name, file_type, file_data, uploaded_by_admin_id)
       VALUES ($1,$2,$3,$4,$5) RETURNING doc_id, file_name, file_type, uploaded_at`,
      [studentId, req.file.originalname, req.file.mimetype, req.file.buffer, adminId || null]
    )
    res.status(201).json(rows[0])
  } catch (err) { next(err) }
})

router.post('/import', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file || !req.file.size) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'file field is required' })
    }

    let data
    try {
      const wb = XLSX.read(req.file.buffer, { type: 'buffer' })
      const ws = wb.Sheets[wb.SheetNames[0]]
      if (!ws) throw new Error('empty workbook')
      data = XLSX.utils.sheet_to_json(ws, { defval: '' })
    } catch {
      return res.status(400).json({
        error: 'BAD_REQUEST',
        message: 'Could not read the file. Upload a valid CSV or Excel workbook (.csv, .xlsx, .xls) with a header row.',
      })
    }
    if (!Array.isArray(data) || data.length === 0) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'No data rows found in the file.' })
    }

    // Normalize header names
    const normalise = (obj) => {
      const out = {}
      for (const [k, v] of Object.entries(obj)) {
        out[k.trim().toLowerCase().replace(/\s+/g, '_')] = v
      }
      return out
    }

    const SEM_ROMAN = { I:1, II:2, III:3, IV:4, V:5, VI:6, VII:7, VIII:8 }

    // Department lookup (case-insensitive on dept_code)
    const { rows: deptRows } = await query('SELECT dept_id, dept_code FROM department')
    const deptByLower = new Map(deptRows.map(d => [d.dept_code.toLowerCase(), d.dept_id]))

    const importedUsns = []
    const errors = []
    let imported = 0
    let duplicates = 0

    for (let i = 0; i < data.length; i++) {
      const rowNo = i + 1
      const r = normalise(data[i])

      const usn        = String(r['usn'] ?? '').trim()
      const name       = String(r['student_name'] ?? '').trim()
      const deptInput  = String(r['department'] ?? '').trim()
      const semRaw     = String(r['semester'] ?? '').trim().toUpperCase()
      const semNum     = SEM_ROMAN[semRaw] ?? parseInt(semRaw, 10)
      const subCode    = String(r['subject_code'] ?? '').trim()
      const subName    = String(r['subject_name'] ?? '').trim()
      const attendance = parseFloat(String(r['attendance'] ?? '').trim())
      const internal   = parseFloat(String(r['internal_(50)'] ?? r['internal'] ?? '').trim())
      const cca        = parseFloat(String(r['cca_(50)'] ?? r['cca'] ?? '').trim())
      const admissionNo = String(r['admission_no'] ?? r['admissionno'] ?? '').trim()
      const emailIn     = String(r['email'] ?? '').trim()
      const batchYear   = parseInt(String(r['batch_year'] ?? '').trim(), 10)
      const academicYear = String(r['academic_year'] ?? '').trim().replace(/\u2013/g, '-') || '2024-25'

      // ── Row validation ──────────────────────────────────────────────────
      if (!usn) { errors.push({ row: rowNo, message: 'USN is required' }); continue }
      if (usn.length > 20) { errors.push({ row: rowNo, message: 'USN must be at most 20 characters' }); continue }
      if (!name) { errors.push({ row: rowNo, message: 'Student Name is required' }); continue }
      const deptId = deptByLower.get(deptInput.toLowerCase())
      if (!deptId) { errors.push({ row: rowNo, message: `Unknown department "${deptInput || '(blank)'}" — must match an existing department code` }); continue }
      if (isNaN(semNum) || semNum < 1 || semNum > 8) { errors.push({ row: rowNo, message: 'Semester must be a number between 1 and 8' }); continue }
      if (!subCode) { errors.push({ row: rowNo, message: 'Subject Code is required' }); continue }
      if (!subName) { errors.push({ row: rowNo, message: 'Subject Name is required' }); continue }
      if (isNaN(attendance) || attendance < 0 || attendance > 100) { errors.push({ row: rowNo, message: 'Attendance must be a number between 0 and 100' }); continue }
      if (isNaN(internal) || internal < 0 || internal > 50) { errors.push({ row: rowNo, message: 'Internal (50) must be a number between 0 and 50' }); continue }
      if (isNaN(cca) || cca < 0 || cca > 50) { errors.push({ row: rowNo, message: 'CCA (50) must be a number between 0 and 50' }); continue }

      // ── Per-row transaction ─────────────────────────────────────────────
      const client = await pool.connect()
      try {
        await client.query('BEGIN')

        // Duplicate USN → skip
        const { rows: existing } = await client.query(
          'SELECT student_id FROM student WHERE usn = $1',
          [usn]
        )
        if (existing.length) {
          await client.query('ROLLBACK')
          duplicates++
          continue
        }

        // A faculty row is required for student_academic_performance
        const { rows: facRows } = await client.query(
          'SELECT faculty_id FROM faculty WHERE dept_id = $1 ORDER BY faculty_id LIMIT 1',
          [deptId]
        )
        if (!facRows.length) {
          await client.query('ROLLBACK')
          errors.push({ row: rowNo, message: `No faculty exists in department "${deptInput}" to attach the academic record` })
          continue
        }
        const facultyId = facRows[0].faculty_id

        // Subject: reuse by code, then by (dept, name, semester); else create
        let subjectId
        const { rows: byCode } = await client.query(
          'SELECT subject_id FROM subject WHERE subject_code = $1',
          [subCode]
        )
        if (byCode.length) {
          subjectId = byCode[0].subject_id
        } else {
          const { rows: byName } = await client.query(
            'SELECT subject_id FROM subject WHERE dept_id = $1 AND subject_name = $2 AND semester = $3',
            [deptId, subName, semNum]
          )
          if (byName.length) {
            subjectId = byName[0].subject_id
          } else {
            const { rows: insSub } = await client.query(
              `INSERT INTO subject (subject_code, subject_name, dept_id, semester, credits, subject_type)
               VALUES ($1,$2,$3,$4,3,'Theory') RETURNING subject_id`,
              [subCode, subName, deptId, semNum]
            )
            subjectId = insSub[0].subject_id
          }
        }

        // Student (new — duplicates already skipped)
        const genAdmission = admissionNo || `IMP${Date.now().toString(36)}${rowNo}`
        const genEmail = emailIn || `${usn.toLowerCase()}@svce.edu`
        const { rows: insStu } = await client.query(
          `INSERT INTO student (usn, admission_no, email, dept_id, full_name, course_name, batch_year, semester, academic_year)
           VALUES ($1,$2,$3,$4,$5,'B.E.',$6,$7,$8) RETURNING student_id`,
          [usn, genAdmission, genEmail, deptId, name, isNaN(batchYear) ? 2024 : batchYear, semNum, academicYear]
        )
        const studentId = insStu[0].student_id

        // Academic performance
        await client.query(
          `INSERT INTO student_academic_performance
             (student_id, subject_id, faculty_id, academic_year, semester, assignment_type, ia_marks, assignment_marks, attendance_pct, is_submitted)
           VALUES ($1,$2,$3,$4,$5,'Import',$6,$7,$8,TRUE)`,
          [studentId, subjectId, facultyId, academicYear, semNum, internal, cca, attendance]
        )

        // Eligibility (derived via the seed rule)
        const marksOK = (internal + cca) >= 40
        const attOK   = attendance >= 75
        let ctStatus, hodStatus
        if (marksOK && attOK)      { ctStatus = 'Approved'; hodStatus = 'Approved' }
        else if (attendance >= 60) { ctStatus = 'Pending';  hodStatus = 'Pending'  }
        else                       { ctStatus = 'Rejected'; hodStatus = 'Rejected' }

        await client.query(
          `INSERT INTO eligibility_list
             (student_id, subject_id, academic_year, semester, marks_ok, attendance_ok, ct_status, hod_status, remarks, approved_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           ON CONFLICT (student_id, subject_id, academic_year, semester) DO UPDATE
             SET marks_ok = EXCLUDED.marks_ok,
                 attendance_ok = EXCLUDED.attendance_ok,
                 ct_status = EXCLUDED.ct_status,
                 hod_status = EXCLUDED.hod_status,
                 remarks = EXCLUDED.remarks`,
          [
            studentId, subjectId, academicYear, semNum,
            marksOK, attOK, ctStatus, hodStatus,
            'Imported via Import Student Data',
            ctStatus === 'Approved' ? new Date() : null,
          ]
        )

        await client.query('COMMIT')
        imported++
        importedUsns.push(usn)
      } catch (rowErr) {
        await client.query('ROLLBACK').catch(() => {})
        errors.push({ row: rowNo, message: rowErr.message || 'database error while inserting this row' })
      } finally {
        client.release()
      }
    }

    res.json({ imported, duplicates, errors, importedUsns })
  } catch (err) { next(err) }
})

module.exports = router

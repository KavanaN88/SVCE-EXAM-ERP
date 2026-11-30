/**
 * eligibility.js — eligibility data-check endpoints.
 *
 * GET  /eligibility/records              → eligibility records (filterable)
 * GET  /eligibility/summary              → aggregated counts
 * GET  /eligibility/:studentId/documents → list student medical documents
 * POST /eligibility/:studentId/documents → upload a medical document
 * PATCH /eligibility/:studentId/:subjectId/status → change eligibility status
 * POST /eligibility/import               → (placeholder) file upload handler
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

    const baseParams = [department, semNum]
    let baseWhere = `WHERE d.dept_code = $1 AND e.semester = $2`
    if (academic_year) {
      baseWhere += ` AND e.academic_year = $3`
      baseParams.push(academic_year)
    }

    const { rows } = await query(
      `SELECT
         COUNT(*) FILTER (WHERE ct_status='Approved' AND hod_status='Approved') AS eligible,
         COUNT(*) FILTER (WHERE ct_status='Pending'  OR hod_status='Pending')  AS medical,
         COUNT(*) FILTER (WHERE ct_status='Rejected' OR hod_status='Rejected') AS not_eligible,
         COUNT(*) AS total
       FROM eligibility_list e
       JOIN student s ON s.student_id = e.student_id
       JOIN department d ON d.dept_id = s.dept_id
      ${baseWhere}`,
      baseParams,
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
      ${baseWhere}
      GROUP BY sub.subject_name
      ORDER BY sub.subject_name`,
      baseParams,
    )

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
    if (!req.file) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'file field is required' })
    }

    const wb = XLSX.read(req.file.buffer, { type: 'buffer' })
    const ws = wb.Sheets[wb.SheetNames[0]]
    const data = XLSX.utils.sheet_to_json(ws, { defval: '' })

    // Normalize header names
    const normalise = (obj) => {
      const out = {}
      for (const [k, v] of Object.entries(obj)) {
        out[k.trim().toLowerCase().replace(/\s+/g, '_')] = v
      }
      return out
    }

    const SEM_ROMAN = { I:1,II:2,III:3,IV:4,V:5,VI:6,VII:7,VIII:8 }

    const records = []
    for (const raw of data) {
      const r = normalise(raw)
      const usn        = String(r['usn'] || '').trim()
      const name       = String(r['student_name'] || '').trim()
      const dept       = String(r['department'] || '').trim()
      const semRaw     = String(r['semester'] || '').trim().toUpperCase()
      const semNum     = SEM_ROMAN[semRaw] || parseInt(semRaw, 10) || null
      const subCode    = String(r['subject_code'] || '').trim()
      const subName    = String(r['subject_name'] || '').trim()
      const attendance = parseFloat(r['attendance'] || 0)
      const internal   = parseFloat(r['internal_(50)'] || r['internal'] || 0)
      const cca        = parseFloat(r['cca_(50)'] || r['cca'] || 0)

      if (!usn) continue

      records.push({
        usn,
        name,
        department: dept,
        semester:   semNum,
        subjectCode: subCode,
        subject:    subName,
        attendance,
        internal,
        cca,
        medical:    '–',
        status:     (attendance >= 75 && (internal + cca) >= 40) ? 'Eligible'
                     : (attendance >= 60) ? 'Medical Review' : 'Not Eligible',
        reason: '–',
      })
    }

    res.json(records)
  } catch (err) { next(err) }
})

module.exports = router

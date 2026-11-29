/**
 * fees.js — fee management endpoints.
 *
 * GET  /fees/records   → paginated fee records with optional filters
 * GET  /fees/summary   → aggregated stats
 * POST /fees/notify    → send payment reminders (logs to console in demo)
 */
const express = require('express')
const { query } = require('../db/pool')

const router = express.Router()

function mapStatus(s) {
  if (s === 'Paid') return 'Paid'
  if (s === 'Overdue') return 'Overdue'
  return 'Pending'
}
function statusColor(s) {
  if (s === 'Paid')    return '#3d8563'
  if (s === 'Overdue') return '#c0392b'
  return '#e67e22'
}
function fmt(n) {
  return '\u20B9' + Number(n).toLocaleString('en-IN')
}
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

router.get('/records', async (req, res, next) => {
  try {
    const { search, sem, sec, status } = req.query
    const conditions = []
    const params = []
    let p = 1

    if (sem) {
      const semNum = /^[IVX]+$/.test(String(sem)) ? romanToInt(sem) : parseInt(sem, 10)
      conditions.push(`s.semester = $${p++}`)
      params.push(isNaN(semNum) ? sem : semNum)
    }
    if (sec) {
      conditions.push(`s.section ILIKE $${p++}`)
      params.push(sec)
    }
    if (status && status !== 'All') {
      conditions.push(`f.payment_status ILIKE $${p++}`)
      params.push(status)
    }
    if (search) {
      conditions.push(`(s.usn ILIKE $${p} OR s.full_name ILIKE $${p} OR f.payment_status ILIKE $${p})`)
      params.push(`%${search}%`)
      p++
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''
    const sql = `
      SELECT s.usn, s.full_name AS name, s.semester, s.section,
             f.total_amount, f.paid_amount,
             (f.total_amount - f.paid_amount) AS balance_amount,
             f.payment_status
        FROM fee f
        JOIN student s ON s.student_id = f.student_id
       ${where}
       ORDER BY s.usn`

    const { rows } = await query(sql, params)
    res.json(rows.map(r => ({
      usn:     r.usn,
      name:    r.name,
      sem:     SEM_ROMAN[r.semester] || String(r.semester),
      sec:     r.section,
      fee:     fmt(r.total_amount),
      paid:    fmt(r.paid_amount),
      balance: fmt(r.balance_amount),
      status:  mapStatus(r.payment_status),
      notify:  r.payment_status !== 'Paid',
      color:   statusColor(mapStatus(r.payment_status)),
    })))
  } catch (err) { next(err) }
})

router.get('/summary', async (_req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT
        COUNT(*) FILTER (WHERE payment_status='Paid')    AS paid_count,
        COALESCE(SUM(paid_amount) FILTER (WHERE payment_status='Paid'), 0) AS paid_amount,
        COUNT(*) FILTER (WHERE payment_status='Pending') AS pending_count,
        COALESCE(SUM(total_amount - paid_amount) FILTER (WHERE payment_status='Pending'), 0) AS pending_balance,
        COUNT(*) FILTER (WHERE payment_status='Overdue') AS overdue_count,
        COALESCE(SUM(total_amount - paid_amount) FILTER (WHERE payment_status='Overdue'), 0) AS overdue_balance,
        COUNT(*) AS total_count,
        COALESCE(SUM(total_amount), 0) AS total_fees
      FROM fee`)
    const r = rows[0]
    res.json({
      paidCount:      Number(r.paid_count),
      paidAmount:     Number(r.paid_amount),
      pendingCount:   Number(r.pending_count),
      pendingBalance: Number(r.pending_balance),
      overdueCount:   Number(r.overdue_count),
      overdueBalance: Number(r.overdue_balance),
      totalCount:     Number(r.total_count),
      totalFees:      Number(r.total_fees),
    })
  } catch (err) { next(err) }
})

router.post('/notify', (req, res, next) => {
  try {
    const { usns, type } = req.body || {}
    if (!Array.isArray(usns) || !usns.length) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'usns must be a non-empty array' })
    }
    if (!['student', 'classteacher', 'all'].includes(type)) {
      return res.status(400).json({ error: 'BAD_REQUEST', message: 'type must be student | classteacher | all' })
    }
    console.log(`[fees/notify] type=${type}, usns=${usns.join(', ')}`)
    res.sendStatus(204)
  } catch (err) { next(err) }
})

module.exports = router

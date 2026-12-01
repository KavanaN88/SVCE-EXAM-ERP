const express = require('express')
const { query } = require('../db/pool')

const router = express.Router()

const SEM_ROMAN = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
  8: 'VIII',
}

function romanToInt(value) {
  const map = { I: 1, V: 5, X: 10 }
  let result = 0

  for (let i = 0; i < value.length; i++) {
    const current = map[value[i]]
    const next = map[value[i + 1]] || 0
    result += current < next ? -current : current
  }

  return result
}

function formatAmount(value) {
  return '₹' + Number(value || 0).toLocaleString('en-IN')
}

/* GET /api/v1/fees/records */
router.get('/records', async (req, res, next) => {
  try {
    const {
      search = '',
      sem = '',
      sec = '',
      status = '',
      academicYear = '',
      sortBy = 'usn',
      sortOrder = 'asc',
    } = req.query

    const conditions = []
    const params = []

    function addCondition(sql, value) {
      params.push(value)
      conditions.push(sql.replace('?', `$${params.length}`))
    }

    if (sem) {
      const semester = /^[IVX]+$/i.test(String(sem))
        ? romanToInt(String(sem).toUpperCase())
        : Number(sem)

      addCondition('s.semester = ?', semester)
    }

    if (sec) {
      addCondition('s.section ILIKE ?', sec)
    }

    if (academicYear) {
      addCondition('f.academic_year = ?', academicYear)
    }

    if (search.trim()) {
      params.push(`%${search.trim()}%`)
      const p = params.length

      conditions.push(
        `(s.usn ILIKE $${p} OR s.full_name ILIKE $${p})`
      )
    }

    const where = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : ''

    // Only allow known database columns for sorting.
    const sortColumns = {
      usn: 's.usn',
      name: 's.full_name',
      sem: 's.semester',
      sec: 's.section',
      fee: 'total_fee',
      paid: 'paid_amount',
      balance: 'balance_amount',
      status: 'payment_status',
    }

    const orderColumn = sortColumns[sortBy] || 's.usn'
    const orderDirection =
      String(sortOrder).toLowerCase() === 'desc' ? 'DESC' : 'ASC'

    const having = status
      ? `HAVING
          CASE
            WHEN SUM(f.paid_amount) >= SUM(f.total_amount) THEN 'Paid'
            WHEN BOOL_OR(f.payment_status = 'Overdue') THEN 'Overdue'
            ELSE 'Pending'
          END = $${params.length + 1}`
      : ''

    if (status) params.push(status)

    const sql = `
      SELECT
        s.usn,
        s.full_name AS name,
        s.semester,
        s.section,
        SUM(f.total_amount) AS total_fee,
        SUM(f.paid_amount) AS paid_amount,
        SUM(f.total_amount - f.paid_amount) AS balance_amount,

        CASE
          WHEN SUM(f.paid_amount) >= SUM(f.total_amount)
            THEN 'Paid'
          WHEN BOOL_OR(f.payment_status = 'Overdue')
            THEN 'Overdue'
          ELSE 'Pending'
        END AS payment_status

      FROM fee f
      JOIN student s ON s.student_id = f.student_id

      ${where}

      GROUP BY
        s.student_id,
        s.usn,
        s.full_name,
        s.semester,
        s.section

      ${having}

      ORDER BY ${orderColumn} ${orderDirection}
    `

    const { rows } = await query(sql, params)

    res.json(rows.map(row => {
      const paymentStatus = row.payment_status

      return {
        usn: row.usn,
        name: row.name,
        sem: SEM_ROMAN[row.semester] || String(row.semester),
        sec: row.section,
        fee: formatAmount(row.total_fee),
        paid: formatAmount(row.paid_amount),
        balance: formatAmount(row.balance_amount),
        status: paymentStatus,
        notify: paymentStatus !== 'Paid',
      }
    }))
  } catch (error) {
    next(error)
  }
})

/* GET /api/v1/fees/summary */
router.get('/summary', async (_req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT
        COUNT(*) FILTER (
          WHERE payment_status = 'Paid'
        ) AS paid_count,

        COALESCE(SUM(paid_amount) FILTER (
          WHERE payment_status = 'Paid'
        ), 0) AS paid_amount,

        COUNT(*) FILTER (
          WHERE payment_status = 'Pending'
        ) AS pending_count,

        COALESCE(SUM(total_amount - paid_amount) FILTER (
          WHERE payment_status = 'Pending'
        ), 0) AS pending_balance,

        COUNT(*) FILTER (
          WHERE payment_status = 'Overdue'
        ) AS overdue_count,

        COALESCE(SUM(total_amount - paid_amount) FILTER (
          WHERE payment_status = 'Overdue'
        ), 0) AS overdue_balance,

        COUNT(DISTINCT student_id) AS total_count,
        COALESCE(SUM(total_amount), 0) AS total_fees

      FROM fee
    `)

    const row = rows[0]

    res.json({
      paidCount: Number(row.paid_count),
      paidAmount: Number(row.paid_amount),
      pendingCount: Number(row.pending_count),
      pendingBalance: Number(row.pending_balance),
      overdueCount: Number(row.overdue_count),
      overdueBalance: Number(row.overdue_balance),
      totalCount: Number(row.total_count),
      totalFees: Number(row.total_fees),
    })
  } catch (error) {
    next(error)
  }
})

/* POST /api/v1/fees/notify */
router.post('/notify', async (req, res, next) => {
  try {
    const { usns, type } = req.body || {}

    if (!Array.isArray(usns) || usns.length === 0) {
      return res.status(400).json({
        message: 'Please select at least one student.',
      })
    }

    if (!['student', 'classteacher', 'all'].includes(type)) {
      return res.status(400).json({
        message: 'Invalid notification type.',
      })
    }

    // Demo behaviour: record the request in the backend terminal.
    // Connect an email/SMS service here when notification delivery is ready.
    console.log(
      `[Fee Reminder] Type: ${type}; Students: ${usns.join(', ')}`
    )

    res.sendStatus(204)
  } catch (error) {
    next(error)
  }
})

module.exports = router
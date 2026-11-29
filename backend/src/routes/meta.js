/**
 * meta.js — database metadata endpoints.
 *
 * GET /meta/tables              → all table names
 * GET /meta/tables/:name/columns → columns of one table
 * GET /meta/tables/all/columns  → columns of all tables
 * GET /meta/keys               → primary keys and foreign keys
 * GET /meta/tables/:name/data   → data of a particular table (paginated)
 */
const express = require('express')
const { query } = require('../db/pool')

const router = express.Router()

/* Allowed tables whitelist (prevents information leakage of anything unexpected) */
const TABLES = [
  'admin', 'department', 'hod', 'faculty', 'class_teacher', 'student',
  'subject', 'faculty_subject_assignment', 'student_academic_performance',
  'fee', 'eligibility_list', 'exam', 'total_eligible_list',
  'hall_ticket', 'hall_ticket_subject',
]

const PAGINATED = new Set([
  'student_academic_performance', 'eligibility_list', 'total_eligible_list',
])

router.get('/tables', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT table_name AS name
         FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
        ORDER BY table_name`,
    )
    res.json(rows.map(r => r.name))
  } catch (err) { next(err) }
})

router.get('/tables/all/columns', async (_req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT table_name, column_name, data_type, is_nullable, ordinal_position
         FROM information_schema.columns
        WHERE table_schema = 'public'
        ORDER BY table_name, ordinal_position`,
    )
    const grouped = {}
    for (const r of rows) {
      ;(grouped[r.table_name] = grouped[r.table_name] || []).push({
        name: r.column_name,
        type: r.data_type,
        nullable: r.is_nullable === 'YES',
        position: r.ordinal_position,
      })
    }
    res.json(grouped)
  } catch (err) { next(err) }
})

router.get('/tables/:name/columns', async (req, res, next) => {
  try {
    const name = req.params.name.toLowerCase()
    if (!TABLES.includes(name)) return res.status(404).json({ error: 'NOT_FOUND', message: `Unknown table '${name}'` })
    const { rows } = await query(
      `SELECT column_name, data_type, is_nullable, column_default, ordinal_position
         FROM information_schema.columns
        WHERE table_schema='public' AND table_name=$1
        ORDER BY ordinal_position`,
      [name],
    )
    res.json(rows.map(r => ({
      name: r.column_name,
      type: r.data_type,
      nullable: r.is_nullable === 'YES',
      default: r.column_default,
      position: r.ordinal_position,
    })))
  } catch (err) { next(err) }
})

router.get('/keys', async (_req, res, next) => {
  try {
    const pks = await query(
      `SELECT tc.table_name, kcu.column_name
         FROM information_schema.table_constraints tc
         JOIN information_schema.key_column_usage kcu
           ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
        WHERE tc.constraint_type = 'PRIMARY KEY' AND tc.table_schema='public'
        ORDER BY tc.table_name, kcu.ordinal_position`,
    )
    const fks = await query(
      `SELECT tc.table_name, kcu.column_name, ccu.table_name AS referenced_table,
              ccu.column_name AS referenced_column, tc.constraint_name
         FROM information_schema.table_constraints tc
         JOIN information_schema.key_column_usage kcu
           ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
         JOIN information_schema.constraint_column_usage ccu
           ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema='public'
        ORDER BY tc.table_name`,
    )
    const primaryKeys = {}
    for (const r of pks.rows) (primaryKeys[r.table_name] = primaryKeys[r.table_name] || []).push(r.column_name)
    res.json({ primaryKeys, foreignKeys: fks.rows })
  } catch (err) { next(err) }
})

router.get('/tables/:name/data', async (req, res, next) => {
  try {
    const name = req.params.name.toLowerCase()
    if (!TABLES.includes(name)) return res.status(404).json({ error: 'NOT_FOUND', message: `Unknown table '${name}'` })
    const limit = Math.min(parseInt(req.query.limit, 10) || (PAGINATED.has(name) ? 50 : 500), 1000)
    const offset = Math.max(parseInt(req.query.offset, 10) || 0, 0)
    const count = await query(`SELECT COUNT(*)::int AS total FROM ${name}`)
    const { rows } = await query(`SELECT * FROM ${name} LIMIT $1 OFFSET $2`, [limit, offset])
    res.json({ table: name, total: count.rows[0].total, limit, offset, rows })
  } catch (err) { next(err) }
})

module.exports = router

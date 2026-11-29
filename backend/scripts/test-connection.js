/**
 * test-connection.js — verifies the backend can reach the database.
 * Run: node scripts/test-connection.js
 */
require('dotenv').config()
const { Client } = require('pg')

async function main() {
  const client = new Client({
    host:     process.env.DB_HOST     || 'localhost',
    port:     Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME     || 'svce_exam_erp',
    user:     process.env.DB_USER     || 'postgres',
    password: process.env.DB_PASSWORD || '',
  })

  try {
    await client.connect()
    const { rows } = await client.query('SELECT NOW() AS now, version() AS v')
    console.log('[db-test] Connected at', rows[0].now)
    console.log('[db-test]', rows[0].v.split(',')[0])

    const tables = await client.query(
      `SELECT table_name FROM information_schema.tables
        WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name`,
    )
    console.log('[db-test] tables in public schema:', tables.rows.map(t => t.table_name).join(', ') || '(none)')
    process.exit(0)
  } catch (err) {
    console.error('[db-test] FAILED:', err.message)
    process.exit(1)
  }
}

main()

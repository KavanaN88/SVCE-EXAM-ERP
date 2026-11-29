/**
 * create-db.js — creates the PostgreSQL database if it does not exist.
 * Run once: node scripts/create-db.js
 *
 * Uses the connection settings from backend/.env (DB_* variables).
 * Connects to the 'postgres' maintenance database to issue CREATE DATABASE.
 */
require('dotenv').config()
const { Client } = require('pg')

const dbName = process.env.DB_NAME || 'svce_exam_erp'

async function main() {
  const client = new Client({
    host:     process.env.DB_HOST     || 'localhost',
    port:     Number(process.env.DB_PORT || 5432),
    database: 'postgres',       // connect to default maintenance DB
    user:     process.env.DB_USER     || 'postgres',
    password: process.env.DB_PASSWORD || '',
  })

  try {
    await client.connect()
    const { rows } = await client.query(
      `SELECT 1 FROM pg_database WHERE datname = $1`,
      [dbName],
    )
    if (rows.length === 0) {
      await client.query(`CREATE DATABASE "${dbName}"`)
      console.log(`[create-db] Database '${dbName}' created successfully.`)
    } else {
      console.log(`[create-db] Database '${dbName}' already exists — skipping.`)
    }
  } finally {
    await client.end()
  }
}

main().catch(err => {
  console.error('[create-db] Error:', err.message)
  process.exit(1)
})

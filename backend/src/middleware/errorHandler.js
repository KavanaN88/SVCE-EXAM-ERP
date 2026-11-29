/**
 * errorHandler.js — global Express error middleware.
 */

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  const status = err.status || 500
  const message = err.message || 'Internal server error'
  console.error(`[error] ${status} — ${message}`)
  res.status(status).json({ error: err.code || 'INTERNAL_ERROR', message })
}

module.exports = { errorHandler }

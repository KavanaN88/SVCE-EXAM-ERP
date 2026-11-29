/**
 * swagger.js — OpenAPI 3.0 spec for SVCE Exam ERP API.
 * Served at http://localhost:8080/api/docs
 */

const spec = {
  openapi: '3.0.0',
  info: {
    title: 'SVCE Exam ERP – Backend API',
    version: '1.0.0',
    description:
      'Use this page to **test every endpoint live** against your PostgreSQL database.\n\n' +
      '- Click any endpoint to expand it\n' +
      '- Click **Try it out**\n' +
      '- Fill in any parameters\n' +
      '- Click **Execute** to see the real database response',
  },
  servers: [{ url: '/api/v1', description: 'Local backend (port 8080)' }],
  tags: [
    { name: 'Health',       description: 'Server health check' },
    { name: 'Auth',         description: 'Login · logout · current user' },
    { name: 'Dashboard',    description: 'Timeline, announcements, analytics chart' },
    { name: 'Fees',         description: 'Fee records, summary, reminders' },
    { name: 'Eligibility',  description: 'Eligibility records, summary, file import' },
    { name: 'Hall Ticket',  description: 'Students, generate, statistics' },
    { name: 'Database',     description: 'Table names · columns · keys · raw row data' },
  ],
  paths: {

    // ── HEALTH ────────────────────────────────────────────────────────────
    '/../../health': {
      get: {
        tags: ['Health'],
        summary: 'Server health check',
        description: 'Returns `ok` and server uptime. Use this to confirm the server is running.',
        responses: {
          200: {
            description: 'Server is up',
            content: { 'application/json': { example: { status: 'ok', uptime: 42.3 } } },
          },
        },
      },
    },

    // ── AUTH ──────────────────────────────────────────────────────────────
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login and get a token',
        description: 'Use any seeded email as username. Password can be anything (demo mode).\n\n**Example accounts:**\n- `examcell@svce.edu`\n- `principal@svce.edu`\n- `hod.cse@svce.edu`',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  username: { type: 'string', example: 'examcell@svce.edu' },
                  password: { type: 'string', example: 'password123' },
                },
                required: ['username', 'password'],
              },
            },
          },
        },
        responses: {
          200: { description: 'Token + user profile', content: { 'application/json': { example: { token: 'abc123', user: { id: '2', name: 'Exam Cell Officer', role: 'ExamCell', email: 'examcell@svce.edu' } } } } },
          401: { description: 'Invalid credentials' },
        },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Logout (invalidate token)',
        responses: { 204: { description: 'Logged out' } },
      },
    },
    '/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get current logged-in user',
        responses: { 200: { description: 'User profile' }, 401: { description: 'Not authenticated' } },
      },
    },

    // ── DASHBOARD ─────────────────────────────────────────────────────────
    '/dashboard/timeline': {
      get: {
        tags: ['Dashboard'],
        summary: 'Upcoming exam timeline events',
        description: 'Returns all active timeline events from the database ordered by date.',
        responses: { 200: { description: 'Array of events', content: { 'application/json': { example: [{ date: '2026-11-25', day: '25', month: 'Nov', weekday: 'Tue', title: 'Semester End Examination', description: 'Semester-end exams.' }] } } } },
      },
    },
    '/dashboard/announcements': {
      get: {
        tags: ['Dashboard'],
        summary: 'Active announcements and notices',
        responses: { 200: { description: 'Array of announcements' } },
      },
    },
    '/dashboard/analytics': {
      get: {
        tags: ['Dashboard'],
        summary: 'Eligibility analytics percentages',
        description: 'Reads live counts from `eligibility_list` and returns percentage breakdown.',
        responses: { 200: { description: 'Analytics summary', content: { 'application/json': { example: { eligible: 72.5, medicalPending: 15.0, notEligible: 12.5, totalStudents: 150 } } } } },
      },
    },

    // ── FEES ──────────────────────────────────────────────────────────────
    '/fees/records': {
      get: {
        tags: ['Fees'],
        summary: 'Student fee records',
        description: 'All fee records from the database. Filter by semester, section, status, or free-text search.',
        parameters: [
          { name: 'search', in: 'query', description: 'Search by USN or name', schema: { type: 'string' }, example: '1SV24CSE001' },
          { name: 'sem',    in: 'query', description: 'Semester (roman: III or number: 3)', schema: { type: 'string' }, example: 'V' },
          { name: 'sec',    in: 'query', description: 'Section (A or B)', schema: { type: 'string' }, example: 'A' },
          { name: 'status', in: 'query', description: 'Payment status', schema: { type: 'string', enum: ['Paid', 'Pending', 'Overdue'] } },
        ],
        responses: { 200: { description: 'Fee records array' } },
      },
    },
    '/fees/summary': {
      get: {
        tags: ['Fees'],
        summary: 'Aggregated fee statistics',
        description: 'Returns total counts and amounts for Paid, Pending, and Overdue categories.',
        responses: { 200: { description: 'Summary object', content: { 'application/json': { example: { paidCount: 105, paidAmount: 4410000, pendingCount: 30, pendingBalance: 630000, overdueCount: 15, overdueBalance: 315000, totalCount: 150, totalFees: 6300000 } } } } },
      },
    },
    '/fees/notify': {
      post: {
        tags: ['Fees'],
        summary: 'Send payment reminders',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  usns: { type: 'array', items: { type: 'string' }, example: ['1SV24CSE001', '1SV24CSE002'] },
                  type: { type: 'string', enum: ['student', 'classteacher', 'all'], example: 'student' },
                },
                required: ['usns', 'type'],
              },
            },
          },
        },
        responses: { 204: { description: 'Reminder logged (no content)' } },
      },
    },

    // ── ELIGIBILITY ───────────────────────────────────────────────────────
    '/eligibility/records': {
      get: {
        tags: ['Eligibility'],
        summary: 'Eligibility records',
        description: 'Returns student eligibility data from the database. Filter by department, semester, subject, status, or search.',
        parameters: [
          { name: 'department', in: 'query', description: 'Department code', schema: { type: 'string', enum: ['CSE', 'ECE', 'MECH', 'CIVIL', 'EEE'] }, example: 'CSE' },
          { name: 'semester',   in: 'query', description: 'Semester number (1–8)', schema: { type: 'integer' }, example: 3 },
          { name: 'subject',    in: 'query', description: 'Subject name or "All Subjects"', schema: { type: 'string' }, example: 'All Subjects' },
          { name: 'status',     in: 'query', description: 'Eligibility status', schema: { type: 'string', enum: ['Eligible', 'Medical Review', 'Not Eligible', 'All'] } },
          { name: 'search',     in: 'query', description: 'Search USN or name', schema: { type: 'string' }, example: '1SV24CSE006' },
        ],
        responses: { 200: { description: 'Eligibility records array' } },
      },
    },
    '/eligibility/summary': {
      get: {
        tags: ['Eligibility'],
        summary: 'Eligibility counts for a dept + semester',
        parameters: [
          { name: 'department', in: 'query', required: true, schema: { type: 'string' }, example: 'CSE' },
          { name: 'semester',   in: 'query', required: true, schema: { type: 'integer' }, example: 3 },
        ],
        responses: { 200: { description: 'Counts: eligible / medicalReview / notEligible / total' } },
      },
    },
    '/eligibility/import': {
      post: {
        tags: ['Eligibility'],
        summary: 'Upload Excel / CSV file',
        description: 'Upload a .xlsx or .csv file. Returns parsed eligibility records.',
        requestBody: {
          required: true,
          content: {
            'multipart/form-data': {
              schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } }, required: ['file'] },
            },
          },
        },
        responses: { 200: { description: 'Parsed records array' } },
      },
    },

    // ── HALL TICKET ───────────────────────────────────────────────────────
    '/hallticket/students': {
      get: {
        tags: ['Hall Ticket'],
        summary: 'Eligible students for hall ticket generation',
        parameters: [
          { name: 'year',       in: 'query', schema: { type: 'string' }, example: '2024-25' },
          { name: 'semester',   in: 'query', schema: { type: 'string' }, example: 'III' },
          { name: 'department', in: 'query', schema: { type: 'string', enum: ['CSE','ECE','MECH','CIVIL','EEE'] }, example: 'CSE' },
          { name: 'programme',  in: 'query', schema: { type: 'string' }, example: 'B.E.' },
        ],
        responses: { 200: { description: 'Array of students with subjects and status' } },
      },
    },
    '/hallticket/generate': {
      post: {
        tags: ['Hall Ticket'],
        summary: 'Mark selected students as Generated',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { type: 'object', properties: { studentIds: { type: 'array', items: { type: 'string' } } }, required: ['studentIds'] },
            },
          },
        },
        responses: { 200: { description: '{ generated: number }' } },
      },
    },
    '/hallticket/stats': {
      get: {
        tags: ['Hall Ticket'],
        summary: 'Hall ticket statistics',
        parameters: [
          { name: 'year',       in: 'query', schema: { type: 'string' }, example: '2024-25' },
          { name: 'semester',   in: 'query', schema: { type: 'string' }, example: 'III' },
          { name: 'department', in: 'query', schema: { type: 'string' }, example: 'CSE' },
        ],
        responses: { 200: { description: 'total / eligible / pendingVerification / generated' } },
      },
    },

    // ── DATABASE META ─────────────────────────────────────────────────────
    '/meta/tables': {
      get: {
        tags: ['Database'],
        summary: '① List all 15 table names',
        responses: { 200: { description: 'Array of table name strings', content: { 'application/json': { example: ['admin','department','hod','faculty','class_teacher','student','subject','faculty_subject_assignment','student_academic_performance','fee','eligibility_list','exam','total_eligible_list','hall_ticket','hall_ticket_subject'] } } } },
      },
    },
    '/meta/tables/all/columns': {
      get: {
        tags: ['Database'],
        summary: '② Columns of ALL 15 tables',
        description: 'Returns every column name, data type, nullable flag for all tables at once.',
        responses: { 200: { description: 'Object keyed by table name' } },
      },
    },
    '/meta/keys': {
      get: {
        tags: ['Database'],
        summary: '③ Primary keys and foreign keys',
        description: 'Returns all primary keys grouped by table, and all foreign key relationships.',
        responses: { 200: { description: '{ primaryKeys: {tableName: [cols]}, foreignKeys: [{table, column, referenced_table, referenced_column}] }' } },
      },
    },
    '/meta/tables/{name}/columns': {
      get: {
        tags: ['Database'],
        summary: '④ Columns of a specific table',
        parameters: [{
          name: 'name', in: 'path', required: true,
          schema: { type: 'string', enum: ['admin','department','hod','faculty','class_teacher','student','subject','faculty_subject_assignment','student_academic_performance','fee','eligibility_list','exam','total_eligible_list','hall_ticket','hall_ticket_subject'] },
          example: 'student',
        }],
        responses: { 200: { description: 'Column details array' }, 404: { description: 'Unknown table' } },
      },
    },
    '/meta/tables/{name}/data': {
      get: {
        tags: ['Database'],
        summary: '⑤ Row data from a specific table',
        description: 'View actual rows from any of the 15 tables. Supports pagination with `limit` and `offset`.',
        parameters: [
          {
            name: 'name', in: 'path', required: true,
            schema: { type: 'string', enum: ['admin','department','hod','faculty','class_teacher','student','subject','faculty_subject_assignment','student_academic_performance','fee','eligibility_list','exam','total_eligible_list','hall_ticket','hall_ticket_subject'] },
            example: 'student',
          },
          { name: 'limit',  in: 'query', schema: { type: 'integer', default: 50  }, example: 20 },
          { name: 'offset', in: 'query', schema: { type: 'integer', default: 0   }, example: 0  },
        ],
        responses: { 200: { description: '{ table, total, limit, offset, rows[] }' } },
      },
    },
  },
}

module.exports = spec

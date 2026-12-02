/**
 * schema.js — DDL for the 15-table schema, executed idempotently at startup
 * (CREATE TABLE IF NOT EXISTS, so it never drops or alters existing tables).
 */
const { query } = require('./pool')

const DDL = `
CREATE TABLE IF NOT EXISTS admin (
    admin_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    admin_code VARCHAR(30) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role_type VARCHAR(50),
    status VARCHAR(20) DEFAULT 'Active'
);

CREATE TABLE IF NOT EXISTS department (
    dept_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    dept_code VARCHAR(20) UNIQUE NOT NULL,
    dept_name VARCHAR(100) UNIQUE NOT NULL,
    hod_id INTEGER,
    dean_name VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS hod (
    hod_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_code VARCHAR(30) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    dept_id INTEGER NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    authority_level VARCHAR(50),
    CONSTRAINT fk_hod_department FOREIGN KEY (dept_id) REFERENCES department(dept_id)
);

CREATE TABLE IF NOT EXISTS faculty (
    faculty_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    faculty_code VARCHAR(30) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    dept_id INTEGER NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    FOREIGN KEY (dept_id) REFERENCES department(dept_id)
);

CREATE TABLE IF NOT EXISTS class_teacher (
    class_teacher_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    faculty_id INTEGER NOT NULL,
    dept_id INTEGER NOT NULL,
    semester INTEGER NOT NULL,
    section VARCHAR(10) NOT NULL,
    batch_year INTEGER NOT NULL,
    FOREIGN KEY (faculty_id) REFERENCES faculty(faculty_id),
    FOREIGN KEY (dept_id) REFERENCES department(dept_id),
    UNIQUE (dept_id, semester, section, batch_year)
);

CREATE TABLE IF NOT EXISTS student (
    student_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usn VARCHAR(20) UNIQUE NOT NULL,
    admission_no VARCHAR(30) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    dept_id INTEGER NOT NULL,
    admitted_by_admin_id INTEGER,
    full_name VARCHAR(100) NOT NULL,
    course_name VARCHAR(100),
    batch_year INTEGER,
    semester INTEGER,
    section VARCHAR(10),
    academic_year VARCHAR(20),
    student_status VARCHAR(20) DEFAULT 'Active',
    FOREIGN KEY (dept_id) REFERENCES department(dept_id),
    FOREIGN KEY (admitted_by_admin_id) REFERENCES admin(admin_id)
);

CREATE TABLE IF NOT EXISTS subject (
    subject_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    subject_code VARCHAR(20) UNIQUE NOT NULL,
    subject_name VARCHAR(100) NOT NULL,
    dept_id INTEGER NOT NULL,
    semester INTEGER NOT NULL,
    credits INTEGER,
    subject_type VARCHAR(30),
    FOREIGN KEY (dept_id) REFERENCES department(dept_id),
    UNIQUE (dept_id, subject_name, semester)
);

CREATE TABLE IF NOT EXISTS faculty_subject_assignment (
    assignment_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    faculty_id INTEGER NOT NULL,
    subject_id INTEGER NOT NULL,
    dept_id INTEGER NOT NULL,
    semester INTEGER NOT NULL,
    section VARCHAR(10) NOT NULL,
    batch_year INTEGER NOT NULL,
    FOREIGN KEY (faculty_id) REFERENCES faculty(faculty_id),
    FOREIGN KEY (subject_id) REFERENCES subject(subject_id),
    FOREIGN KEY (dept_id) REFERENCES department(dept_id),
    UNIQUE (faculty_id, subject_id, dept_id, semester, section, batch_year)
);

CREATE TABLE IF NOT EXISTS student_academic_performance (
    perf_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id INTEGER NOT NULL,
    subject_id INTEGER NOT NULL,
    faculty_id INTEGER NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    semester INTEGER NOT NULL,
    assignment_type VARCHAR(50) NOT NULL,
    ia_marks NUMERIC(5,2),
    assignment_marks NUMERIC(5,2),
    attendance_pct NUMERIC(5,2),
    is_submitted BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (student_id) REFERENCES student(student_id),
    FOREIGN KEY (subject_id) REFERENCES subject(subject_id),
    FOREIGN KEY (faculty_id) REFERENCES faculty(faculty_id),
    CHECK (attendance_pct IS NULL OR attendance_pct BETWEEN 0 AND 100),
    CHECK (ia_marks IS NULL OR ia_marks >= 0),
    CHECK (assignment_marks IS NULL OR assignment_marks >= 0),
    UNIQUE (student_id, subject_id, faculty_id, academic_year, semester, assignment_type)
);

CREATE TABLE IF NOT EXISTS fee (
    fee_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    receipt_no VARCHAR(30) UNIQUE NOT NULL,
    student_id INTEGER NOT NULL,
    subject_id INTEGER NOT NULL,
    verified_by_admin_id INTEGER,
    academic_year VARCHAR(20) NOT NULL,
    semester INTEGER NOT NULL,
    fee_category VARCHAR(50),
    total_amount NUMERIC(10,2) NOT NULL,
    paid_amount NUMERIC(10,2) DEFAULT 0,
    payment_status VARCHAR(20) DEFAULT 'Pending',
    FOREIGN KEY (student_id) REFERENCES student(student_id),
    FOREIGN KEY (subject_id) REFERENCES subject(subject_id),
    FOREIGN KEY (verified_by_admin_id) REFERENCES admin(admin_id),
    CHECK (total_amount >= 0),
    CHECK (paid_amount >= 0 AND paid_amount <= total_amount)
);

CREATE TABLE IF NOT EXISTS eligibility_list (
    eligibility_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id INTEGER NOT NULL,
    subject_id INTEGER NOT NULL,
    class_teacher_id INTEGER,
    hod_id INTEGER,
    academic_year VARCHAR(20) NOT NULL,
    semester INTEGER NOT NULL,
    marks_ok BOOLEAN DEFAULT FALSE,
    attendance_ok BOOLEAN DEFAULT FALSE,
    academic_fee_ok BOOLEAN DEFAULT FALSE,
    subject_no_due BOOLEAN DEFAULT FALSE,
    ct_status VARCHAR(20) DEFAULT 'Pending',
    hod_status VARCHAR(20) DEFAULT 'Pending',
    remarks TEXT,
    approved_at TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES student(student_id),
    FOREIGN KEY (subject_id) REFERENCES subject(subject_id),
    FOREIGN KEY (class_teacher_id) REFERENCES class_teacher(class_teacher_id),
    FOREIGN KEY (hod_id) REFERENCES hod(hod_id),
    UNIQUE (student_id, subject_id, academic_year, semester)
);

CREATE TABLE IF NOT EXISTS exam (
    exam_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    exam_code VARCHAR(30) UNIQUE NOT NULL,
    exam_name VARCHAR(100) NOT NULL,
    exam_type VARCHAR(30),
    academic_year VARCHAR(20) NOT NULL,
    semester INTEGER NOT NULL,
    exam_date DATE,
    start_time TIME,
    end_time TIME,
    room_no VARCHAR(20),
    CHECK (end_time IS NULL OR start_time IS NULL OR end_time > start_time)
);

CREATE TABLE IF NOT EXISTS total_eligible_list (
    total_elig_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    eligibility_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    subject_id INTEGER NOT NULL,
    exam_id INTEGER NOT NULL,
    exam_fee_status VARCHAR(20) DEFAULT 'Pending',
    final_status VARCHAR(20) DEFAULT 'Pending',
    generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (eligibility_id) REFERENCES eligibility_list(eligibility_id),
    FOREIGN KEY (student_id) REFERENCES student(student_id),
    FOREIGN KEY (subject_id) REFERENCES subject(subject_id),
    FOREIGN KEY (exam_id) REFERENCES exam(exam_id),
    UNIQUE (student_id, subject_id, exam_id)
);

CREATE TABLE IF NOT EXISTS hall_ticket (
    hall_ticket_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    ticket_number VARCHAR(30) UNIQUE NOT NULL,
    student_id INTEGER NOT NULL,
    exam_id INTEGER NOT NULL,
    total_elig_id INTEGER UNIQUE NOT NULL,
    issued_status VARCHAR(20) DEFAULT 'Not Issued',
    issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (student_id) REFERENCES student(student_id),
    FOREIGN KEY (exam_id) REFERENCES exam(exam_id),
    FOREIGN KEY (total_elig_id) REFERENCES total_eligible_list(total_elig_id),
    UNIQUE (student_id, exam_id)
);

CREATE TABLE IF NOT EXISTS hall_ticket_subject (
    ht_subject_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    hall_ticket_id INTEGER NOT NULL,
    subject_id INTEGER NOT NULL,
    exam_date DATE,
    seat_no VARCHAR(20),
    is_permitted BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (hall_ticket_id) REFERENCES hall_ticket(hall_ticket_id),
    FOREIGN KEY (subject_id) REFERENCES subject(subject_id),
    UNIQUE (hall_ticket_id, subject_id)
);

CREATE TABLE IF NOT EXISTS announcement (
    announcement_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    body TEXT,
    deadline DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS timeline_event (
    event_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_date DATE NOT NULL,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE
);

-- department ↔ hod self-reference (added after both tables exist)
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'fk_department_hod'
    ) THEN
        ALTER TABLE department
        ADD CONSTRAINT fk_department_hod
        FOREIGN KEY (hod_id) REFERENCES hod(hod_id);
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS notification (
    notification_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    body TEXT,
    link_type VARCHAR(50),
    link_id INTEGER,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS medical_document (
    doc_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES student(student_id),
    subject_id INTEGER REFERENCES subject(subject_id),
    file_name VARCHAR(200) NOT NULL,
    file_type VARCHAR(50),
    file_data BYTEA,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    uploaded_by_admin_id INTEGER REFERENCES admin(admin_id)
);

CREATE TABLE IF NOT EXISTS eligibility_status_log (
    log_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES student(student_id),
    subject_id INTEGER NOT NULL REFERENCES subject(subject_id),
    old_status VARCHAR(50),
    new_status VARCHAR(50) NOT NULL,
    reason TEXT,
    changed_by VARCHAR(100),
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_settings (
    user_key TEXT NOT NULL,
    setting_key TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_key, setting_key)
);

CREATE TABLE IF NOT EXISTS eligibility_submissions (
    submission_id SERIAL PRIMARY KEY,
    student_id INTEGER REFERENCES student(student_id),
    department_id INTEGER REFERENCES department(dept_id),
    semester INTEGER,
    section VARCHAR(5),
    academic_year VARCHAR(20),
    submitted_by INTEGER,
    submitted_by_role VARCHAR(30),
    proposed_category VARCHAR(30) CHECK (proposed_category IN ('Eligible','Not Eligible','Year-Back')),
    final_category VARCHAR(30),
    approval_status VARCHAR(30) DEFAULT 'Draft' CHECK (approval_status IN ('Draft','Pending','Approved','Rejected','Returned')),
    is_year_back BOOLEAN DEFAULT false,
    hod_remarks TEXT,
    submitted_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS eligibility_submission_subjects (
    id SERIAL PRIMARY KEY,
    submission_id INTEGER REFERENCES eligibility_submissions(submission_id) ON DELETE CASCADE,
    subject_id INTEGER REFERENCES subject(subject_id),
    ia_marks NUMERIC(5,2),
    assignment_marks NUMERIC(5,2),
    attendance_percentage NUMERIC(5,2),
    subject_no_due_status BOOLEAN DEFAULT true,
    remarks TEXT
);

CREATE TABLE IF NOT EXISTS eligibility_approval_logs (
    id SERIAL PRIMARY KEY,
    submission_id INTEGER REFERENCES eligibility_submissions(submission_id),
    hod_id INTEGER,
    action VARCHAR(30) CHECK (action IN ('Approved','Rejected','Returned')),
    remarks TEXT,
    action_timestamp TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE eligibility_list ADD COLUMN IF NOT EXISTS is_year_back BOOLEAN DEFAULT false;
`

async function initSchema() {
  await query(DDL)
}

module.exports = { initSchema }

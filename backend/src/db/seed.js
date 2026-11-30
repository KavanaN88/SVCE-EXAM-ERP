/**
 * seed.js — idempotent seed data so the frontend shows real data immediately.
 * Skips any table that already has rows.
 */
const { query } = require('./pool')

const SEM_ROMAN = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII' }

async function seed() {
  // ── Department ─────────────────────────────────────────────────────────
  const { rows: deptCount } = await query('SELECT COUNT(*)::int AS c FROM department')
  if (deptCount[0].c > 0) return console.log('[seed] department not empty — skipping seed')

  const departments = [
    ['CSE',  'Computer Science and Engineering',  'Dr. Suresh Kumar'],
    ['ECE',  'Electronics and Communication',      'Dr. Lakshmi Narayan'],
    ['MECH', 'Mechanical Engineering',            'Dr. Ravi Shankar'],
    ['CIVIL','Civil Engineering',                  'Dr. Priya Raman'],
    ['EEE',  'Electrical and Electronics',         'Dr. Anand Rao'],
  ]
  for (const [code, name, dean] of departments) {
    await query(
      'INSERT INTO department (dept_code, dept_name, dean_name) VALUES ($1,$2,$3)',
      [code, name, dean],
    )
  }
  const { rows: depts } = await query('SELECT dept_id, dept_code FROM department')
  const deptByCode = Object.fromEntries(depts.map(d => [d.dept_code, d.dept_id]))

  // ── Admin ──────────────────────────────────────────────────────────────
  await query(
    `INSERT INTO admin (admin_code, email, full_name, role_type)
     VALUES ('ADM001','principal@svce.edu','Dr. Ramesh Babu','Principal'),
            ('ADM002','examcell@svce.edu','Exam Cell Officer','ExamCell')`,
  )

  // ── HOD (one per department) ───────────────────────────────────────────
  const hodEmails = {
    CSE:  'hod.cse@svce.edu',
    ECE:  'hod.ece@svce.edu',
    MECH: 'hod.mech@svce.edu',
    CIVIL:'hod.civil@svce.edu',
    EEE:  'hod.eee@svce.edu',
  }
  for (const [code, deptId] of Object.entries(deptByCode)) {
    await query(
      `INSERT INTO hod (employee_code, email, dept_id, full_name, authority_level)
       VALUES ($1,$2,$3,$4,'Full')`,
      [`HOD-${code}`, hodEmails[code], deptId, `HOD of ${code}`],
    )
  }
  const { rows: hods } = await query('SELECT hod_id, dept_id FROM hod')
  for (const h of hods) {
    await query('UPDATE department SET hod_id=$1 WHERE dept_id=$2', [h.hod_id, h.dept_id])
  }

  // ── Faculty (6 per department) ─────────────────────────────────────────
  const firstNames = ['Arun','Bhavana','Chetan','Divya','Eshwar','Farhan','Girish','Harsha','Indira','Jayanth','Kavya','Lokesh','Meena','Naveen','Omkar','Poornima','Rahul','Sneha','Tarun','Uma','Vikram','Waseem','Yash','Zoya']
  const lastNames  = ['Shetty','Rao','Kumar','Nair','Gowda','Iyer','Reddy','Pai','Bhat','Sharma']
  for (const [code, deptId] of Object.entries(deptByCode)) {
    for (let i = 1; i <= 6; i++) {
      const full = `${firstNames[(deptId * 6 + i) % firstNames.length]} ${lastNames[(deptId + i) % lastNames.length]}`
      await query(
        `INSERT INTO faculty (faculty_code, email, dept_id, full_name)
         VALUES ($1,$2,$3,$4)`,
        [`FAC-${code}-${String(i).padStart(2, '0')}`, `fac${i}.${code.toLowerCase()}@svce.edu`, deptId, full],
      )
    }
  }

  // ── Subjects (6 per department, semesters 1..8, cycle through) ────────
  const subjectCatalog = {
    CSE:  ['Data Structures and Algorithms','Operating Systems','Database Management Systems','Computer Networks','Design and Analysis of Algorithms','Machine Learning','Software Engineering','Compiler Design'],
    ECE:  ['Signals and Systems','Digital Electronics','Communication Theory','Microprocessors','VLSI Design','Embedded Systems','Control Systems','Antenna Theory'],
    MECH: ['Thermodynamics','Fluid Mechanics','Machine Design','Heat Transfer','Manufacturing Technology','CAD/CAM','Robotics','Automotive Engineering'],
    CIVIL:['Structural Analysis','Geotechnical Engineering','Transportation Engineering','Environmental Engineering','Concrete Technology','Hydrology','Surveying','Earthquake Engineering'],
    EEE:  ['Circuit Analysis','Electrical Machines','Power Systems','Control Engineering','Instrumentation','Power Electronics','Signal Processing','Renewable Energy'],
  }
  for (const [code, subjects] of Object.entries(subjectCatalog)) {
    const deptId = deptByCode[code]
    for (let sem = 1; sem <= 8; sem++) {
      for (let s = 0; s < 4; s++) {
        const name = subjects[(sem + s) % subjects.length]
        await query(
          `INSERT INTO subject (subject_code, subject_name, dept_id, semester, credits, subject_type)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [`${code}${sem}${String(s + 10)}${String.fromCharCode(65 + (sem % 6))}`, name, deptId, sem, 4, 'Core'],
        )
      }
    }
  }

  // ── Class teachers (per dept, per semester/section) ───────────────────
  const { rows: faculties } = await query('SELECT faculty_id, dept_id, faculty_code FROM faculty')
  let classTeacherCount = 0
  for (const [code, deptId] of Object.entries(deptByCode)) {
    const deptFaculty = faculties.filter(f => f.dept_id === deptId)
    for (let sem = 3; sem <= 8; sem++) {
      for (const sec of ['A', 'B']) {
        const f = deptFaculty[(classTeacherCount++) % deptFaculty.length]
        await query(
          `INSERT INTO class_teacher (faculty_id, dept_id, semester, section, batch_year)
           VALUES ($1,$2,$3,$4,2024)`,
          [f.faculty_id, deptId, sem, sec],
        )
      }
    }
  }

  // ── Students (30 per department, spread across sem 3..8, sections A/B) ─
  const { rows: classTeachers } = await query(
    'SELECT class_teacher_id, dept_id, semester, section FROM class_teacher',
  )
  let studentSeq = 1
  const studentRows = []
  for (const [code, deptId] of Object.entries(deptByCode)) {
    for (let i = 1; i <= 30; i++) {
      const sem = 3 + (i % 6) // 3..8
      const sec = i % 2 === 0 ? 'A' : 'B'
      const fn = firstNames[(studentSeq * 7 + i) % firstNames.length]
      const ln = lastNames[(studentSeq + i * 3) % lastNames.length]
      const usn = `1SV24${code}${String(studentSeq).padStart(3, '0')}`
      const adm = `ADM2024${String(studentSeq).padStart(4, '0')}`
      const email = `${usn.toLowerCase()}@svce.edu`
      const { rows: [st] } = await query(
        `INSERT INTO student (usn, admission_no, email, dept_id, full_name, course_name, batch_year, semester, section, academic_year, student_status)
         VALUES ($1,$2,$3,$4,$5,'B.E.',2024,$6,$7,'2024-25','Active') RETURNING student_id`,
        [usn, adm, email, deptId, `${fn} ${ln}`, sem, sec],
      )
      studentRows.push({ studentId: st.student_id, deptId, deptCode: code, usn, semester: sem, section: sec, batchYear: 2024 })
      studentSeq++
    }
  }

  // ── Student academic performance (per student, per 4 subjects of their sem) ──
  const { rows: allSubjects } = await query('SELECT subject_id, dept_id, semester FROM subject')
  const { rows: allFaculty } = await query('SELECT faculty_id, dept_id FROM faculty')

  for (const s of studentRows) {
    const semSubjects = allSubjects.filter(x => x.dept_id === s.deptId && x.semester === s.semester)
    const semFaculty = allFaculty.filter(f => f.dept_id === s.deptId)
    for (let k = 0; k < semSubjects.length; k++) {
      const subj = semSubjects[k]
      const fac = semFaculty[(k + s.studentId) % semFaculty.length]
      const attendance = 60 + Math.floor(Math.random() * 41)  // 60–100
      const ia = Math.floor(Math.random() * 51)                // 0–50
      const asg = Math.floor(Math.random() * 51)               // 0–50
      await query(
        `INSERT INTO student_academic_performance
         (student_id, subject_id, faculty_id, academic_year, semester, assignment_type, ia_marks, assignment_marks, attendance_pct, is_submitted)
         VALUES ($1,$2,$3,'2024-25',$4,'Internal Assessment',$5,$6,$7,TRUE)`,
        [s.studentId, subj.subject_id, fac.faculty_id, s.semester, ia, asg, attendance],
      )
    }
  }

  // ── Fees (one per student for current semester) ────────────────────────
  let receipt = 1000
  for (const s of studentRows) {
    const semSubjects = allSubjects.filter(x => x.dept_id === s.deptId && x.semester === s.semester)
    const roll = Math.random()
    let total = 42000, paid = 0, status = 'Overdue'
    if (roll < 0.70) { paid = total; status = 'Paid' }
    else if (roll < 0.85) { paid = 21000; status = 'Pending' }
    for (const subj of semSubjects.slice(0, 1)) {
      await query(
        `INSERT INTO fee (receipt_no, student_id, subject_id, academic_year, semester, fee_category, total_amount, paid_amount, payment_status)
         VALUES ($1,$2,$3,'2024-25',$4,'Semester Fee',$5,$6,$7)`,
        [`RCPT-${receipt++}`, s.studentId, subj.subject_id, s.semester, total, paid, status],
      )
    }
  }

  // ── Eligibility (per student-subject pair) ─────────────────────────────
  const { rows: perfRows } = await query(
    'SELECT student_id, subject_id, ia_marks, assignment_marks, attendance_pct, semester FROM student_academic_performance',
  )
  const ctByDeptSemSec = classTeachers // lookup: dept+sem+sec → class_teacher
  for (const p of perfRows) {
    const stud = studentRows.find(s => s.studentId === p.student_id)
    if (!stud) continue
    const ia = Number(p.ia_marks)
    const asg = Number(p.assignment_marks)
    const att = Number(p.attendance_pct)
    const marksOk = (ia + asg) >= 40
    const attOk = att >= 75
    const medical = att < 75 && att >= 60
    let ct = 'Approved', hod = 'Approved'
    let status = 'Eligible'
    if (marksOk && attOk) { ct = 'Approved'; hod = 'Approved'; status = 'Eligible' }
    else if (medical) { ct = 'Pending'; hod = 'Pending'; status = 'Medical Review' }
    else { ct = 'Rejected'; hod = 'Rejected'; status = 'Not Eligible' }

    const ctRow = ctByDeptSemSec.find(
      c => c.dept_id === stud.deptId && c.semester === stud.semester && c.section === stud.section,
    )
    const hodRow = hods.find(h => h.dept_id === stud.deptId)
    await query(
      `INSERT INTO eligibility_list
       (student_id, subject_id, class_teacher_id, hod_id, academic_year, semester,
        marks_ok, attendance_ok, academic_fee_ok, subject_no_due, ct_status, hod_status, remarks, approved_at)
       VALUES ($1,$2,$3,$4,'2024-25',$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        p.student_id, p.subject_id,
        ctRow?.class_teacher_id ?? null, hodRow?.hod_id ?? null,
        stud.semester,
        marksOk, attOk, marksOk, marksOk,
        ct, hod,
        status === 'Eligible' ? 'Approved' : status,
        status === 'Eligible' ? new Date() : null,
      ],
    )
  }

  // ── Exam ──────────────────────────────────────────────────────────────
  await query(
    `INSERT INTO exam (exam_code, exam_name, exam_type, academic_year, semester, exam_date, start_time, end_time, room_no)
     VALUES ('SEE-2024-25','Semester End Examination','SEE','2024-25',1,'2026-11-25','09:30','12:30','A-101'),
            ('MAKEUP-2024-25','Makeup Examination','Makeup','2024-25',1,'2026-11-27','14:00','17:00','B-204'),
            ('IA3-2024-25','Internal Assessment','IA','2024-25',1,'2026-11-29','10:00','12:00','C-305')`,
  )
  const { rows: exams } = await query('SELECT exam_id, semester, exam_date, exam_code FROM exam')
  const mainExam = exams.find(e => e.exam_code === 'SEE-2024-25')

  // ── Total eligible list (link eligible students to main exam) ──────────
  const { rows: eligRows } = await query(
    `SELECT e.eligibility_id, e.student_id, e.subject_id, e.semester, e.academic_year
     FROM eligibility_list e WHERE e.ct_status='Approved' AND e.hod_status='Approved'`,
  )
  for (const e of eligRows) {
    await query(
      `INSERT INTO total_eligible_list (eligibility_id, student_id, subject_id, exam_id, exam_fee_status, final_status)
       VALUES ($1,$2,$3,$4,'Paid','Approved')`,
      [e.eligibility_id, e.student_id, e.subject_id, mainExam.exam_id],
    )
  }

  // ── Announcements & timeline events ────────────────────────────────────
  await query(
    `INSERT INTO announcement (title, body, deadline, is_active)
     VALUES
      ('Event: Annual Technical Symposium',
       'Registrations are open for the Annual Technical Symposium 2026. Last date: 30 Nov 2026.', '2026-11-30', TRUE),
      ('Notice: Semester End Examination Schedule',
       'The semester-end examination timetable has been published. Please check the notice board.', '2026-11-25', TRUE),
      ('Reminder: Hall Ticket Distribution',
       'Hall tickets will be distributed from Dec 2. Students must collect by Dec 5.', '2026-12-05', TRUE)`,
  )
  await query(
    `INSERT INTO timeline_event (event_date, title, description, is_active)
     VALUES
      ('2026-11-25','Semester End Examination','Semester-end examinations for scheduled courses.',TRUE),
      ('2026-11-27','Makeup Examination','Makeup examinations for applicable courses.',TRUE),
      ('2026-11-29','Internal Assessment','Internal assessment for scheduled courses.',TRUE),
      ('2026-12-02','Hall Ticket Generation','Generate hall tickets for the upcoming examinations.',TRUE),
      ('2026-12-05','Final Date to Distribute Hall Tickets','Complete hall ticket distribution by this date.',TRUE)`,
  )

  // ── Notifications (seed only if table is empty) ───────────────────────
  const { rows: notifCount } = await query('SELECT COUNT(*)::int AS c FROM notification')
  if (notifCount[0].c === 0) {
    await query(`INSERT INTO notification (title, body, link_type, link_id, is_read) VALUES
      ('Student Eligibility Updated', 'Several students in CSE Sem 3 have pending eligibility review.', 'eligibility', NULL, FALSE),
      ('Medical Review Pending', '5 students require medical certificate submission.', 'eligibility', NULL, FALSE),
      ('Hall Ticket Generation Due', 'Hall ticket generation deadline is approaching.', 'hallticket', NULL, FALSE)`)
  }

  console.log('[seed] database seeded successfully')
}

module.exports = { seed }

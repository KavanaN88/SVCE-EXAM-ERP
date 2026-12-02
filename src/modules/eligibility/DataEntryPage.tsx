/**
 * DataEntryPage.tsx
 * Faculty / Class Teacher / Admin – Student Eligibility Data Entry (FEAT-003).
 */

import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { apiFetch, USE_MOCKS } from '../../services/api'
import { PageHeader, Button, Toast, useToast } from '../../components/ui'
import {
  createSubmission,
  updateSubmission,
  submitForApproval,
  getSubmission,
  getSubjectsForDept,
  type SubjectOption,
  type SubjectRow,
} from '../../services/eligibilityWorkflowService'
import type { Student } from './types'

/* ── Blank subject row ─────────────────────────────────────────────────── */
function blankSubject(): SubjectRow {
  return {
    subject_id: '',
    subject_code: '',
    subject_name: '',
    ia_marks: '',
    assignment_marks: '',
    attendance_percentage: '',
    subject_no_due_status: false,
    remarks: '',
  }
}

/* ── Component ─────────────────────────────────────────────────────────── */
export function DataEntryPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const editId = searchParams.get('id') ? Number(searchParams.get('id')) : null

  /* Student fields */
  const [usn, setUsn]                     = useState('')
  const [admissionNo, setAdmissionNo]     = useState('')
  const [studentName, setStudentName]     = useState('')
  const [email, setEmail]                 = useState('')
  const [contactNumber, setContactNumber] = useState('')
  const [department, setDepartment]       = useState('')
  const [course, setCourse]               = useState('')
  const [batchYear, setBatchYear]         = useState('')
  const [semester, setSemester]           = useState('')
  const [section, setSection]             = useState('')
  const [academicYear, setAcademicYear]   = useState('')

  /* Subjects */
  const [subjects, setSubjects]           = useState<SubjectRow[]>([blankSubject()])
  const [subjectOptions, setSubjectOptions] = useState<SubjectOption[]>([])

  /* Proposed category */
  const [proposedCategory, setProposedCategory] = useState<'Eligible' | 'Not Eligible' | 'Year-Back'>('Eligible')

  /* UI state */
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState('')
  const { message: toast, show: showToast } = useToast()

  /* Load subject options when department + semester are set */
  useEffect(() => {
    if (!department || !semester) {
      setSubjectOptions([])
      return
    }
    if (USE_MOCKS) {
      setSubjectOptions([])
      return
    }
    getSubjectsForDept(department, Number(semester))
      .then(setSubjectOptions)
      .catch(() => setSubjectOptions([]))
  }, [department, semester])

  /* Pre-fill form in edit mode */
  useEffect(() => {
    if (!editId) return
    getSubmission(editId)
      .then(d => {
        setUsn(d.usn)
        setStudentName(d.full_name)
        setEmail(d.email)
        setDepartment(d.dept_code)
        setSemester(String(d.semester))
        setSection(d.section)
        setProposedCategory(d.proposed_category)
        if (d.subjects.length) setSubjects(d.subjects)
      })
      .catch(() => setError('Failed to load submission for editing.'))
  }, [editId])

  /* USN onBlur – look up student record */
  const handleUsnBlur = () => {
    if (!usn.trim()) return
    apiFetch<Student[]>(`/eligibility/records?search=${encodeURIComponent(usn)}`)
      .then(results => {
        if (results.length) {
          const r = results[0]
          if (!studentName) setStudentName(r.name)
          if (!department) setDepartment(r.department)
        }
      })
      .catch(() => { /* ignore – user can fill manually */ })
  }

  /* ── Validation ─────────────────────────────────────────────────────── */
  function validate(): string {
    if (!usn.trim())           return 'USN is required.'
    if (!studentName.trim())   return 'Student Name is required.'
    if (!department)           return 'Department is required.'
    if (!semester || Number(semester) < 1) return 'Semester is required.'
    if (!section.trim())       return 'Section is required.'
    if (!academicYear)         return 'Academic Year is required.'
    if (!proposedCategory)     return 'Proposed Category is required.'
    if (subjects.length === 0) return 'At least one subject row is required.'
    for (let i = 0; i < subjects.length; i++) {
      const s = subjects[i]
      const ia = Number(s.ia_marks)
      const am = Number(s.assignment_marks)
      const att = Number(s.attendance_percentage)
      if (!s.subject_code) return `Row ${i + 1}: Subject Code is required.`
      if (s.ia_marks !== '' && (ia < 0 || ia > 50))   return `Row ${i + 1}: IA Marks must be 0–50.`
      if (s.assignment_marks !== '' && (am < 0 || am > 50)) return `Row ${i + 1}: Assignment Marks must be 0–50.`
      if (s.attendance_percentage !== '' && (att < 0 || att > 100)) return `Row ${i + 1}: Attendance must be 0–100.`
    }
    return ''
  }

  /* ── Subject row helpers ────────────────────────────────────────────── */
  function addSubject() {
    setSubjects(prev => [...prev, blankSubject()])
  }

  function removeSubject(idx: number) {
    if (subjects.length === 1) return
    setSubjects(prev => prev.filter((_, i) => i !== idx))
  }

  function updateSubject<K extends keyof SubjectRow>(idx: number, key: K, val: SubjectRow[K]) {
    setSubjects(prev => prev.map((s, i) => i === idx ? { ...s, [key]: val } : s))
  }

  function handleSubjectCodeChange(idx: number, code: string) {
    const opt = subjectOptions.find(o => o.subject_code === code)
    setSubjects(prev =>
      prev.map((s, i) =>
        i === idx
          ? {
              ...s,
              subject_code: code,
              subject_id: opt ? opt.subject_id : '',
              subject_name: opt ? opt.subject_name : s.subject_name,
            }
          : s,
      ),
    )
  }

  /* ── Payload builder ────────────────────────────────────────────────── */
  function buildPayload() {
    return {
      usn,
      admission_no: admissionNo,
      full_name: studentName,
      email,
      contact_number: contactNumber,
      dept_code: department,
      course,
      batch_year: batchYear,
      semester: Number(semester),
      section,
      academic_year: academicYear,
      proposed_category: proposedCategory,
      subjects: subjects.map(s => ({
        subject_id: s.subject_id || null,
        subject_code: s.subject_code,
        subject_name: s.subject_name,
        ia_marks: s.ia_marks === '' ? null : Number(s.ia_marks),
        assignment_marks: s.assignment_marks === '' ? null : Number(s.assignment_marks),
        attendance_percentage: s.attendance_percentage === '' ? null : Number(s.attendance_percentage),
        subject_no_due_status: s.subject_no_due_status,
        remarks: s.remarks,
      })),
    }
  }

  /* ── Save Draft ─────────────────────────────────────────────────────── */
  async function handleSaveDraft() {
    const err = validate()
    if (err) { setError(err); return }
    setError('')
    setSaving(true)
    try {
      if (editId) {
        await updateSubmission(editId, buildPayload())
      } else {
        await createSubmission(buildPayload())
      }
      showToast('Draft saved successfully.')
      navigate('/eligibility/submissions')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to save draft.')
    } finally {
      setSaving(false)
    }
  }

  /* ── Submit for Approval ────────────────────────────────────────────── */
  async function handleSubmit() {
    const err = validate()
    if (err) { setError(err); return }
    setError('')
    setSaving(true)
    try {
      let id = editId
      if (id) {
        await updateSubmission(id, buildPayload())
      } else {
        const created = await createSubmission(buildPayload())
        id = created.submission_id
      }
      await submitForApproval(id!)
      showToast('Submitted for HOD approval.')
      navigate('/eligibility/submissions')
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Failed to submit.')
    } finally {
      setSaving(false)
    }
  }

  /* ── Render ─────────────────────────────────────────────────────────── */
  const DEPARTMENTS = ['CSE', 'ECE', 'MECH', 'CIVIL', 'EEE']
  const SEMESTERS   = [1, 2, 3, 4, 5, 6, 7, 8]
  const ACAD_YEARS  = ['2023-24', '2024-25', '2025-26']

  return (
    <div className="page-wrapper">
      <PageHeader
        title={editId ? 'Edit Eligibility Submission' : 'Student Eligibility Data Entry'}
        subtitle="Faculty / Class Teacher / Admin portal"
      />

      {error && (
        <div
          style={{
            margin: '0 0 12px',
            padding: '10px 14px',
            background: 'var(--danger, #fee2e2)',
            color: '#b91c1c',
            borderRadius: 8,
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}

      {/* ── Section A: Student Details ──────────────────────────────── */}
      <div className="content-panel" style={{ marginBottom: 20 }}>
        <div className="panel-header">
          <span className="panel-title">A. Student Details</span>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: '14px 20px',
            padding: '16px',
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            USN *
            <input
              className="ds-input"
              value={usn}
              onChange={e => setUsn(e.target.value.toUpperCase())}
              onBlur={handleUsnBlur}
              placeholder="e.g. 1SV21CS001"
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            Admission Number
            <input
              className="ds-input"
              value={admissionNo}
              onChange={e => setAdmissionNo(e.target.value)}
              placeholder="Admission No"
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            Student Name *
            <input
              className="ds-input"
              value={studentName}
              onChange={e => setStudentName(e.target.value)}
              placeholder="Full name"
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            Email
            <input
              className="ds-input"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="student@example.com"
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            Contact Number
            <input
              className="ds-input"
              value={contactNumber}
              onChange={e => setContactNumber(e.target.value)}
              placeholder="10-digit mobile"
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            Department *
            <select
              className="ds-select"
              value={department}
              onChange={e => setDepartment(e.target.value)}
            >
              <option value="">Select Department</option>
              {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            Course
            <input
              className="ds-input"
              value={course}
              onChange={e => setCourse(e.target.value)}
              placeholder="e.g. B.E. CSE"
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            Batch Year
            <input
              className="ds-input"
              value={batchYear}
              onChange={e => setBatchYear(e.target.value)}
              placeholder="e.g. 2021"
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            Semester *
            <select
              className="ds-select"
              value={semester}
              onChange={e => setSemester(e.target.value)}
            >
              <option value="">Select Semester</option>
              {SEMESTERS.map(s => <option key={s} value={s}>Semester {s}</option>)}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            Section *
            <input
              className="ds-input"
              value={section}
              onChange={e => setSection(e.target.value.toUpperCase())}
              placeholder="e.g. A"
              maxLength={2}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13 }}>
            Academic Year *
            <select
              className="ds-select"
              value={academicYear}
              onChange={e => setAcademicYear(e.target.value)}
            >
              <option value="">Select Academic Year</option>
              {ACAD_YEARS.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </label>
        </div>
      </div>

      {/* ── Section B: Subject Table ────────────────────────────────── */}
      <div className="content-panel" style={{ marginBottom: 20 }}>
        <div className="panel-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span className="panel-title">B. Subject-wise Academic Information</span>
          <Button variant="primary" size="sm" onClick={addSubject} disabled={saving}>
            + Add Subject
          </Button>
        </div>
        <div className="table-wrap">
          <table className="ds-table">
            <thead>
              <tr>
                <th>Subject Code</th>
                <th>Subject Name</th>
                <th>IA Marks (0–50)</th>
                <th>Assignment Marks (0–50)</th>
                <th>Attendance %</th>
                <th>No-Due</th>
                <th>Remarks</th>
                <th>Remove</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((row, idx) => (
                <tr key={idx}>
                  <td>
                    {subjectOptions.length > 0 ? (
                      <select
                        className="ds-select"
                        style={{ minWidth: 120 }}
                        value={row.subject_code}
                        onChange={e => handleSubjectCodeChange(idx, e.target.value)}
                      >
                        <option value="">Select</option>
                        {subjectOptions.map(o => (
                          <option key={o.subject_id} value={o.subject_code}>
                            {o.subject_code}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        className="ds-input"
                        style={{ minWidth: 100 }}
                        value={row.subject_code}
                        onChange={e => updateSubject(idx, 'subject_code', e.target.value.toUpperCase())}
                        placeholder="Code"
                      />
                    )}
                  </td>
                  <td>
                    <input
                      className="ds-input"
                      style={{ minWidth: 140 }}
                      value={row.subject_name}
                      onChange={e => updateSubject(idx, 'subject_name', e.target.value)}
                      placeholder="Subject name"
                    />
                  </td>
                  <td>
                    <input
                      className="ds-input"
                      style={{ width: 70 }}
                      type="number"
                      min={0}
                      max={50}
                      value={row.ia_marks}
                      onChange={e => updateSubject(idx, 'ia_marks', e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="0–50"
                    />
                  </td>
                  <td>
                    <input
                      className="ds-input"
                      style={{ width: 70 }}
                      type="number"
                      min={0}
                      max={50}
                      value={row.assignment_marks}
                      onChange={e => updateSubject(idx, 'assignment_marks', e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="0–50"
                    />
                  </td>
                  <td>
                    <input
                      className="ds-input"
                      style={{ width: 70 }}
                      type="number"
                      min={0}
                      max={100}
                      value={row.attendance_percentage}
                      onChange={e => updateSubject(idx, 'attendance_percentage', e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="%"
                    />
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={row.subject_no_due_status}
                      onChange={e => updateSubject(idx, 'subject_no_due_status', e.target.checked)}
                    />
                  </td>
                  <td>
                    <input
                      className="ds-input"
                      style={{ minWidth: 120 }}
                      value={row.remarks}
                      onChange={e => updateSubject(idx, 'remarks', e.target.value)}
                      placeholder="Remarks"
                    />
                  </td>
                  <td>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={subjects.length === 1 || saving}
                      onClick={() => removeSubject(idx)}
                    >
                      ✕
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Section C: Proposed Category ───────────────────────────── */}
      <div className="content-panel" style={{ marginBottom: 20 }}>
        <div className="panel-header">
          <span className="panel-title">C. Proposed Eligibility Category</span>
        </div>
        <div style={{ display: 'flex', gap: 24, padding: '16px', flexWrap: 'wrap' }}>
          {(['Eligible', 'Not Eligible', 'Year-Back'] as const).map(cat => (
            <label
              key={cat}
              style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}
            >
              <input
                type="radio"
                name="proposedCategory"
                value={cat}
                checked={proposedCategory === cat}
                onChange={() => setProposedCategory(cat)}
              />
              {cat}
            </label>
          ))}
        </div>
      </div>

      {/* ── Section D: Actions ─────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', paddingBottom: 32 }}>
        <Button variant="secondary" onClick={() => navigate('/eligibility/submissions')} disabled={saving}>
          Cancel
        </Button>
        <Button variant="secondary" onClick={handleSaveDraft} disabled={saving}>
          {saving ? 'Saving…' : 'Save as Draft'}
        </Button>
        <Button variant="primary" onClick={handleSubmit} disabled={saving}>
          {saving ? 'Submitting…' : 'Submit for HOD Approval'}
        </Button>
      </div>

      <Toast message={toast} />
    </div>
  )
}

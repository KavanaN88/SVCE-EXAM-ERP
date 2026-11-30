export type Status = 'Eligible' | 'Medical Review' | 'Not Eligible'

export type Student = {
  usn: string
  name: string
  department: string
  semester: number
  subjectCode: string
  subject: string
  attendance: number
  internal: number
  cca: number
  medical: string
  status: Status
  reason: string
  studentId?: number
  subjectId?: number
}

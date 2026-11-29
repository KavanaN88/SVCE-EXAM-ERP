export type Status = 'Ready' | 'Pending Verification' | 'Generated'

export type Filters = {
  year: string
  semester: string
  department: string
  programme: string
}

export type Subject = {
  code: string
  name: string
}

export type Student = {
  id: string
  usn: string
  name: string
  subjects: Subject[]
  status: Status
  programme: string
  semester: string
  year: string
  department: string
}

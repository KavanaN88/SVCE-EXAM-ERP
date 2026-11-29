import type { Filters, Student, Subject } from './types'

export const SUBJECTS: Record<string, Subject[]> = {
  CSE: [
    { code: 'CS301', name: 'Data Structures and Algorithms' },
    { code: 'CS302', name: 'Database Management Systems' },
    { code: 'CS303', name: 'Operating Systems' },
    { code: 'CS304', name: 'Computer Networks' },
    { code: 'CS305', name: 'Theory of Computation' },
  ],
  ISE: [
    { code: 'IS301', name: 'Data Structures' },
    { code: 'IS302', name: 'Database Systems' },
    { code: 'IS303', name: 'Software Engineering' },
    { code: 'IS304', name: 'Web Technologies' },
  ],
  ECE: [
    { code: 'EC301', name: 'Analog Electronic Circuits' },
    { code: 'EC302', name: 'Digital Signal Processing' },
    { code: 'EC303', name: 'Control Systems' },
  ],
  EEE: [
    { code: 'EE301', name: 'Electrical Machines' },
    { code: 'EE302', name: 'Power Systems' },
    { code: 'EE303', name: 'Control Engineering' },
  ],
  ME: [
    { code: 'ME301', name: 'Thermodynamics' },
    { code: 'ME302', name: 'Fluid Mechanics' },
    { code: 'ME303', name: 'Machine Design' },
  ],
  CIVIL: [
    { code: 'CV301', name: 'Structural Analysis' },
    { code: 'CV302', name: 'Geotechnical Engineering' },
    { code: 'CV303', name: 'Surveying' },
  ],
  AIML: [
    { code: 'AI301', name: 'Machine Learning' },
    { code: 'AI302', name: 'Artificial Intelligence' },
    { code: 'AI303', name: 'Data Science' },
  ],
}

export const DEPARTMENT_NAMES: Record<string, string> = {
  CSE:   'Computer Science & Engineering',
  ISE:   'Information Science & Engineering',
  ECE:   'Electronics & Communication Engineering',
  EEE:   'Electrical & Electronics Engineering',
  ME:    'Mechanical Engineering',
  MECH:  'Mechanical Engineering',
  CIVIL: 'Civil Engineering',
  AIML:  'Artificial Intelligence & Machine Learning',
}

const firstNames = [
  'Aishwarya S', 'Bharath K', 'Chandan R', 'Deepa M', 'Ganesh H',
  'Harshitha N', 'Ishaan P', 'Kavya R', 'Likith S', 'Meghana V',
  'Naveen K', 'Pooja M', 'Rahul D', 'Sanjana G', 'Tarun B',
  'Vaishnavi A', 'Yashwanth C', 'Ananya Rao', 'Nikhil Shetty', 'Sneha Patil',
]

export const initialFilters: Filters = {
  year:       '2024-25',
  semester:   'III',
  department: 'CSE',
  programme:  'B.E.',
}

export function makeStudents(filters: Filters): Student[] {
  const pool    = SUBJECTS[filters.department] ?? SUBJECTS.CSE
  const yearCode = filters.year.slice(2, 4)
  return Array.from({ length: 1482 }, (_, index) => {
    const number  = String(index + 1).padStart(3, '0')
    const count   = index % 3 === 2 ? 2 : 3
    const start   = index % pool.length
    const subjects = Array.from({ length: count }, (__, offset) => pool[(start + offset) % pool.length])
    const status = index === 10 || index === 21
      ? 'Pending Verification'
      : index >= 72 ? 'Generated' : 'Ready'
    return {
      id:         `${filters.year}-${filters.semester}-${filters.department}-${filters.programme}-${number}`,
      usn:        `15V${yearCode}${filters.department.slice(0, 2)}${number}`,
      name:       index < 5
                    ? firstNames[index]
                    : `${firstNames[index % firstNames.length]} ${Math.floor(index / firstNames.length) + 1}`,
      subjects,
      status:     status as Student['status'],
      programme:  filters.programme,
      semester:   filters.semester,
      year:       filters.year,
      department: filters.department,
    }
  })
}

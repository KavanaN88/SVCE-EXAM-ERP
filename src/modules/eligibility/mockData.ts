import type { Student, Status } from './types'

export const subjectSets: Record<string, [string, string][]> = {
  CSE: [
    ['CS301', 'Data Structures & Algorithms'],
    ['CS302', 'Database Management Systems'],
    ['CS303', 'Operating Systems'],
    ['CS304', 'Computer Networks'],
    ['CS305', 'Software Engineering'],
  ],
  ECE: [
    ['EC301', 'Analog Electronic Circuits'],
    ['EC302', 'Digital Signal Processing'],
    ['EC303', 'Microcontrollers'],
    ['EC304', 'Communication Systems'],
  ],
  ME: [
    ['ME301', 'Thermodynamics'],
    ['ME302', 'Fluid Mechanics'],
    ['ME303', 'Machine Design'],
    ['ME304', 'Manufacturing Process'],
  ],
  CIV: [
    ['CV301', 'Structural Analysis'],
    ['CV302', 'Geotechnical Engineering'],
    ['CV303', 'Surveying'],
    ['CV304', 'Concrete Technology'],
  ],
}

const names = [
  'Aishwarya S', 'Bharath K', 'Chandan R', 'Deepa M', 'Ganesh H',
  'Kavya P', 'Nithin V', 'Pooja R', 'Rahul N', 'Sanjana K',
  'Aditya Rao', 'Megha S', 'Kiran Kumar', 'Sneha P', 'Varun B',
  'Ananya G', 'Rohit M', 'Divya N', 'Harsha V', 'Neha R',
  'Pranav S', 'Ishita K', 'Manoj A', 'Tanvi D',
]

function determineStatus(
  attendance: number,
  internal: number,
): Pick<Student, 'status' | 'reason' | 'medical'> {
  if (attendance < 70 || internal < 38) {
    const reasons = [
      attendance < 75 ? 'Attendance < 75%' : '',
      internal < 40 ? 'Internal marks < 40' : '',
    ].filter(Boolean)
    return { status: 'Not Eligible', reason: reasons.join(', '), medical: '–' }
  }
  if (attendance < 75 || internal < 40) {
    return {
      status: 'Medical Review',
      reason: attendance < 75 ? 'Medical certificate pending' : 'Internal marks < 40',
      medical: 'Pending',
    }
  }
  return { status: 'Eligible', reason: '–', medical: '–' }
}

export function createDemoData(): Student[] {
  const rows: Student[] = []
  Object.entries(subjectSets).forEach(([department, subjects], deptIndex) => {
    for (let semester = 1; semester <= 8; semester++) {
      for (let i = 0; i < 28; i++) {
        const [subjectCodeBase, subject] = subjects[i % subjects.length]
        const subjectCode = `${subjectCodeBase.slice(0, 2)}${semester}${subjectCodeBase.slice(3)}`
        const attendance = 59 + ((i * 7 + semester * 5 + deptIndex * 3) % 39)
        const internal = 34 + ((i * 3 + semester + deptIndex) % 15)
        const cca = 35 + ((i * 5 + semester * 2) % 14)
        const result = determineStatus(attendance, internal)
        rows.push({
          usn: `1SV23${department}${String(deptIndex * 224 + (semester - 1) * 28 + i + 1).padStart(3, '0')}`,
          name: names[(i + semester + deptIndex * 4 - 2 + names.length) % names.length],
          department,
          semester,
          subjectCode,
          subject,
          attendance,
          internal,
          cca,
          ...result,
        })
      }
    }
  })
  return rows
}

export const semesterNames = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII']

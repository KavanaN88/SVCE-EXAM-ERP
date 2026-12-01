export type Student = {
  usn: string
  name: string
  sem: string
  sec: string
  fee: string
  paid: string
  balance: string
  status: 'Paid' | 'Pending' | 'Overdue'
  notify: boolean
}

export type Filters = Record<
  'usn' | 'name' | 'sem' | 'sec' | 'fee' | 'paid' | 'balance' | 'status',
  string
>

export const emptyFilters: Filters = {
  usn: '',
  name: '',
  sem: '',
  sec: '',
  fee: '',
  paid: '',
  balance: '',
  status: '',
}

export const amount = (value: string) =>
  Number(String(value || '').replace(/[^\d.]/g, ''))

export async function exportRecords(
  rows: Student[],
  format: 'xlsx' | 'pdf',
) {
  const headers = [
    'USN',
    'Student Name',
    'Semester',
    'Section',
    'Fee Amount',
    'Paid',
    'Balance',
    'Status',
  ]

  const values = rows.map(row => [
    row.usn,
    row.name,
    row.sem,
    row.sec,
    amount(row.fee),
    amount(row.paid),
    amount(row.balance),
    row.status,
  ])

  if (format === 'xlsx') {
    const XLSX = await import('xlsx')
    const book = XLSX.utils.book_new()
    const sheet = XLSX.utils.aoa_to_sheet([headers, ...values])

    XLSX.utils.book_append_sheet(book, sheet, 'Fee Records')
    XLSX.writeFile(book, 'SVCE-Fee-Records.xlsx')
  } else {
    const { jsPDF } = await import('jspdf')
    const pdf = new jsPDF({ orientation: 'landscape' })

    pdf.setFontSize(16)
    pdf.text('SVCE - Students Fee Records', 14, 16)

    pdf.setFontSize(9)

    const positions = [14, 47, 104, 122, 140, 176, 209, 247]
    let y = 30

    const writeRow = (cells: (string | number)[]) => {
      cells.forEach((cell, index) => {
        pdf.text(String(cell), positions[index], y)
      })
      y += 8
    }

    writeRow(headers)

    values.forEach(row => {
      if (y > 195) {
        pdf.addPage()
        y = 20
        writeRow(headers)
      }
      writeRow(row)
    })

    pdf.save('SVCE-Fee-Records.pdf')
  }
}
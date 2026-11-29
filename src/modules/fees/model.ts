import data from './records.json';

export type Student = (typeof data)[number];
export type Filters = Record<'usn' | 'name' | 'sem' | 'sec' | 'balance' | 'status', string>;
export const emptyFilters: Filters = { usn: '', name: '', sem: '', sec: '', balance: '', status: '' };
export const records: Student[] = data;
export const fields = [
  ['usn', 'USN'], ['name', 'NAME'], ['sem', 'SEM'],
  ['sec', 'SEC'], ['balance', 'BALANCE'], ['status', 'STATUS'],
] as const;
export const amount = (value: string) => Number(value.replace(/[^\d]/g, ''));

export function selectRecords(query: string, filters: Filters, sort: Filters) {
  const result = records.filter(row =>
    `${row.usn} ${row.name} ${row.sem} ${row.sec} ${row.status}`.toLowerCase().includes(query.toLowerCase()) &&
    fields.every(([key]) => !filters[key] || row[key] === filters[key]),
  );
  const keys = fields.filter(([key]) => sort[key]);
  return keys.length ? [...result].sort((a, b) => {
    for (const [key] of keys) {
      const comparison = key === 'balance'
        ? amount(a[key]) - amount(b[key])
        : a[key].localeCompare(b[key], undefined, { numeric: true });
      if (comparison) return sort[key] === 'desc' ? -comparison : comparison;
    }
    return 0;
  }) : result;
}

export async function exportRecords(rows: Student[], format: 'xlsx' | 'pdf') {
  const headers = ['USN', 'Student Name', 'Sem', 'Sec', 'Fee Amount', 'Paid', 'Balance', 'Status'];
  const values = rows.map(r => [r.usn, r.name, r.sem, r.sec, amount(r.fee), amount(r.paid), amount(r.balance), r.status]);
  if (format === 'xlsx') {
    const XLSX = await import('xlsx');
    const book = XLSX.utils.book_new();
    const sheet = XLSX.utils.aoa_to_sheet([headers, ...values]);
    sheet['!cols'] = headers.map((_, i) => ({ wch: i === 1 ? 24 : 16 }));
    XLSX.utils.book_append_sheet(book, sheet, 'Fee Records');
    XLSX.writeFile(book, 'SVCE-Fee-Records.xlsx');
  } else {
    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: 'landscape' });
    pdf.setFontSize(16);
    pdf.text('SVCE - Students Fee Records', 14, 16);
    pdf.setFontSize(9);
    const positions = [14, 47, 104, 122, 140, 176, 209, 247];
    let y = 30;
    const line = (cells: (string | number)[]) => {
      cells.forEach((cell, i) => pdf.text(String(cell), positions[i], y));
      y += 8;
    };
    line(headers);
    values.forEach(row => {
      if (y > 195) { pdf.addPage(); y = 20; line(headers); }
      line(row);
    });
    pdf.save('SVCE-Fee-Records.pdf');
  }
}

import { useState } from 'react';
import { Asset, Close, Modal } from './components';
import { emptyFilters, type Filters, type Student } from './model';

export function FilterDialog({
  kind,
  initial,
  onApply,
  onClose,
}: {
  kind: 'filter' | 'sort'
  initial: Filters
  onApply: (value: Filters) => void
  onClose: () => void
}) {
  const [draft, setDraft] = useState({ ...initial })

  const sortFields = [
    ['usn', 'USN'],
    ['name', 'Student Name'],
    ['sem', 'Semester'],
    ['sec', 'Section'],
    ['fee', 'Fee Amount'],
    ['paid', 'Paid Amount'],
    ['balance', 'Balance'],
    ['status', 'Payment Status'],
  ] as const

  const selectedSortKey =
    sortFields.find(([key]) => draft[key])?.[0] || 'usn'

  const selectedSortOrder =
    draft[selectedSortKey] === 'desc' ? 'desc' : 'asc'

  const updateSort = (key: string, direction: string) => {
    const next = { ...emptyFilters }
    next[key as keyof Filters] = direction
    setDraft(next)
  }

  return (
    <Modal
      className="filter-modal"
      label={kind === 'filter' ? 'Filter Records' : 'Sort Records'}
      onClose={onClose}
    >
      <h2>{kind === 'filter' ? 'Filter Records' : 'Sort Records'}</h2>
      <Close onClose={onClose} />

      <p className="filter-caption">
        {kind === 'filter'
          ? 'Choose the student records you want to view.'
          : 'Choose how the student records should be arranged.'}
      </p>

      <div className="filter-fields">
        {kind === 'filter' ? (
          <>
            <div className="field-wrap">
              <label>Semester</label>
              <select
                className="field-control"
                value={draft.sem}
                onChange={e =>
                  setDraft({ ...draft, sem: e.target.value })
                }
              >
                <option value="">All Semesters</option>
                {['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'].map(
                  sem => (
                    <option key={sem} value={sem}>
                      Semester {sem}
                    </option>
                  ),
                )}
              </select>
            </div>

            <div className="field-wrap">
              <label>Section</label>
              <select
                className="field-control"
                value={draft.sec}
                onChange={e =>
                  setDraft({ ...draft, sec: e.target.value })
                }
              >
                <option value="">All Sections</option>
                {['A', 'B', 'C', 'D'].map(sec => (
                  <option key={sec} value={sec}>
                    Section {sec}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-wrap">
              <label>Payment Status</label>
              <select
                className="field-control"
                value={draft.status}
                onChange={e =>
                  setDraft({ ...draft, status: e.target.value })
                }
              >
                <option value="">All Statuses</option>
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
                <option value="Overdue">Overdue</option>
              </select>
            </div>
          </>
        ) : (
          <>
            <div className="field-wrap">
              <label>Sort By</label>
              <select
                className="field-control"
                value={selectedSortKey}
                onChange={e =>
                  updateSort(e.target.value, selectedSortOrder)
                }
              >
                {sortFields.map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-wrap">
              <label>Order</label>
              <select
                className="field-control"
                value={selectedSortOrder}
                onChange={e =>
                  updateSort(selectedSortKey, e.target.value)
                }
              >
                <option value="asc">Ascending</option>
                <option value="desc">Descending</option>
              </select>
            </div>
          </>
        )}
      </div>

      <div className="filter-footer">
        <button className="primary" onClick={() => onApply(draft)}>
          {kind === 'filter' ? 'Apply Filters' : 'Apply Sort'}
        </button>

        <button
          className="secondary"
          onClick={() => {
            setDraft({ ...emptyFilters })
            onApply({ ...emptyFilters })
          }}
        >
          Clear All
        </button>
      </div>
    </Modal>
  )
}

export function ReminderDialog({ student, onClose }: { student: Student; onClose: () => void }) {
  return <Modal className="reminder-modal" label="Send fee reminder?" onClose={onClose}>
    <h2>Send fee reminder?</h2><Close onClose={onClose} />
    <p className="reminder-intro">Review the pending fee record before notifying the student.</p>
    <p className="reminder-student">{student.name} &nbsp;•&nbsp; USN {student.usn}</p>
    <p className="reminder-details">Semester {student.sem} &nbsp;•&nbsp; Balance {student.balance} &nbsp;•&nbsp; Status: {student.status}</p>
    <p className="reminder-disclaimer">Prototype preview only — no message will actually be sent.</p>
    <button className="primary reminder-send" onClick={onClose}>Send reminder</button>
  </Modal>;
}

export function CalendarDialog({ selected, onSelect, onClose }: { selected: Date; onSelect: (date: Date) => void; onClose: () => void }) {
  const [month, setMonth] = useState(new Date(selected.getFullYear(), selected.getMonth(), 1));
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const start = month.getDay();
  const changeMonth = (offset: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + offset, 1));
  return <Modal className="calendar-modal" label="Select date" onClose={onClose}>
    <h2>Select date</h2><Close onClose={onClose} /><p className="calendar-caption">Choose a date to filter or view records</p>
    <div className="calendar-month"><h3>{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h3><button aria-label="Previous month" onClick={() => changeMonth(-1)}>‹</button><button aria-label="Next month" onClick={() => changeMonth(1)}>›</button></div>
    <div className="calendar-week">{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => <span key={day}>{day}</span>)}</div>
    <div className="calendar-days">{Array.from({ length: start }, (_, i) => <span key={`blank-${i}`} />)}{Array.from({ length: days }, (_, i) => {
      const date = new Date(month.getFullYear(), month.getMonth(), i + 1);
      return <button key={i} aria-label={date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} className={date.toDateString() === selected.toDateString() ? 'selected' : ''} onClick={() => onSelect(date)}>{i + 1}</button>;
    })}</div>
    <div className="calendar-footer"><span>Selected: {selected.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}</span><button onClick={() => onSelect(new Date())}>Today</button></div>
  </Modal>;
}

export function ExportDialog({ onExport, onClose }: { onExport: (format: 'xlsx' | 'pdf') => void; onClose: () => void }) {
  return <Modal className="export-modal" label="Export Records" onClose={onClose}><h2>Export Records</h2><Close onClose={onClose} /><p>Choose a format for the current table.</p><div className="export-options"><button className="secondary" onClick={() => onExport('xlsx')}>Excel (.xlsx)</button><button className="secondary" onClick={() => onExport('pdf')}>PDF (.pdf)</button></div></Modal>;
}

export function ProfileDialog({ onClose, onEdit }: { onClose: () => void; onEdit: () => void }) {
  return <Modal className="profile-modal" label="My Profile" onClose={onClose}>
    <h2>My Profile</h2><Close onClose={onClose} /><hr />
    <div className="profile-person"><span className="profile-avatar"><Asset file="fac63" /><span>RJ</span></span><div><strong>Dr. Rajesh Jirkar</strong><small>Head of Department (Mech) · COE</small></div></div>
    <div className="profile-id"><span>HoD ID</span><strong>SVCE-CSE-014</strong></div>
    <dl>{[
      ['Designation', 'Head of Department (Mech) · COE'],
      ['Department', 'Computer Science & Engineering'],
      ['Official email', 'rajesh.j@svce.ac.in'],
      ['Institution', 'Sri Venkateshwara College of Engineering'],
    ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <hr /><p className="profile-note">For changes to your profile information, contact the department administrator.</p>
    <button className="edit-profile" onClick={onEdit}>Edit Profile</button><p className="profile-access">Account access is managed by your institution.</p>
    <button className="logout" onClick={onClose}>↪ &nbsp; Log out</button><hr className="profile-bottom" />
  </Modal>;
}

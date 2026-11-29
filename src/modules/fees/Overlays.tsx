import { useState } from 'react';
import { Asset, Close, Modal } from './components';
import { emptyFilters, fields, records, type Filters, type Student } from './model';

export function FilterDialog({ kind, initial, onApply, onClose }: {
  kind: 'filter' | 'sort'; initial: Filters; onApply: (value: Filters) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState({ ...initial });
  const [sectionOpen, setSectionOpen] = useState(false);
  const title = kind === 'filter' ? 'Filter' : 'Sort';
  return <Modal className="filter-modal" label={title} onClose={onClose}>
    <h2>{title}</h2><Close onClose={onClose} /><p className="filter-caption">{title} by</p>
    <div className="filter-fields">
      {fields.map(([key, label]) => <div className="field-wrap" key={key}>
        {key === 'sec' && kind === 'filter' ? <>
          <button className="field-control" onClick={() => setSectionOpen(!sectionOpen)} aria-expanded={sectionOpen}>{draft.sec ? `SEC: ${draft.sec}` : label}<span>⌄</span></button>
          {sectionOpen && <div className="section-options" role="menu" aria-label={`Choose section · Sem ${draft.sem || 'V'}`}>
            {['', 'A', 'B'].map(value => <button key={value} role="menuitem" onClick={() => { setDraft({ ...draft, sec: value }); setSectionOpen(false); }}>{value ? `Section ${value}` : 'All sections'}</button>)}
          </div>}
        </> : <select className="field-control" aria-label={`${title} by ${label}`} value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value })}>
          <option value="">{label}</option>
          {kind === 'sort' ? <><option value="asc">{label}: Ascending</option><option value="desc">{label}: Descending</option></> :
            [...new Set(records.map(row => row[key]))].map(value => <option key={value} value={value}>{value}</option>)}
        </select>}
      </div>)}
    </div>
    <div className="filter-footer"><button className="primary" onClick={() => onApply(draft)}>Apply Filters</button><button className="secondary" onClick={() => { setDraft({ ...emptyFilters }); onApply({ ...emptyFilters }); }}>Clear All</button></div>
  </Modal>;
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

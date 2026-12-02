/**
 * HelpPage — exam workflow overview, contacts, and FAQ.
 */
import { PageHeader } from '../../components/ui'
import type { CSSProperties } from 'react'

const sectionTitle: CSSProperties = {
  fontSize: 11, fontWeight: 600, color: 'var(--muted)',
  textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10,
}

const contactRow: CSSProperties = {
  display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'baseline',
  padding: '8px 0', borderBottom: '1px solid var(--border)', fontSize: 14,
}

const faqItem: CSSProperties = {
  padding: '12px 0',
  borderBottom: '1px solid var(--border)',
}

export function HelpPage() {
  return (
    <div className="page-wrapper">
      <PageHeader
        title="Help &amp; Support"
        subtitle="How the examination workflow works and where to get help"
      />

      <div className="content-panel" style={{ padding: 24, marginBottom: 16 }}>
        <div style={sectionTitle}>Exam Workflow</div>
        <ol style={{ margin: 0, paddingLeft: 20, fontSize: 14, lineHeight: 1.9, color: 'var(--text)' }}>
          <li><strong>Eligibility check</strong> — Class Advisors and HoDs review each student's attendance and internal marks on the <em>Data</em> page. Students with attendance &ge; 75% and internal + CCA &ge; 40 are approved; borderline cases go to Medical Review.</li>
          <li><strong>Eligibility approval</strong> — a student is fully eligible once both the Class Advisor (CT) and the HoD approve the record.</li>
          <li><strong>Hall ticket</strong> — the Exam Cell generates hall tickets for approved students on the <em>Hall Ticket</em> page, individually or in bulk, directly from the database.</li>
          <li><strong>Fees</strong> — students with pending or overdue fees are flagged on the <em>Fees</em> page; clearance is required before a hall ticket is issued.</li>
        </ol>
      </div>

      <div className="content-panel" style={{ padding: 24, marginBottom: 16 }}>
        <div style={sectionTitle}>Contacts</div>
        <div style={contactRow}><strong style={{ minWidth: 140 }}>Principal</strong> principal@svce.edu</div>
        <div style={contactRow}><strong style={{ minWidth: 140 }}>Examination Cell</strong> examcell@svce.edu</div>
        <div style={{ ...contactRow, borderBottom: 'none' }}><strong style={{ minWidth: 140 }}>Institution</strong> Sri Venkateshwara College of Engineering, Bengaluru</div>
      </div>

      <div className="content-panel" style={{ padding: 24 }}>
        <div style={sectionTitle}>Frequently Asked Questions</div>
        <div style={faqItem}>
          <strong style={{ fontSize: 14 }}>Why does a student show "Medical Review"?</strong>
          <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--muted)' }}>
            Either the Class Advisor or the HoD has not yet approved the eligibility record, or attendance is between 60% and 74%. The status clears once both approvals are recorded.
          </p>
        </div>
        <div style={faqItem}>
          <strong style={{ fontSize: 14 }}>When can a hall ticket be generated?</strong>
          <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--muted)' }}>
            Once the student is fully eligible (CT + HoD approved) and has no pending fee dues. Bulk generate issues one ticket per exam for every eligible student in the selection.
          </p>
        </div>
        <div style={{ ...faqItem, borderBottom: 'none' }}>
          <strong style={{ fontSize: 14 }}>How do I import student data?</strong>
          <p style={{ margin: '6px 0 0', fontSize: 14, color: 'var(--muted)' }}>
            On the <em>Data</em> page, use <em>Import Student Data</em> to upload a CSV or XLSX file. Rows are validated, duplicates by USN are skipped, and valid records are saved to the database with a per-row summary.
          </p>
        </div>
      </div>
    </div>
  )
}

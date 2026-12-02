import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './shell/AppShell'
import { DashboardPage } from './modules/dashboard/DashboardPage'
import { FeesPage } from './modules/fees/FeesPage'
import { EligibilityPage } from './modules/eligibility/EligibilityPage'
import { HallTicketPage } from './modules/hallticket/HallTicketPage'
import { LoginPage } from './modules/auth/LoginPage'
import { ProfilePage } from './modules/profile/ProfilePage'
import { SettingsPage } from './modules/settings/SettingsPage'
import { ReportsPage } from './modules/reports/ReportsPage'
import { HelpPage } from './modules/help/HelpPage'
import { DataEntryPage } from './modules/eligibility/DataEntryPage'
import { SubmissionsListPage } from './modules/eligibility/SubmissionsListPage'
import { HODApprovalPage } from './modules/eligibility/HODApprovalPage'

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<AppShell />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="fees" element={<FeesPage />} />
        <Route path="data" element={<EligibilityPage />} />
        <Route path="hall-ticket" element={<HallTicketPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="settings" element={<SettingsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="help" element={<HelpPage />} />
        <Route path="eligibility/data-entry" element={<DataEntryPage />} />
        <Route path="eligibility/submissions" element={<SubmissionsListPage />} />
        <Route path="eligibility/hod-approval" element={<HODApprovalPage />} />
      </Route>
      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

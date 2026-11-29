import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './shell/AppShell'
import { DashboardPage } from './modules/dashboard/DashboardPage'
import { FeesPage } from './modules/fees/FeesPage'
import { EligibilityPage } from './modules/eligibility/EligibilityPage'
import { HallTicketPage } from './modules/hallticket/HallTicketPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<AppShell />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="fees" element={<FeesPage />} />
        <Route path="data" element={<EligibilityPage />} />
        <Route path="hall-ticket" element={<HallTicketPage />} />
      </Route>
      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}

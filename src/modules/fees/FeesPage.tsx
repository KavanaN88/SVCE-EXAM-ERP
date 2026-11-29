import { useNavigate } from 'react-router-dom'
import { FeesModule } from './FeesModule'

const MODULE_ROUTES: Record<string, string> = {
  Dashboard:     '/dashboard',
  Fees:          '/fees',
  Data:          '/data',
  'Hall Ticket': '/hall-ticket',
}

export function FeesPage() {
  const navigate = useNavigate()
  return (
    <FeesModule onNavigate={m => { const p = MODULE_ROUTES[m]; if (p) navigate(p) }} />
  )
}

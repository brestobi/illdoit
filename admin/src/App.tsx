import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from '@/contexts/AuthContext'
import { ProtectedRoute } from '@/routes/ProtectedRoute'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { LoginPage } from '@/pages/auth/LoginPage'
import { DashboardPage } from '@/pages/dashboard/DashboardPage'
import { VerificationPage } from '@/pages/verification/VerificationPage'
import { WithdrawalsPage } from '@/pages/withdrawals/WithdrawalsPage'
import { DisputesPage } from '@/pages/disputes/DisputesPage'
import { OrdersPage } from '@/pages/orders/OrdersPage'
import { UsersPage } from '@/pages/users/UsersPage'
import { JobsPage } from '@/pages/jobs/JobsPage'
import { ServicesPage } from '@/pages/services/ServicesPage'
import { AuditPage } from '@/pages/audit/AuditPage'

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/verification" element={<VerificationPage />} />
              <Route path="/withdrawals" element={<WithdrawalsPage />} />
              <Route path="/disputes" element={<DisputesPage />} />
              <Route path="/orders" element={<OrdersPage />} />
              <Route path="/users" element={<UsersPage />} />
              <Route path="/jobs" element={<JobsPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/audit" element={<AuditPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

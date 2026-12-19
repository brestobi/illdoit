import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { Spinner } from '@/components/ui'

const FINANCE_ROUTES = ['/withdrawals', '/disputes', '/orders', '/audit']

export function ProtectedRoute() {
  const { session, isModerator, isStaff, isLoading, signOut } = useAuth()
  const location = useLocation()

  // If user is logged in but NOT staff, log them out and kick to login
  useEffect(() => {
    if (!isLoading && session && !isStaff) {
      signOut()
    }
  }, [isLoading, session, isStaff, signOut])

  if (isLoading) {
    return (
      <div className="min-h-screen bg-dark flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Spinner className="w-8 h-8" />
          <p className="text-sm text-white/40">Verifying access…</p>
        </div>
      </div>
    )
  }

  if (!session || !isStaff) return <Navigate to="/login" replace />

  // Moderator restrictions
  if (isModerator && FINANCE_ROUTES.includes(location.pathname)) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}

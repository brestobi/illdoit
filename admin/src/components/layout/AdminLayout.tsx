import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Menu } from 'lucide-react'
import { Toaster } from 'sonner'

const TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/verification': 'Verification Center',
  '/withdrawals': 'Withdrawal Management',
  '/disputes': 'Dispute Resolution',
  '/orders': 'Orders',
  '/users': 'User Management',
  '/jobs': 'Jobs',
  '/services': 'Services',
  '/audit': 'Audit Log',
}

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { pathname } = useLocation()
  const title = TITLES[pathname] ?? 'Admin'

  return (
    <div className="flex h-screen bg-dark overflow-hidden">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Topbar */}
        <header className="h-14 flex items-center gap-3 px-4 border-b border-border bg-dark-2 shrink-0">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 rounded-lg hover:bg-surface text-white/50 hover:text-white transition-colors"
          >
            <Menu className="w-4 h-4" />
          </button>
          <h1 className="font-display font-bold text-white">{title}</h1>
          <div className="ml-auto flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-green-500/10 border border-green-500/20">
              <span className="live-dot" />
              <span className="text-xs font-medium text-green-400 hidden sm:inline">Live</span>
            </div>
          </div>
        </header>

        {/* Page */}
        <main className="flex-1 overflow-y-auto">
          <div className="p-4 lg:p-6 max-w-[1600px] mx-auto animate-fade-in">
            <Outlet />
          </div>
        </main>
      </div>

      <Toaster
        position="bottom-right"
        toastOptions={{
          style: { background: '#1A1A1A', border: '1px solid #333', color: '#fff' },
        }}
      />
    </div>
  )
}

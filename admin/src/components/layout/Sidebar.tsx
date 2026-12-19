import { NavLink } from 'react-router-dom'
import { cn } from '@/utils'
import { useAuth } from '@/contexts/AuthContext'
import { useTheme } from '@/hooks/useTheme'
import { Avatar } from '@/components/ui'
import {
  LayoutDashboard, ShieldCheck, Banknote, Scale,
  Users, Briefcase, FileText, ScrollText, Zap, LogOut, ShoppingBag,
  Sun, Moon,
} from 'lucide-react'

const NAV = [
  { section: 'Overview', items: [{ label: 'Dashboard', icon: LayoutDashboard, to: '/' }] },
  {
    section: 'Operations', items: [
      { label: 'Verification', icon: ShieldCheck, to: '/verification' },
      { label: 'Withdrawals', icon: Banknote, to: '/withdrawals' },
      { label: 'Disputes', icon: Scale, to: '/disputes' },
      { label: 'Orders', icon: ShoppingBag, to: '/orders' },
    ],
  },
  {
    section: 'Content', items: [
      { label: 'Users', icon: Users, to: '/users' },
      { label: 'Jobs', icon: Briefcase, to: '/jobs' },
      { label: 'Services', icon: FileText, to: '/services' },
    ],
  },
  { section: 'System', items: [{ label: 'Audit Log', icon: ScrollText, to: '/audit' }] },
]

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { adminUser, signOut, isAdmin } = useAuth()
  const { theme, toggleTheme } = useTheme()

  const filteredNav = NAV.map(section => ({
    ...section,
    items: section.items.filter(item => {
      if (isAdmin) return true
      // Moderators cannot see financial/system routes
      return !['/withdrawals', '/disputes', '/orders', '/audit'].includes(item.to)
    })
  })).filter(section => section.items.length > 0)

  return (
    <>
      {open && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={onClose} />}
      <aside className={cn(
        'fixed top-0 left-0 h-full w-60 bg-dark-2 border-r border-border z-50 flex flex-col transition-transform duration-300',
        'lg:translate-x-0 lg:static lg:z-auto',
        open ? 'translate-x-0' : '-translate-x-full',
      )}>
        {/* Logo & Theme Toggle */}
        <div className="h-14 flex items-center justify-between px-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-brand flex items-center justify-center">
              <Zap className="w-4 h-4 text-black fill-black" />
            </div>
            <div>
              <p className="font-display text-sm font-bold text-white leading-none">I'll Do It</p>
              <p className="text-[9px] text-white/30 font-mono uppercase tracking-widest mt-0.5">Admin Console</p>
            </div>
          </div>
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg hover:bg-surface-alt text-white/40 hover:text-white transition-colors"
            title={theme === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-2 space-y-5">
          {filteredNav.map(sec => (
            <div key={sec.section}>
              <p className="text-[9px] font-semibold uppercase tracking-widest text-white/25 mb-1 px-3">{sec.section}</p>
              <div className="space-y-0.5">
                {sec.items.map(item => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === '/'}
                    onClick={onClose}
                    className={({ isActive }) => cn('nav-link', isActive && 'active')}
                  >
                    <item.icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* User */}
        <div className="p-2 border-t border-border shrink-0">
          <div className="flex items-center gap-2.5 p-2 rounded-lg group hover:bg-surface-alt transition-colors">
            <Avatar url={adminUser?.avatar_url} name={adminUser?.display_name} size="sm" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">{adminUser?.display_name ?? 'Admin'}</p>
              <p className="text-[10px] text-white/30 truncate">{adminUser?.email ?? adminUser?.phone}</p>
            </div>
            <button
              onClick={signOut}
              className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-red-500/20 text-white/30 hover:text-red-400 transition-all"
              title="Sign out"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}

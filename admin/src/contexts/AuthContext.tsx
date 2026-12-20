import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'
import type { User } from '@/types'

interface AuthCtx {
  session: Session | null
  adminUser: User | null
  isLoading: boolean
  isAdmin: boolean
  isModerator: boolean
  isStaff: boolean
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

// Marketplace preferences live in user_type. Staff access comes from server-managed fields.
function staffRole(session: Session | null, profile: User | null) {
  if (!session || !profile || profile.id !== session.user.id || profile.account_status !== 'active') return null
  if (profile.is_admin || profile.user_type === 'admin' || session.user.app_metadata.role === 'admin') return 'admin'
  return session.user.app_metadata.role === 'moderator' ? 'moderator' : null
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [adminUser, setAdminUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const loadUser = async (uid: string) => {
    const { data } = await supabase.from('users').select('*').eq('id', uid).maybeSingle()
    return data as User | null
  }

  useEffect(() => {
    // The INITIAL_SESSION event also handles a page reload. Keep database reads out
    // of the Auth callback, which may run while the session lock is held.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next)
      setIsLoading(!!next)
      if (!next) setAdminUser(null)
    })
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) return
    let active = true
    loadUser(session.user.id)
      .then(profile => { if (active) setAdminUser(profile) })
      .catch(() => { if (active) setAdminUser(null) })
      .finally(() => { if (active) setIsLoading(false) })
    return () => { active = false }
  }, [session])

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { error: error.message }
    const user = await loadUser(data.user.id)
    if (!staffRole(data.session, user)) {
      await supabase.auth.signOut({ scope: 'local' })
      return { error: 'Access denied. This account does not have staff privileges.' }
    }
    return { error: null }
  }

  const signOut = async () => {
    await supabase.auth.signOut({ scope: 'local' })
    setAdminUser(null)
  }

  const userRole = staffRole(session, adminUser)
  const isAdmin = userRole === 'admin'
  const isModerator = userRole === 'moderator'
  const isStaff = isAdmin || isModerator

  return (
    <Ctx.Provider value={{ session, adminUser, isLoading, isAdmin, isModerator, isStaff, signIn, signOut }}>
      {children}
    </Ctx.Provider>
  )
}

export const useAuth = () => {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth outside AuthProvider')
  return c
}

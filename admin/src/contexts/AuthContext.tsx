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
    let mounted = true
    console.log('[Auth] Initializing auth state...')

    async function initAuth() {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (!mounted) return

        setSession(session)
        if (session?.user) {
          try {
            const user = await loadUser(session.user.id)
            if (mounted) setAdminUser(user)
          } catch (e) {
            console.error('[Auth] Failed to load user profile:', e)
          }
        }
      } catch (e) {
        console.error('[Auth] Session initialization error:', e)
      } finally {
        if (mounted) setIsLoading(false)
      }
    }

    initAuth()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('[Auth] State change event:', event, !!session)
      
      try {
        setSession(session)
        if (session?.user) {
          const user = await loadUser(session.user.id)
          if (mounted) setAdminUser(user)
        } else {
          if (mounted) setAdminUser(null)
        }
      } catch (e) {
        console.error('[Auth] Error in auth state change:', e)
      } finally {
        if (mounted) setIsLoading(false)
      }
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { error: error.message }
    if (data.user) {
      const user = await loadUser(data.user.id)
      
      const meta = data.user.user_metadata as { is_admin?: boolean; role?: string }
      const isStaffMeta = meta?.is_admin === true || meta?.role === 'admin' || meta?.role === 'moderator'
      
      const isStaffTable = user?.is_admin === true || user?.role === 'admin' || user?.role === 'moderator'
      
      if (!isStaffMeta && !isStaffTable) {
        await supabase.auth.signOut()
        return { error: 'Access denied. This account does not have staff privileges.' }
      }
      setAdminUser(user)
    }
    return { error: null }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    setAdminUser(null)
  }

  const userRole = adminUser?.role || (session?.user?.user_metadata as { role?: string })?.role
  const isAdmin = userRole === 'admin' || adminUser?.is_admin === true || (session?.user?.user_metadata as { is_admin?: boolean })?.is_admin === true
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

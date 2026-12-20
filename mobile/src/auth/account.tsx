import type { Role } from './roles';
import { clearGoogleSession } from './google';
import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator } from 'react-native';
import { supabase } from '@/lib/supabase';
import { color } from '@/theme';

export type Profile = {
  id: string;
  display_name: string;
  user_type: Role | 'viewer' | 'both' | 'admin';
  preferred_job_type: 'digital' | 'physical' | 'both';
  account_status: string;
  verification_status: string | null;
  is_verified: boolean;
  is_onboarding_completed: boolean;
  is_profile_public: boolean;
  bio: string | null;
  phone: string | null;
  location: string | null;
  skills: string[] | null;
};

const fields =
  'id,display_name,user_type,preferred_job_type,account_status,verification_status,is_verified,is_onboarding_completed,is_profile_public,bio,phone,location,skills';
const profileKey = (id?: string) => ['account', id] as const;

async function loadProfile(id: string) {
  const { data, error } = await supabase.from('users').select(fields).eq('id', id).single<Profile>();
  if (error) throw error;
  return data;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>();
  const cache = useQueryClient();

  useEffect(() => {
    let lastUser: string | undefined;
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT') void clearGoogleSession();
      if (event === 'SIGNED_OUT' || (lastUser && lastUser !== next?.user.id)) cache.clear();
      lastUser = next?.user.id;
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, [cache]);

  if (session === undefined) return <ActivityIndicator style={{ flex: 1 }} color={color.ink} />;
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export function useAccount() {
  const session = useContext(SessionContext);
  const id = session?.user.id;
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: profileKey(id),
    queryFn: () => loadProfile(id!),
    enabled: !!id,
    retry: 1,
    staleTime: 30_000,
    gcTime: 0,
  });

  async function saveProfile(
    values: Omit<
      Profile,
      | 'id'
      | 'account_status'
      | 'verification_status'
      | 'is_verified'
      | 'is_onboarding_completed'
      | 'user_type'
    > & { user_type: Role },
  ) {
    if (!id) throw new Error('Sign in again to finish your profile.');
    const { data, error } = await supabase
      .from('users')
      .update({ ...values, is_onboarding_completed: true, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('account_status', 'active')
      .select(fields)
      .single<Profile>();
    if (error) throw new Error('Could not save your profile. Check your connection and try again.');
    cache.setQueryData(profileKey(id), data);
    for (const key of ['jobs', 'services', 'seller', 'orders'])
      void cache.invalidateQueries({ queryKey: [key] });
  }

  return { session, profile: query.data, failed: query.isError, reload: query.refetch, saveProfile };
}

export async function signOut() {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw new Error('Could not sign out. Check your connection and try again.');
}

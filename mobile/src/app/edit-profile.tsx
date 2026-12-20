import { Redirect } from 'expo-router';
import { AccountGate } from '@/auth/AccountGate';
import { Onboarding } from '@/auth/Onboarding';
import { useAccount } from '@/auth/account';

export default function EditProfile() {
  const { session, profile } = useAccount();
  if (profile?.user_type==='admin') return <Redirect href="/profile" />;
  if (!session) return <Redirect href="/sign-in" />;
  return (
    <AccountGate>
      {profile && <Onboarding key={profile.id} profile={profile} editing />}
    </AccountGate>
  );
}

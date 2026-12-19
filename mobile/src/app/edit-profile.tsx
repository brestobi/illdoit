import { Redirect } from 'expo-router';
import { AccountGate } from '@/auth/AccountGate';
import { Onboarding } from '@/auth/Onboarding';
import { useAccount } from '@/auth/account';

export default function EditProfile() {
  const { session, profile } = useAccount();
  if (!session) return <Redirect href="/sign-in" />;
  return (
    <AccountGate>
      {profile && <Onboarding key={profile.id} profile={profile} editing />}
    </AccountGate>
  );
}

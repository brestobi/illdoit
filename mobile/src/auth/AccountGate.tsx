import { ShieldAlert } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Button, Empty, Page } from '@/components/ui';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { useAccount } from './account';
import { SignOut } from './forms';
import { Onboarding } from './Onboarding';

export function AccountGate({ children }: { children: ReactNode }) {
  const { session, profile, failed, reload } = useAccount();
  if (!session) return children;
  if (!profile && !failed) return <LoadingSkeleton />;
  if (!profile || profile.account_status !== 'active') {
    return (
      <Page>
        <Empty icon={ShieldAlert} title={profile ? 'Account unavailable' : 'Couldn’t load your profile'}
          body={profile ? 'Contact support@illdoit.space for help with this account or to request account deletion.' : 'Check your connection and try again.'}>
          <Button label="Try again" onPress={() => void reload()} />
          <SignOut />
        </Empty>
      </Page>
    );
  }
  if (!profile.is_onboarding_completed && profile.user_type !== 'admin') return <Onboarding key={profile.id} profile={profile} />;
  return children;
}

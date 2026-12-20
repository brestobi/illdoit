import { ShieldAlert } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator } from 'react-native';
import { Button, Empty, Page } from '@/components/ui';
import { color } from '@/theme';
import { useAccount } from './account';
import { SignOut } from './forms';
import { Onboarding } from './Onboarding';

export function AccountGate({ children }: { children: ReactNode }) {
  const { session, profile, failed, reload } = useAccount();
  if (!session) return children;
  if (!profile && !failed) return <ActivityIndicator style={{ flex: 1 }} color={color.ink} />;
  if (!profile || profile.account_status !== 'active') {
    return (
      <Page>
        <Empty icon={ShieldAlert} title={profile ? 'Account unavailable' : 'Couldn’t load your profile'}
          body={profile ? 'Contact support@illdoit.co.za for help with this account.' : 'Check your connection and try again.'}>
          <Button label="Try again" onPress={() => void reload()} />
          <SignOut />
        </Empty>
      </Page>
    );
  }
  if (!profile.is_onboarding_completed && profile.user_type !== 'admin') return <Onboarding key={profile.id} profile={profile} />;
  return children;
}

import { Logo, ManageFiles } from '@/components/WorkFiles';
import { SymbolArt } from '@/components/Visuals';
import { router } from 'expo-router';
import { Bookmark, Building2, ShieldCheck, ChevronRight, Pencil, Wallet } from 'lucide-react-native';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { isRole, RoleBadge } from '@/auth/roles';
import { SignOut } from '@/auth/forms';
import { useAccount } from '@/auth/account';
import { NotificationsButton } from '@/inbox/Badge';
import { Button, Copy, Location, Page, shared, Tap } from '@/components/ui';
import { usePreferences } from '@/marketplace/preferences';
import { color, radius, space } from '@/theme';

function requestDeletion() {
  const subject = encodeURIComponent('Delete my IllDOIT account');
  const body = encodeURIComponent('Please delete my IllDOIT account and its associated personal data.');
  Alert.alert(
    'Request account deletion',
    'Send the request from your registered email to support@illdoit.space. Support will verify ownership before deleting your account and associated data. Some records may be retained for legal obligations or unresolved disputes.',
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Open email',
        onPress: () => {
          void Linking.openURL(`mailto:support@illdoit.space?subject=${subject}&body=${body}`).catch(() =>
            Alert.alert('Email support@illdoit.space', 'Ask us to delete your IllDOIT account and associated data. Use the email linked to your account.'),
          );
        },
      },
    ],
  );
}

export default function Profile() {
  const { saved } = usePreferences();
  const { profile, session } = useAccount();
  const organisation = profile?.user_type === 'organisation';
  return (
    <Page>
      <View style={shared.row}>
        <Copy variant="title">Profile</Copy>
        <NotificationsButton />
      </View>
      <View style={styles.identity}>
        <View style={styles.avatar}>
          {organisation ? (
            <Logo user={profile.id} size={70} fallback={<Building2 size={32} color={color.ink} />} />
          ) : (
            <SymbolArt name="avatar" size={62} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <View style={[shared.row, { justifyContent: 'flex-start' }]}>
            <Copy variant="heading">{profile?.display_name ?? 'Guest'}</Copy>
            {!organisation && profile?.is_verified && <SymbolArt name="verified" size={24} />}
          </View>
          <Copy muted variant="small">
            {session?.user.email || session?.user.phone || 'Browsing as a guest'}
          </Copy>
        </View>
      </View>
      {profile ? (
        <View style={shared.group}>
          {isRole(profile.user_type) && <RoleBadge role={profile.user_type} />}
          {organisation && (
            <Copy muted variant="small">
              You manage this organisation’s listings. Your identity check covers you as its representative.
            </Copy>
          )}
          {!!profile.bio && <Copy>{profile.bio}</Copy>}
          {!!profile.location && (
            <Copy variant="small" muted>
              {profile.location}
            </Copy>
          )}
          {profile.user_type === 'job_seeker' && !!profile.skills?.length && (
            <Copy variant="small">{profile.skills.join(' · ')}</Copy>
          )}
          {profile.user_type !== 'admin' && (
            <Button
              label="Edit profile or account type"
              icon={Pencil}
              onPress={() => router.push('/edit-profile')}
            />
          )}
        </View>
      ) : (
        <Button label="Sign in or create an account" onPress={() => router.push('/sign-in')} />
      )}
      {profile && <ManageFiles key={profile.id + profile.user_type} profile={profile} />}
      <View style={styles.panel}>
        {session && (
          <Tap style={styles.wallet} onPress={() => router.push('/orders')}>
            <SymbolArt name="coin" size={21} />
            <Copy variant="label" style={{ flex: 1 }}>
              Service orders
            </Copy>
            <ChevronRight size={20} color={color.ink} />
          </Tap>
        )}
        {profile && (
          <Tap style={styles.wallet} onPress={() => router.push('/verify')}>
            <ShieldCheck size={21} color={color.ink} />
            <Copy variant="label" style={{ flex: 1 }}>
              {organisation ? 'Representative identity' : 'Identity verification'}
            </Copy>
            <Copy muted variant="small">
              {profile.verification_status}
            </Copy>
            <ChevronRight size={20} color={color.ink} />
          </Tap>
        )}
        {session && (
          <Tap style={styles.wallet} onPress={() => router.push('/wallet')}>
            <Wallet size={21} color={color.ink} />
            <Copy variant="label" style={{ flex: 1 }}>
              Wallet
            </Copy>
            <ChevronRight size={20} color={color.ink} />
          </Tap>
        )}
        <View style={shared.row}>
          <Copy variant="label">Browse in</Copy>
          <Location />
        </View>
        <Tap
          style={styles.saved}
          onPress={() => router.navigate({ pathname: '/jobs', params: { list: 'saved' } })}
        >
          <Bookmark size={20} color={color.ink} />
          <Copy variant="label" style={{ flex: 1 }}>
            Saved jobs
          </Copy>
          <Copy muted>{saved.length}</Copy>
          <ChevronRight size={20} color={color.ink} />
        </Tap>
      </View>
      <Copy muted variant="small">
        Your saved jobs and browsing location stay on this device.
      </Copy>
      {!session && (
        <Tap onPress={() => router.push('/preview')} style={styles.wallet}>
          <Copy variant="label">Explore sample listings</Copy>
          <ChevronRight size={20} color={color.ink} />
        </Tap>
      )}
      <Tap style={styles.wallet} onPress={() => {
        void Linking.openURL('https://illdoit.space/privacy').catch(() =>
          Alert.alert('Privacy policy', 'Visit https://illdoit.space/privacy in your browser.'),
        );
      }}>
        <Copy variant="label" style={{ flex: 1 }}>Privacy policy</Copy>
        <ChevronRight size={20} color={color.ink} />
      </Tap>
      {session && (
        <>
          <Tap style={styles.wallet} onPress={requestDeletion}>
            <Copy variant="label" style={{ flex: 1 }}>Delete account and data</Copy>
            <ChevronRight size={20} color={color.ink} />
          </Tap>
          <SignOut />
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  identity: { ...shared.row, justifyContent: 'flex-start', gap: space.lg },
  avatar: {
    width: 70,
    height: 70,
    backgroundColor: color.gold,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  panel: { ...shared.card, paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.sm },
  wallet: { ...shared.row, paddingVertical: space.lg, borderBottomWidth: 1, borderColor: color.line },
  saved: { ...shared.row, paddingVertical: space.lg, borderTopColor: color.line, borderTopWidth: 1 },
});

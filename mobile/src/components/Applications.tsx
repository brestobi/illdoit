import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAccount, type Profile } from '@/auth/account';
import { Field, Submit, useAction } from '@/auth/forms';
import { apply, decide, useApplications, type Decision } from '@/marketplace/applications';
import { amount, isOpen, money, type Job } from '@/marketplace/catalog';
import { color, space } from '@/theme';
import { WalletGate } from '@/wallet/access';
import { Button, Copy, shared, Tap } from './ui';

export function Applications({ job }: { job: Job }) {
  const { profile, session, failed, reload } = useAccount();
  if (!session) return isOpen(job) ? <Button label="Sign in to apply"
    onPress={() => router.replace({ pathname: '/sign-in', params: { job: job.id } })} /> : null;
  if (!profile && failed) return <Button label="Reload profile" onPress={() => void reload()} />;
  if (!profile) return <ActivityIndicator />;
  if (profile.account_status !== 'active') return <Copy>Your account is currently restricted.</Copy>;
  if (!profile.is_onboarding_completed) return <Button label="Complete profile" onPress={() => router.navigate('/profile')} />;
  return <ApplicationPanel key={profile.id + job.id} job={job} profile={profile} />;
}

function ApplicationPanel({ job, profile }: { job: Job; profile: Profile }) {
  const { session } = useAccount();
  const owner = job.client_id === profile.id;
  const result = useApplications(job, profile.id);
  const cache = useQueryClient();
  const action = useAction();
  const [bid, setBid] = useState(String(job.budget));
  const [letter, setLetter] = useState('');
  const [sending, setSending] = useState(false);
  const [confirm, setConfirm] = useState<{ id: string; decision: Decision; bid: number }>();
  const refresh = () => Promise.all([
    cache.invalidateQueries({ queryKey: ['jobs'] }),
    cache.invalidateQueries({ queryKey: ['inbox'] }),
    cache.invalidateQueries({ queryKey: ['wallet', profile.id] }),
  ]);

  if (result.isPending) return <ActivityIndicator />;
  if (result.isError) return <Button label="Reload applications" onPress={() => void result.refetch()} />;

  if (!owner && result.data.length === 0) {
    if (!isOpen(job)) return <Copy muted>Applications are closed.</Copy>;
    if (job.job_type === 'physical' && !profile.is_verified) {
      return <Button label="Verify identity to continue" onPress={() => router.push('/verify')} />;
    }
    if (!sending) return <Button label="Apply for this job" icon={Send} onPress={() => setSending(true)} />;
    return (
      <View style={shared.group}>
        <Copy variant="heading">Make an offer</Copy>
        <Field label="Your bid (R)" value={bid} keyboardType="decimal-pad" onChangeText={setBid} />
        <Field label="Cover letter (optional)" value={letter} multiline autoCapitalize="sentences"
          placeholder="Share relevant experience and when you can start." onChangeText={setLetter} />
        <Submit label="Send application" busy={action.busy} error={action.error} onPress={() => action.run(async () => {
          try { await apply(job, profile.id, amount(bid), letter); }
          finally { await refresh(); }
        })} />
        <Tap disabled={action.busy} onPress={() => setSending(false)}><Copy>Cancel</Copy></Tap>
      </View>
    );
  }

  return (
    <View style={shared.group}>
      <Copy variant="heading">{owner ? 'Applications (' + result.data.length + ')' : 'Your application'}</Copy>
      {!result.data.length && <Copy muted>No bids yet. New applications will appear here.</Copy>}
      {result.data.map(item => {
        const value = item.bid_amount ?? job.budget;
        const current = confirm?.id === item.id ? confirm : undefined;
        const submit = (ticket?: string) => action.run(async () => {
          if (!current) return;
          try {
            await decide(item.id, current.decision, current.bid, ticket);
            setConfirm(undefined);
          } finally { await refresh(); }
        });
        const select = (decision: Decision) => {
          action.clear();
          setConfirm({ id: item.id, decision, bid: value });
        };
        return (
          <View key={item.id} style={[shared.card, shared.group, { padding: space.lg }]}>
            <View style={shared.row}>
              <Copy variant="label">{owner ? item.name : 'Your bid'}</Copy>
              <Copy variant="heading">{money(value)}</Copy>
            </View>
            <Copy variant="small" style={{ color: color.green, textTransform: 'capitalize' }}>
              {item.status} · {new Date(item.created_at).toLocaleDateString('en-ZA')}
            </Copy>
            {!!item.cover_letter && <Copy>{item.cover_letter}</Copy>}
            {item.status === 'pending' && (isOpen(job) || !owner) && (
              current ? (
                <>
                  <Copy>{current.decision === 'accepted'
                    ? 'Hiring reserves ' + money(current.bid) + ' from your wallet in escrow and declines the other pending bids.'
                    : current.decision === 'withdrawn' ? 'Withdraw this application? You cannot apply again.' : 'Decline this bid?'}</Copy>
                  {current.decision === 'accepted' ? (
                    <WalletGate user={profile.id} email={session?.user.email}>
                      {({ ticket }) => <Submit label={'Confirm hire · ' + money(current.bid)}
                        busy={action.busy} error={action.error} onPress={() => submit(ticket)} />}
                    </WalletGate>
                  ) : <Submit label="Confirm" busy={action.busy} error={action.error} onPress={() => submit()} />}
                  <Tap disabled={action.busy} onPress={() => setConfirm(undefined)}><Copy>Cancel</Copy></Tap>
                </>
              ) : owner ? (
                <View style={shared.row}>
                  <Button label="Review hire" onPress={() => { if (!action.busy) select('accepted'); }} />
                  <Tap disabled={action.busy} onPress={() => select('rejected')} hitSlop={10}><Copy>Decline</Copy></Tap>
                </View>
              ) : <Tap onPress={() => select('withdrawn')}><Copy variant="label">Withdraw application</Copy></Tap>
            )}
          </View>
        );
      })}
    </View>
  );
}

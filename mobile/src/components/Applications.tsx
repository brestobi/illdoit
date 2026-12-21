import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Check, FileText, Send, Star } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAccount, type Profile } from '@/auth/account';
import { Field, Submit, useAction } from '@/auth/forms';
import { apply, decide, setShortlisted, useApplications, type Decision } from '@/marketplace/applications';
import { amount, isOpen, money, type Job } from '@/marketplace/catalog';
import { color, space } from '@/theme';
import { WalletGate } from '@/wallet/access';
import { useWorkFiles } from '@/marketplace/workFiles';
import { CVButton, Portfolio } from './WorkFiles';
import { Choices } from './Choices';
import { Button, Copy, shared, Tap } from './ui';

export function Applications({ job, selectedId }: { job: Job; selectedId?: string }) {
  const { profile, session, failed, reload } = useAccount();
  if (!session)
    return isOpen(job) ? (
      <Button
        label="Sign in to apply"
        onPress={() => router.replace({ pathname: '/sign-in', params: { job: job.id } })}
      />
    ) : null;
  if (!profile && failed) return <Button label="Reload profile" onPress={() => void reload()} />;
  if (!profile) return <ActivityIndicator />;
  if (profile.account_status !== 'active') return <Copy>Your account is currently restricted.</Copy>;
  if (!profile.is_onboarding_completed)
    return <Button label="Complete profile" onPress={() => router.navigate('/profile')} />;
  if (job.client_id !== profile.id && profile.user_type !== 'job_seeker')
    return <Copy>Only job seeker accounts can apply for work.</Copy>;
  if (job.client_id !== profile.id && job.funding_status !== 'reserved')
    return <Copy>The employer must reserve this job’s budget before applications can be accepted.</Copy>;
  return <ApplicationPanel key={profile.id + job.id} job={job} profile={profile} selectedId={selectedId} />;
}

const sorts = ['Newest', 'Lowest bid', 'Closest to budget'] as const;
const focusedSorts = ['Selected first', ...sorts] as const;

function ApplicationPanel({ job, profile, selectedId }: { job: Job; profile: Profile; selectedId?: string }) {
  const { session } = useAccount();
  const owner = job.client_id === profile.id;
  const result = useApplications(job, profile.id);
  const cache = useQueryClient();
  const action = useAction();
  const [bid, setBid] = useState(String(job.budget));
  const [letter, setLetter] = useState('');
  const [sort, setSort] = useState<(typeof focusedSorts)[number]>(selectedId ? 'Selected first' : 'Newest');
  const [sending, setSending] = useState(false);
  const [attachment, setAttachment] = useState<string>();
  const files = useWorkFiles(profile.id, 'cv', sending && profile.user_type === 'job_seeker');
  const cv = files.data?.[0];
  const [confirm, setConfirm] = useState<{ id: string; decision: Decision; bid: number }>();
  const refresh = () =>
    Promise.all([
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
        <Field
          label="Cover letter (optional)"
          value={letter}
          multiline
          autoCapitalize="sentences"
          placeholder="Share relevant experience and when you can start."
          onChangeText={setLetter}
        />
        {profile.user_type === 'job_seeker' &&
          (files.isPending ? (
            <ActivityIndicator />
          ) : files.isError ? (
            <Button label="Retry loading CV" onPress={() => void files.refetch()} />
          ) : cv ? (
            <View style={[shared.card, shared.group, { padding: space.lg }]}>
              <Tap
                disabled={action.busy}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: attachment === cv.id }}
                style={shared.row}
                onPress={() => setAttachment(attachment === cv.id ? undefined : cv.id)}
              >
                <FileText size={20} color={color.ink} />
                <Copy variant="label" style={{ flex: 1 }}>
                  Attach my CV
                </Copy>
                <View
                  style={{
                    width: 24,
                    height: 24,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 7,
                    borderWidth: 1,
                    borderColor: color.ink,
                    backgroundColor: attachment === cv.id ? color.gold : color.white,
                  }}
                >
                  {attachment === cv.id && <Check size={17} color={color.ink} />}
                </View>
              </Tap>
              <Copy muted variant="small">
                The job owner can download a copy while reviewing this application or during the job. Your CV
                may include personal details.
              </Copy>
              <CVButton user={profile.id} id={cv.id} />
            </View>
          ) : (
            <Copy variant="small" muted>
              You can add a PDF CV from Profile before applying.
            </Copy>
          ))}
        <Submit
          label="Send application"
          busy={action.busy}
          error={action.error}
          onPress={() =>
            action.run(async () => {
              try {
                if (attachment && attachment !== cv?.id)
                  throw new Error('Your CV changed. Check the attachment before applying.');
                await apply(job, profile.id, amount(bid), letter, attachment);
              } finally {
                await refresh();
              }
            })
          }
        />
        <Tap
          disabled={action.busy}
          onPress={() => {
            setAttachment(undefined);
            setSending(false);
          }}
        >
          <Copy>Cancel</Copy>
        </Tap>
      </View>
    );
  }

  const entries = [...result.data];
  if (owner) {
    const rank = (item: (typeof entries)[number]) => {
      const amount = item.bid_amount ?? job.budget;
      if (sort === 'Lowest bid') return amount;
      if (sort === 'Closest to budget') return Math.abs(amount - job.budget);
      return sort === 'Selected first' && item.id === selectedId ? -1 : 0;
    };
    entries.sort((a, b) => rank(a) - rank(b));
  }

  return (
    <View style={shared.group}>
      <Copy variant="heading">
        {owner ? 'Applications (' + result.data.length + ')' : 'Your application'}
      </Copy>
      {!result.data.length && <Copy muted>No bids yet. New applications will appear here.</Copy>}
      {owner && entries.length > 1 && (
        <Choices options={selectedId ? focusedSorts : sorts} value={sort} select={setSort} />
      )}
      {entries.map((item) => {
        const value = item.bid_amount ?? job.budget;
        const current = confirm?.id === item.id ? confirm : undefined;
        const submit = (ticket?: string) =>
          action.run(async () => {
            if (!current) return;
            try {
              await decide(item.id, current.decision, current.bid, ticket);
              setConfirm(undefined);
            } finally {
              await refresh();
            }
          });
        const select = (decision: Decision) => {
          action.clear();
          setConfirm({ id: item.id, decision, bid: value });
        };
        return (
          <View
            key={item.id}
            style={[
              shared.card,
              shared.group,
              { padding: space.lg },
              owner && item.id === selectedId && { borderColor: color.ink, backgroundColor: '#FFFCF1' },
            ]}
          >
            {owner && item.id === selectedId && <Copy variant="caption">Selected application</Copy>}
            <View style={shared.row}>
              <Copy variant="label">{owner ? item.name : 'Your bid'}</Copy>
              <Copy variant="heading">{money(value)}</Copy>
            </View>
            {owner && (
              <Copy variant="small" muted>
                {value === job.budget
                  ? 'Matches your budget'
                  : money(Math.abs(value - job.budget)) +
                    (value > job.budget ? ' over budget' : ' under budget')}
              </Copy>
            )}
            {!!item.skills?.length && <Copy variant="small">{item.skills.slice(0, 5).join(' · ')}</Copy>}
            <Copy variant="small" style={{ color: color.green, textTransform: 'capitalize' }}>
              {item.status === 'pending' && !isOpen(job) ? 'Closed' : item.status} ·{' '}
              {new Date(item.created_at).toLocaleDateString('en-ZA')}
            </Copy>
            {!!item.cover_letter && <Copy>{item.cover_letter}</Copy>}
            {owner && item.hasWorkProfile && <Portfolio user={item.applicant_id} />}
            {item.cv_id &&
              (!owner ||
                (item.status === 'pending' && isOpen(job)) ||
                (item.status === 'accepted' &&
                  job.status === 'in_progress' &&
                  job.worker_id === item.applicant_id)) && (
                <CVButton user={item.applicant_id} id={item.cv_id} />
              )}
            {owner && item.status === 'pending' && isOpen(job) && job.funding_status === 'reserved' && (
              <ShortlistButton application={item.id} saved={item.shortlisted} />
            )}
            {owner && item.status === 'pending' && isOpen(job) && job.funding_status !== 'reserved' ? (
              <Copy muted>Reserve the job budget before hiring from this application.</Copy>
            ) : item.status === 'pending' &&
              (isOpen(job) || !owner) &&
              (current ? (
                <>
                  <Copy>
                    {current.decision === 'accepted'
                      ? 'Hiring reserves ' +
                        money(current.bid) +
                        ' from your wallet in escrow and declines the other pending bids.'
                      : current.decision === 'withdrawn'
                        ? 'Withdraw this application? You cannot apply again.'
                        : 'Decline this bid?'}
                  </Copy>
                  {current.decision === 'accepted' ? (
                    <WalletGate user={profile.id} email={session?.user.email}>
                      {({ ticket }) => (
                        <Submit
                          label={'Confirm hire · ' + money(current.bid)}
                          busy={action.busy}
                          error={action.error}
                          onPress={() => submit(ticket)}
                        />
                      )}
                    </WalletGate>
                  ) : (
                    <Submit
                      label="Confirm"
                      busy={action.busy}
                      error={action.error}
                      onPress={() => submit()}
                    />
                  )}
                  <Tap disabled={action.busy} onPress={() => setConfirm(undefined)}>
                    <Copy>Cancel</Copy>
                  </Tap>
                </>
              ) : owner ? (
                <View style={shared.row}>
                  <Button
                    label="Review hire"
                    onPress={() => {
                      if (!action.busy) select('accepted');
                    }}
                  />
                  <Tap disabled={action.busy} onPress={() => select('rejected')} hitSlop={10}>
                    <Copy>Decline</Copy>
                  </Tap>
                </View>
              ) : (
                <Tap onPress={() => select('withdrawn')}>
                  <Copy variant="label">Withdraw application</Copy>
                </Tap>
              ))}
          </View>
        );
      })}
    </View>
  );
}

function ShortlistButton({ application, saved }: { application: string; saved: boolean }) {
  const action = useAction();
  const cache = useQueryClient();
  return (
    <View style={shared.group}>
      <Tap
        accessibilityState={{ selected: saved, busy: action.busy }}
        disabled={action.busy}
        style={[shared.row, { alignSelf: 'flex-start', minHeight: 44 }]}
        onPress={() =>
          action.run(async () => {
            await setShortlisted(application, !saved);
            await Promise.all(
              ['applications', 'history'].map((key) => cache.invalidateQueries({ queryKey: ['jobs', key] })),
            );
          })
        }
      >
        <Star color={color.ink} fill={saved ? color.gold : 'transparent'} size={19} />
        <Copy variant="small">
          {action.busy ? 'Saving…' : saved ? 'Remove from shortlist' : 'Add to shortlist'}
        </Copy>
      </Tap>
      {!!action.error && (
        <Copy accessibilityRole="alert" variant="small">
          {action.error}
        </Copy>
      )}
    </View>
  );
}

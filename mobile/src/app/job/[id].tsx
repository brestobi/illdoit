import { Logo } from '@/components/WorkFiles';
import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, BookmarkCheck, MessageCircle, SearchX, Wallet } from 'lucide-react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useInboxUser } from '@/inbox/data';
import { ActivityIndicator, Image, View } from 'react-native';
import { AccountGate } from '@/auth/AccountGate';
import { useAccount } from '@/auth/account';
import { Submit, useAction } from '@/auth/forms';
import { Applications } from '@/components/Applications';
import { JobShare } from '@/components/JobShare';
import { MyTrypReward } from '@/components/MyTrypReward';
import { CategoryIcon, JobMeta } from '@/components/Jobs';
import { Button, Copy, Empty, Page, shared, Tap } from '@/components/ui';
import { isOpen, money, status } from '@/marketplace/catalog';
import { usePreferences } from '@/marketplace/preferences';
import { submitWork } from '@/marketplace/applications';
import { useJob } from '@/marketplace/search';
import { WalletGate } from '@/wallet/access';
import { color, radius, space } from '@/theme';

export default function JobDetails() {
  return (
    <AccountGate>
      <Listing />
    </AccountGate>
  );
}

function Listing() {
  const user = useInboxUser();
  const { session, profile } = useAccount();
  const { id, application } = useLocalSearchParams<{ id: string; application?: string }>();
  const { saved, toggle } = usePreferences();
  const result = useJob(id);
  const job = result.data;
  const participant = !!job && !!user && (job.client_id === user || job.worker_id === user);
  const order = useQuery({
    queryKey: ['job-order', job?.id, user],
    enabled: participant && job?.status === 'in_progress',
    queryFn: async () => {
      const { data, error } = await supabase.from('orders').select('id,status')
        .eq('job_id', job!.id).maybeSingle<{ id: string; status: string }>();
      if (error) throw error;
      return data;
    },
  });
  const active = saved.includes(id);
  if (!job)
    return (
      <Page detail>
        {result.isPending ? (
          <ActivityIndicator />
        ) : result.isError ? (
          <Empty title="Couldn’t load this job" body="Check your connection and try again." icon={SearchX}>
            <Button label="Retry" onPress={() => void result.refetch()} />
          </Empty>
        ) : (
          <Empty title="Job unavailable" body="This listing is no longer available." icon={SearchX}>
            {active && <Button label="Remove from saved" onPress={() => toggle(id)} />}
            <Button label="Browse jobs" onPress={() => router.replace('/jobs')} />
          </Empty>
        )}
      </Page>
    );

  return (
    <Page detail>
      <View style={shared.group}>
        <View style={shared.row}>
          <CategoryIcon name={job.category} />
          <Copy variant="label" style={{ flex: 1 }}>
            {job.category}
          </Copy>
          <Copy
            variant="caption"
            style={{ color: isOpen(job) ? color.green : color.muted, textTransform: 'uppercase' }}
          >
            {status(job)}
          </Copy>
        </View>
        <Copy variant="title">{job.title}</Copy>
        <PostedBy user={job.client_id} />
        <View style={shared.row}>
          <JobMeta job={job} />
          <JobShare job={job} label />
        </View>
      </View>
      <View style={[shared.card, shared.row, { padding: space.lg }]}>
        <View>
          <Copy muted variant="small">
            Budget
          </Copy>
          <Copy variant="heading">{money(job.budget)}</Copy>
        </View>
        <View>
          <Copy muted variant="small">
            Deadline
          </Copy>
          <Copy variant="label">{new Date(job.deadline).toLocaleString('en-ZA')}</Copy>
        </View>
      </View>
      {user && job.job_type === 'physical' && job.worker_id === user && (
        <MyTrypReward key={user + job.id} job={job.id} worker={user} />
      )}
      {!!application && <Applications job={job} selectedId={application} />}
      {profile?.id === job.client_id && job.status === 'open' && (
        <JobFundingActions job={job} user={profile.id} email={session?.user.email} />
      )}
      <View style={shared.group}>
        <Copy variant="heading">About the job</Copy>
        <Copy>{job.description}</Copy>
        {job.images?.map((uri) => (
          <Image
            key={uri}
            source={{ uri }}
            resizeMode="contain"
            style={{ height: 240, borderRadius: radius.card }}
            accessibilityLabel="Job photo"
          />
        ))}
      </View>
      {job.status === 'in_progress' &&
        job.worker_id &&
        (job.client_id === user || job.worker_id === user) && (
          <View style={shared.row}>
            <Button
              label="Open job chat"
              icon={MessageCircle}
              onPress={() => router.push({ pathname: '/chat/[id]', params: { id: job.id } })}
            />
            <Button label="View escrow" icon={Wallet} onPress={() => router.push('/wallet?section=Escrow')} />
          </View>
        )}
      {order.data?.status === 'in_progress' && job.worker_id === user && (
        <SubmitWorkButton orderId={order.data.id} />
      )}
      {order.data?.status === 'awaiting_approval' && job.client_id === user && (
        <Button label="Work submitted · review escrow" icon={Wallet} onPress={() => router.push('/wallet?section=Escrow')} />
      )}
      {!application && <Applications job={job} />}
      <Button
        label={active ? 'Remove from saved' : 'Save job'}
        icon={active ? BookmarkCheck : Bookmark}
        onPress={() => toggle(id)}
      />
    </Page>
  );
}

function JobFundingActions({ job, user, email }: { job: NonNullable<ReturnType<typeof useJob>['data']>; user: string; email?: string }) {
  const cache = useQueryClient();
  const action = useAction();
  const [confirm, setConfirm] = useState(false);
  if (job.funding_status === 'legacy') {
    return (
      <View style={[shared.card, shared.group, { padding: space.lg }]}>
        <Copy variant="label">Reserve the full budget before accepting applications</Copy>
        <WalletGate user={user} email={email}>
          {({ ticket }) => <Submit label={'Reserve ' + money(job.budget)} busy={action.busy} error={action.error}
            onPress={() => action.run(async () => {
              const { error } = await supabase.rpc('wallet_fund_existing_job', { p_ticket: ticket, p_job: job.id });
              if (error) throw new Error(error.message.includes('Insufficient funds')
                ? 'Add funds to your wallet first.' : 'Could not reserve this job budget.');
              await Promise.all([cache.invalidateQueries({ queryKey: ['jobs'] }), cache.invalidateQueries({ queryKey: ['wallet'] })]);
            })} />}
        </WalletGate>
        {action.error?.includes('Add funds') && <Button label="Add funds to wallet" onPress={() => router.push('/wallet?section=Deposits')} />}
      </View>
    );
  }
  if (job.funding_status !== 'reserved') return null;
  return confirm ? (
    <View style={[shared.card, shared.group, { padding: space.lg }]}>
      <Copy>Cancel this open job? Its full budget will return to your wallet and pending applications will close.</Copy>
      <WalletGate user={user} email={email}>
        {({ ticket }) => <Submit label="Cancel job and return funds" busy={action.busy} error={action.error}
          onPress={() => action.run(async () => {
            const { error } = await supabase.rpc('wallet_cancel_job', { p_ticket: ticket, p_job: job.id });
            if (error) throw new Error('Could not cancel this job. Refresh the job and wallet.');
            await Promise.all([cache.invalidateQueries({ queryKey: ['jobs'] }), cache.invalidateQueries({ queryKey: ['wallet'] })]);
            setConfirm(false);
          })} />}
      </WalletGate>
      <Tap disabled={action.busy} onPress={() => setConfirm(false)}><Copy>Keep job open</Copy></Tap>
    </View>
  ) : <Tap onPress={() => setConfirm(true)}><Copy variant="small">Cancel job and return reserved funds</Copy></Tap>;
}

function SubmitWorkButton({ orderId }: { orderId: string }) {
  const cache = useQueryClient();
  const action = useAction();
  return <Submit label="Submit work for review" busy={action.busy} error={action.error}
    onPress={() => action.run(async () => {
      await submitWork(orderId);
      await Promise.all([cache.invalidateQueries({ queryKey: ['jobs'] }), cache.invalidateQueries({ queryKey: ['wallet'] })]);
    })} />;
}

function PostedBy({ user }: { user: string }) {
  const { data } = useQuery({
    queryKey: ['jobs', 'poster', user],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('public_profiles')
        .select('display_name,user_type')
        .eq('id', user)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    retry: false,
  });
  if (!data) return null;
  const label =
    data.user_type === 'organisation'
      ? 'Organisation'
      : data.user_type === 'employer'
        ? 'Individual employer'
        : 'Posted by';
  return (
    <View style={[shared.row, { justifyContent: 'flex-start' }]}>
      {data.user_type === 'organisation' && <Logo user={user} size={44} />}
      <Copy variant="small" muted style={{ flex: 1 }}>
        {label} · {data.display_name}
      </Copy>
    </View>
  );
}

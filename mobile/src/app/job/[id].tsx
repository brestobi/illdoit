import { Logo } from '@/components/WorkFiles';
import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, BookmarkCheck, MessageCircle, SearchX, Wallet } from 'lucide-react-native';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useInboxUser } from '@/inbox/data';
import { ActivityIndicator, Image, View } from 'react-native';
import { AccountGate } from '@/auth/AccountGate';
import { Applications } from '@/components/Applications';
import { JobShare } from '@/components/JobShare';
import { CategoryIcon, JobMeta } from '@/components/Jobs';
import { Button, Copy, Empty, Page, shared } from '@/components/ui';
import { isOpen, money, status } from '@/marketplace/catalog';
import { usePreferences } from '@/marketplace/preferences';
import { useJob } from '@/marketplace/search';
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
  const { id, application } = useLocalSearchParams<{ id: string; application?: string }>();
  const { saved, toggle } = usePreferences();
  const result = useJob(id);
  const job = result.data;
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
      {!!application && <Applications job={job} selectedId={application} />}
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
      {!application && <Applications job={job} />}
      <Button
        label={active ? 'Remove from saved' : 'Save job'}
        icon={active ? BookmarkCheck : Bookmark}
        onPress={() => toggle(id)}
      />
    </Page>
  );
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

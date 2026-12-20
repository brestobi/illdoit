import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Bookmark, ChevronDown, Plus, Search } from 'lucide-react-native';
import { View } from 'react-native';
import { useAccount } from '@/auth/account';
import { isHiring } from '@/auth/roles';
import { ApplicationHistory } from '@/components/Activity';
import { Choices } from '@/components/Choices';
import { JobList } from '@/components/Jobs';
import { Button, Copy, Empty, Location, Page, shared, Tap } from '@/components/ui';
import { stages, type Stage } from '@/marketplace/activity';
import { color } from '@/theme';
import { usePreferences } from '@/marketplace/preferences';

export default function Jobs() {
  const { city, saved } = usePreferences();
  const { session, profile } = useAccount();
  const role = profile?.user_type;
  const org = role === 'organisation';
  const hiring = isHiring(role);
  const { list, stage } = useLocalSearchParams<{ list?: string; stage?: string }>();
  const lists = {
    all: 'All jobs',
    saved: 'Saved',
    mine: org ? 'Openings' : 'Posted',
    applied: 'Applied',
    received: org ? 'Applicants' : 'Offers',
  };
  type List = keyof typeof lists;
  const id = session?.user.id;
  const finding: List[] = ['all', 'saved', 'applied'];
  const posting: List[] = ['mine', 'received'];
  const keys = hiring ? [...posting, ...finding] : [...finding, ...posting];
  const [choosingStage, setChoosingStage] = useState(false);
  const selected = keys.find((key) => key === list) ?? keys[0];
  const received = selected === 'received';
  const filters: readonly Stage[] = received ? [...stages, 'shortlisted'] : stages;
  const status = filters.find((value) => value === stage) ?? 'all';
  const names: Record<Stage, string> = {
    all: 'All',
    pending: received ? 'To review' : 'Pending',
    accepted: received ? 'Hired' : 'Accepted',
    rejected: 'Declined',
    withdrawn: 'Withdrawn',
    shortlisted: 'Shortlisted',
  };
  const open = stage === 'open';
  const select = (key: List) => {
    setChoosingStage(false);
    router.setParams({ list: key, stage: 'all' });
  };
  const viewingHiring = posting.includes(selected);
  const visible = viewingHiring ? posting : finding;

  return (
    <Page>
      <View style={shared.row}>
        <Copy variant="title">{viewingHiring ? 'Hiring' : 'Jobs'}</Copy>
        {role === 'job_seeker' && !viewingHiring ? (
          <Button icon={Search} label="Find work" onPress={() => router.navigate('/explore')} />
        ) : (
          <Button
            icon={Plus}
            label={org ? 'Post an opening' : 'Post a job'}
            onPress={() => router.push('/post-job')}
          />
        )}
      </View>
      <View style={shared.row}>
        <Choices
          options={visible.map((key) => lists[key])}
          value={lists[selected]}
          select={(value) => select(visible.find((key) => lists[key] === value) ?? 'all')}
        />
        <Tap
          hitSlop={6}
          style={{ minHeight: 44, justifyContent: 'center' }}
          onPress={() => select(viewingHiring ? 'all' : 'mine')}
        >
          <Copy variant="small" style={{ textDecorationLine: 'underline' }}>
            {viewingHiring ? 'Browse jobs' : 'Hiring'}
          </Copy>
        </Tap>
      </View>
      {selected === 'all' && <Location />}
      {!id && selected !== 'all' && selected !== 'saved' ? (
        <Empty
          art="search"
          icon={Bookmark}
          title="Sign in to see your work"
          body="Keep track of jobs you post and applications you send."
        >
          <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        </Empty>
      ) : selected === 'saved' && !saved.length ? (
        <Empty
          art="search"
          icon={Bookmark}
          title="No saved jobs yet"
          body="Tap the bookmark on a job to keep it here."
        >
          <Button label="Browse jobs" onPress={() => select('all')} />
        </Empty>
      ) : selected === 'applied' || selected === 'received' ? (
        <View style={shared.group}>
          <View style={shared.row}>
            <Copy variant="heading">
              {received ? (org ? 'Applicants' : 'Offers received') : 'My applications'}
            </Copy>
            <Tap
              accessibilityState={{ expanded: choosingStage }}
              accessibilityLabel={'Filter applications, ' + names[status]}
              style={[shared.row, shared.card, { paddingHorizontal: 12, minHeight: 44 }]}
              onPress={() => setChoosingStage(!choosingStage)}
            >
              <Copy variant="small">{names[status]}</Copy>
              <ChevronDown color={color.ink} size={16} />
            </Tap>
          </View>
          {choosingStage && (
            <Choices
              options={filters.map((key) => names[key])}
              value={names[status]}
              select={(value) => {
                setChoosingStage(false);
                router.setParams({ stage: filters.find((key) => names[key] === value) ?? 'all' });
              }}
            />
          )}
          <ApplicationHistory user={id!} direction={selected} stage={status} />
        </View>
      ) : selected === 'mine' ? (
        <View style={shared.group}>
          <Choices
            options={['All posts', 'Open now'] as const}
            value={open ? 'Open now' : 'All posts'}
            select={(value) => router.setParams({ stage: value === 'Open now' ? 'open' : 'all' })}
          />
          <JobList filters={{ postedBy: id, openOnly: open }} />
        </View>
      ) : (
        <JobList filters={selected === 'saved' ? { saved } : { city }} />
      )}
    </Page>
  );
}

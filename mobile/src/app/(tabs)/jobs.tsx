import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, Plus } from 'lucide-react-native';
import { View } from 'react-native';
import { useAccount } from '@/auth/account';
import { Choices } from '@/components/Choices';
import { JobList } from '@/components/Jobs';
import { Button, Copy, Empty, Location, Page, shared } from '@/components/ui';
import { usePreferences } from '@/marketplace/preferences';

const lists = { all: 'All jobs', saved: 'Saved', mine: 'Posted', applied: 'Applied' } as const;

export default function Jobs() {
  const { city, saved } = usePreferences();
  const { session } = useAccount();
  const { list } = useLocalSearchParams<{ list?: string }>();
  const keys = Object.keys(lists) as (keyof typeof lists)[];
  const selected = keys.find(key => key === list) ?? 'all';
  const id = session?.user.id;
  const filters = {
    all: { city }, saved: { saved }, mine: { postedBy: id }, applied: { appliedBy: id },
  };
  return (
    <Page>
      <View style={shared.row}>
        <Copy variant="title">Jobs</Copy>
        <Button icon={Plus} label="Post a job" onPress={() => router.push('/post-job')} />
      </View>
      <Choices options={Object.values(lists)} value={lists[selected]}
        select={value => router.setParams({ list: keys.find(key => lists[key] === value) ?? 'all' })} />
      {selected === 'all' && <Location />}
      {!id && (selected === 'mine' || selected === 'applied') ? (
        <Empty art="search" icon={Bookmark} title="Sign in to see your work" body="Keep track of jobs you post and applications you send.">
          <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        </Empty>
      ) : selected === 'saved' && !saved.length ? (
        <Empty art="search" icon={Bookmark} title="No saved jobs yet" body="Tap the bookmark on a job to keep it here.">
          <Button label="Browse jobs" onPress={() => router.setParams({ list: 'all' })} />
        </Empty>
      ) : <JobList filters={filters[selected]} />}
    </Page>
  );
}

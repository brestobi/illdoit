import { JobShare } from './JobShare';
import { router } from 'expo-router';
import { Bookmark, Globe2, MapPin, Search, SearchX, X } from 'lucide-react-native';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { SvgXml } from 'react-native-svg';
import { categories as drawings, palette, categoryFor } from './artwork';
import { Art, Pop, LoadingCards, Reveal } from './Visuals';
import { money, status, useCategories, type Job } from '@/marketplace/catalog';
import { useJobs, type Feed } from '@/marketplace/search';
import { usePreferences } from '@/marketplace/preferences';
import { color, radius, space, type } from '@/theme';
import { Button, Copy, Empty, shared, Tap } from './ui';

export function SearchBox({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  return (
    <View style={styles.search}>
      <Search size={21} color={color.ink} />
      <TextInput
        accessibilityLabel="Search jobs"
        placeholder="Search jobs, skills or suburbs"
        placeholderTextColor={color.muted}
        value={value}
        onChangeText={onChange}
        returnKeyType="search"
        maxLength={100}
        autoCorrect={false}
        style={styles.input}
      />
      {value.length > 0 && (
        <Tap accessibilityLabel="Clear search" hitSlop={12} onPress={() => onChange('')}>
          <X size={18} color={color.ink} />
        </Tap>
      )}
    </View>
  );
}

export function CategoryIcon({ name, active = false }: { name: string; active?: boolean }) {
  const key = categoryFor(name);
  return (
    <View
      style={[
        styles.tile,
        { backgroundColor: palette[key], borderWidth: active ? 2 : 0, borderColor: color.ink },
      ]}
    >
      <SvgXml xml={drawings[key]} width={38} height={38} />
    </View>
  );
}

export function CategoryPicker({ value, choose }: { value?: string; choose: (c: string) => void }) {
  const categories = useCategories();
  const popular = [
    'Cleaning Services',
    'Logo Design',
    'Plumbing',
    'Moving & Hauling',
    'Gardening & Landscaping',
    'Web Development',
    'Delivery & Courier',
    'Content Writing',
    'Hairdressing',
    'Tutor (In-person)',
  ];
  const rank = (name: string) => (name === value ? -1 : popular.includes(name) ? popular.indexOf(name) : 99);
  const names = categories.data?.map((item) => item.name).sort((a, b) => rank(a) - rank(b)) ?? popular;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>
      {names.map((name) => (
        <Tap
          accessibilityLabel={name}
          key={name}
          onPress={() => choose(name)}
          accessibilityState={{ selected: name === value }}
          style={styles.category}
        >
          <CategoryIcon name={name} active={value === name} />
          <Copy variant="caption" numberOfLines={2} style={{ textAlign: 'center' }}>
            {(
              {
                'Cleaning Services': 'Cleaning',
                'Logo Design': 'Design',
                'Moving & Hauling': 'Moving',
                'Gardening & Landscaping': 'Gardening',
                'Delivery & Courier': 'Delivery',
                'Web Development': 'Web dev',
                Hairdressing: 'Hair',
                'Content Writing': 'Writing',
                'Tutor (In-person)': 'Tutoring',
              } as Record<string, string>
            )[name] ?? name}
          </Copy>
        </Tap>
      ))}
    </ScrollView>
  );
}

export function JobMeta({ job }: { job: Job }) {
  const remote = job.job_type === 'digital';
  const Icon = remote ? Globe2 : MapPin;
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(job.created_at)) / 60000));
  const age =
    minutes < 1
      ? 'Just now'
      : minutes < 60
        ? minutes + ' min ago'
        : minutes < 1440
          ? Math.floor(minutes / 60) + ' hr ago'
          : Math.floor(minutes / 1440) + 'd ago';
  return (
    <View style={styles.meta}>
      <Icon size={14} color={color.muted} />
      <Copy variant="small" muted>
        {remote ? 'Remote' : job.location || 'In person'} · {age}
      </Copy>
    </View>
  );
}

export function JobCard({
  job,
  sample,
}: {
  job: Job;
  sample?: { saved: boolean; open: () => void; toggle: () => void };
}) {
  const { toggle, saved } = usePreferences();
  const active = sample?.saved ?? saved.includes(job.id);
  return (
    <View style={styles.card}>
      <Tap
        style={styles.open}
        onPress={sample?.open ?? (() => router.push({ pathname: '/job/[id]', params: { id: job.id } }))}
      >
        <CategoryIcon name={job.category} />
        <View style={styles.details}>
          <Copy variant="label">{job.title}</Copy>
          <JobMeta job={job} />
          {!!job.images?.[0] && (
            <Image
              source={{ uri: job.images[0] }}
              style={{ borderRadius: 12, aspectRatio: 1.5, marginVertical: 6 }}
            />
          )}
          <View style={shared.row}>
            <Copy variant="label">{money(job.budget)}</Copy>
            <Copy variant="caption" style={{ textTransform: 'capitalize', color: color.green }}>
              {job.job_applications?.[0]?.status ?? status(job)}
            </Copy>
          </View>
        </View>
      </Tap>
      <View style={{ marginRight: 3 }}>
        <Tap
          accessibilityLabel={(active ? 'Unsave ' : 'Save ') + job.title}
          accessibilityState={{ selected: active }}
          style={styles.save}
          onPress={sample?.toggle ?? (() => toggle(job.id))}
        >
          <Pop active={active}>
            <Bookmark
              size={22}
              color={active ? color.ink : color.muted}
              fill={active ? color.gold : 'none'}
              strokeWidth={1.8}
            />
          </Pop>
        </Tap>
        <JobShare job={job} sample={!!sample} />
      </View>
    </View>
  );
}

export function JobList({ filters, reset }: { filters: Feed; reset?: () => void }) {
  const { width } = useWindowDimensions();
  const feed = useJobs(filters);
  const { jobs } = feed;
  if (feed.isPending) return <LoadingCards label="Loading jobs" />;
  if (feed.isError && !jobs.length && filters.preview)
    return (
      <View style={[shared.card, shared.group, { padding: space.lg }]}>
        <View style={shared.row}>
          <Art name="offline" width={76} />
          <View style={{ flex: 1, gap: 4 }}>
            <Copy variant="label">Live jobs unavailable</Copy>
            <Copy muted variant="small">
              Explore sample listings while we reconnect.
            </Copy>
          </View>
        </View>
        <View style={shared.row}>
          <Button label="Try the preview" onPress={() => router.push('/preview')} />
          <Tap style={{ padding: 12 }} onPress={() => void feed.refetch()}>
            <Copy variant="label">Retry</Copy>
          </Tap>
        </View>
      </View>
    );
  if (feed.isError && !jobs.length)
    return (
      <Empty
        icon={SearchX}
        art="offline"
        title="Couldn’t load jobs"
        body="Check your connection and try again."
      >
        <Button label="Retry" onPress={() => void feed.refetch()} />
      </Empty>
    );
  if (!jobs.length) {
    const body = filters.postedBy
      ? 'Jobs you publish will appear here.'
      : filters.appliedBy
        ? 'You can track your bids here after you apply.'
        : filters.saved
          ? 'Your bookmarked listings are no longer available.'
          : reset
            ? 'Try a different search, category or city.'
            : 'Check back soon for new work.';
    return (
      <Empty icon={SearchX} art="search" title={reset ? 'No matching jobs' : 'No jobs here yet'} body={body}>
        {reset ? (
          <Button label="Clear filters" onPress={reset} />
        ) : (
          <Button label="Refresh" onPress={() => void feed.refetch()} />
        )}
      </Empty>
    );
  }
  return (
    <View style={styles.grid}>
      {jobs.map((job, index) => (
        <Reveal index={index} key={job.id} style={{ width: width >= 760 ? '49%' : '100%' }}>
          <JobCard job={job} />
        </Reveal>
      ))}
      {feed.isError && !feed.isFetchNextPageError && (
        <Tap onPress={() => void feed.refetch()}>
          <Copy>Couldn’t refresh jobs. Try again</Copy>
        </Tap>
      )}
      {feed.hasNextPage &&
        (feed.isFetchingNextPage ? (
          <ActivityIndicator />
        ) : (
          <Button
            label={feed.isFetchNextPageError ? 'Retry loading more' : 'Load more'}
            onPress={() => void feed.fetchNextPage()}
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    ...shared.row,
    ...shared.card,
    paddingHorizontal: space.lg,
    gap: space.md,
    borderRadius: radius.pill,
  },
  input: { flex: 1, minWidth: 0, height: 52, color: color.ink, ...type.small, fontSize: 15, padding: 0 },
  categories: { gap: space.sm },
  category: { alignItems: 'center', gap: space.sm, width: 72 },
  tile: { width: 58, height: 58, borderRadius: 19, justifyContent: 'center', alignItems: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md, justifyContent: 'space-between' },
  card: { ...shared.card, flexDirection: 'row', alignItems: 'flex-start', flexGrow: 1 },
  open: { flex: 1, gap: space.md, padding: space.lg, paddingRight: 0, flexDirection: 'row' },
  details: { gap: space.xs, flex: 1 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.xs, flexWrap: 'wrap' },
  save: { alignItems: 'center', justifyContent: 'center', width: 46, height: 50 },
});

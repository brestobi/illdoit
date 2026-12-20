import { router } from 'expo-router';
import {
  ArrowUpRight,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock3,
  Inbox,
  ListChecks,
} from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { type Role, roles } from '@/auth/roles';
import { useActivity, useApplicationHistory, type Direction, type Stage } from '@/marketplace/activity';
import { isOpen, money } from '@/marketplace/catalog';
import { color, radius, space } from '@/theme';
import { LoadingCards, Reveal } from './Visuals';
import { Button, Copy, Empty, shared, Tap } from './ui';

export function ActivitySummary({ user, role }: { user: string; role: Role }) {
  const seeker = role === 'job_seeker';
  const org = role === 'organisation';
  const direction = seeker ? 'applied' : 'received';
  const counts = useActivity(user, direction);
  const tiles = [
    {
      label: seeker ? 'Applied' : org ? 'Openings' : 'Open jobs',
      icon: ClipboardList,
      list: seeker ? 'applied' : 'mine',
      stage: seeker ? 'all' : 'open',
    },
    {
      label: seeker ? 'Pending' : org ? 'To review' : 'New offers',
      icon: seeker ? Clock3 : Inbox,
      list: direction,
      stage: 'pending',
    },
    { label: seeker ? 'Accepted' : 'Hires', icon: CheckCircle2, list: direction, stage: 'accepted' },
  ];
  return (
    <View style={shared.group}>
      <View style={styles.metrics}>
        {tiles.map(({ label, icon: Icon, list, stage }, index) => (
          <Tap
            key={label}
            style={styles.tile}
            accessibilityLabel={label + (counts.data ? ', ' + counts.data[index] : '')}
            onPress={() => router.navigate({ pathname: '/jobs', params: { list, stage } })}
          >
            <View style={shared.row}>
              <View style={[styles.icon, { backgroundColor: roles[role].tint }]}>
                <Icon size={17} color={color.ink} />
              </View>
              <ArrowUpRight size={14} color={color.muted} />
            </View>
            <Copy variant="title" adjustsFontSizeToFit numberOfLines={1}>
              {counts.data?.[index] ?? '–'}
            </Copy>
            <Copy variant="caption" muted>
              {label}
            </Copy>
          </Tap>
        ))}
      </View>
      {counts.isError && (
        <Tap onPress={() => void counts.refetch()} hitSlop={8}>
          <Copy variant="small" muted>
            Couldn’t refresh counts. Tap to retry.
          </Copy>
        </Tap>
      )}
    </View>
  );
}

const labels: Record<string, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  rejected: 'Declined',
  withdrawn: 'Withdrawn',
};

export function ApplicationHistory({
  user,
  direction,
  stage,
  preview = false,
}: {
  user: string;
  direction: Direction;
  stage: Stage;
  preview?: boolean;
}) {
  const received = direction === 'received';
  const result = useApplicationHistory(user, direction, stage, preview);
  const rows = result.data?.pages.flatMap((page) => page.rows) ?? [];
  const entries = Array.from(new Map(rows.map((row) => [row.id, row])).values());
  if (result.isPending) return <LoadingCards label="Loading applications" />;
  if (!entries.length && result.isError)
    return <Button label="Retry loading applications" onPress={() => void result.refetch()} />;
  if (!entries.length) {
    const body =
      stage === 'shortlisted'
        ? 'Shortlist an offer from its job page. Pending offers stay here while the job is open.'
        : received
          ? stage === 'pending'
            ? 'New applications for active listings will appear here.'
            : 'Applicants for your listings will appear here.'
          : 'You can track each offer you send here.';
    if (preview)
      return (
        <View style={[shared.card, styles.card]}>
          <Copy muted variant="small">
            {body}
          </Copy>
        </View>
      );
    return (
      <Empty
        icon={ListChecks}
        title={stage === 'all' ? 'No applications yet' : 'No matching applications'}
        body={body}
      >
        {stage === 'all' ? (
          <Button
            label={received ? 'See posted jobs' : 'Find jobs'}
            onPress={() => router.setParams({ list: received ? 'mine' : 'all', stage: 'all' })}
          />
        ) : (
          <Button label="Show all applications" onPress={() => router.setParams({ stage: 'all' })} />
        )}
      </Empty>
    );
  }
  return (
    <View style={shared.group}>
      {entries.map((row, index) => {
        const job = row.jobs;
        const closed = row.status === 'pending' && !isOpen(job);
        const badge = closed ? 'Closed' : (labels[row.status] ?? row.status);
        const tint = closed
          ? color.paper
          : row.status === 'accepted'
            ? color.mint
            : row.status === 'pending'
              ? '#FFF1BD'
              : color.paper;
        return (
          <Reveal key={row.id} index={index}>
            <Tap
              style={[shared.card, styles.card]}
              onPress={() =>
                router.push({
                  pathname: '/job/[id]',
                  params: { id: job.id, application: row.id },
                })
              }
            >
              <View style={shared.row}>
                <Copy variant="caption" style={[styles.status, { backgroundColor: tint }]}>
                  {badge}
                </Copy>
                <Copy muted variant="caption">
                  {new Date(row.created_at).toLocaleDateString('en-ZA')}
                </Copy>
              </View>
              <View style={[shared.row, { flexWrap: 'nowrap' }]}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Copy variant="label">{received ? (row.name ?? 'Private applicant') : job.title}</Copy>
                  {received && (
                    <Copy variant="small" muted>
                      {job.title}
                    </Copy>
                  )}
                </View>
                <ChevronRight size={18} color={color.muted} />
              </View>
              <View style={shared.row}>
                <Copy variant="label">{money(row.bid_amount ?? job.budget)}</Copy>
                <Copy variant="small" muted>
                  Budget {money(job.budget)}
                </Copy>
              </View>
            </Tap>
          </Reveal>
        );
      })}
      {result.isError && !result.isFetchNextPageError && (
        <Tap onPress={() => void result.refetch()}>
          <Copy>Couldn’t refresh. Tap to retry.</Copy>
        </Tap>
      )}
      {result.hasNextPage && (
        <Button
          label={result.isFetchingNextPage ? 'Loading…' : result.isFetchNextPageError ? 'Retry' : 'Load more'}
          onPress={() => {
            if (!result.isFetching) void result.fetchNextPage();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', gap: space.sm },
  tile: { ...shared.card, flex: 1, gap: space.xs, padding: space.md },
  icon: { borderRadius: 10, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  status: { paddingVertical: 4, paddingHorizontal: 10, borderRadius: radius.pill },
  card: { padding: space.lg, gap: space.md },
});

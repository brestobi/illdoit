import { router } from 'expo-router';
import { SvgXml } from 'react-native-svg';
import { mark } from '@/components/artwork';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useAccount, type Profile } from '@/auth/account';
import { isHiring, isRole, RoleBadge } from '@/auth/roles';
import { ArrowRight, Bookmark, ClipboardList, Star, Store } from 'lucide-react-native';
import { ActivitySummary, ApplicationHistory } from '@/components/Activity';
import { Art } from '@/components/Visuals';
import { Hero } from '@/components/Hero';
import { NotificationsButton } from '@/inbox/Badge';
import { CategoryPicker, JobList, SearchBox } from '@/components/Jobs';
import { Button, Copy, Location, Page, shared, Tap } from '@/components/ui';
import { usePreferences } from '@/marketplace/preferences';
import { color, space } from '@/theme';

export default function Home() {
  const { city } = usePreferences();
  const { profile } = useAccount();
  const hiring = profile && isHiring(profile.user_type);
  const preference = profile?.user_type === 'job_seeker' ? profile.preferred_job_type : 'both';
  const work = preference === 'both' ? undefined : preference;
  const [query, setQuery] = useState('');
  const searching = !!query.trim();

  return (
    <Page>
      <View style={styles.top}>
        <View style={shared.row}>
          <View style={styles.brand}>
            <View style={styles.mark}>
              <SvgXml xml={mark} width={34} height={34} />
            </View>
            <Copy variant="heading" style={styles.name}>
              I’ll Do It
            </Copy>
          </View>
          <View style={shared.row}>
            <Location />
            <NotificationsButton />
          </View>
        </View>
        {profile && isRole(profile.user_type) && (
          <View style={shared.row}>
            <RoleBadge role={profile.user_type} />
            <Tap hitSlop={10} onPress={() => router.navigate('/profile')}>
              <Copy variant="small" numberOfLines={1} style={{ maxWidth: 190 }}>
                {profile.display_name} ↗
              </Copy>
            </Tap>
          </View>
        )}
        {!hiring && <SearchBox value={query} onChange={setQuery} />}
        {!hiring && !searching && profile?.user_type !== 'job_seeker' && <Hero />}
        {profile?.user_type === 'job_seeker' && !!profile.skills?.length && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space.sm }}
          >
            {profile.skills.map((skill) => (
              <Tap
                key={skill}
                accessibilityState={{ selected: query === skill }}
                style={[styles.skill, query === skill && { backgroundColor: color.gold }]}
                onPress={() => setQuery(query === skill ? '' : skill)}
              >
                <Copy variant="small">{skill}</Copy>
              </Tap>
            ))}
          </ScrollView>
        )}
      </View>
      {hiring && profile ? (
        <HiringHome profile={profile} />
      ) : (
        <>
          {profile?.user_type === 'job_seeker' && !searching && (
            <View style={shared.group}>
              <View style={shared.row}>
                <Copy variant="heading">My applications</Copy>
                <Tap style={shared.row} hitSlop={10} onPress={() => router.navigate('/jobs?list=saved')}>
                  <Bookmark size={17} color={color.ink} />
                  <Copy variant="small">Saved jobs</Copy>
                </Tap>
              </View>
              <ActivitySummary user={profile.id} role="job_seeker" />
            </View>
          )}
          {!searching && (
            <View style={shared.group}>
              <Copy variant="heading">Categories</Copy>
              <CategoryPicker
                choose={(category) => router.navigate({ pathname: '/explore', params: { category } })}
              />
            </View>
          )}
          <View style={shared.group}>
            <View style={shared.row}>
              <Copy variant="heading">
                {searching
                  ? 'Search results'
                  : work === 'digital'
                    ? 'Remote jobs'
                    : work === 'physical'
                      ? 'In-person jobs'
                      : 'Latest jobs'}
              </Copy>
              {!searching && (
                <Tap hitSlop={10} onPress={() => router.navigate('/jobs?list=all')}>
                  <Copy variant="small" style={styles.link}>
                    See all
                  </Copy>
                </Tap>
              )}
            </View>
            <JobList
              filters={{ city, search: query, type: searching ? undefined : work, preview: !searching }}
              reset={searching ? () => setQuery('') : undefined}
            />
          </View>
        </>
      )}
    </Page>
  );
}

function HiringHome({ profile }: { profile: Profile }) {
  const organisation = profile.user_type === 'organisation';
  const { width, fontScale } = useWindowDimensions();
  return (
    <>
      <View style={[styles.hiring, { backgroundColor: organisation ? '#EAE2FF' : color.mint }]}>
        <View style={[shared.row, { flexWrap: 'nowrap', width: '100%' }]}>
          <View style={{ flex: 1, gap: space.sm }}>
            <Copy variant="title">{organisation ? 'Recruitment' : 'Need a hand?'}</Copy>
            <Copy variant="small">
              {organisation
                ? 'Review applicants and fill your openings.'
                : 'Set a budget and compare offers for your task.'}
            </Copy>
          </View>
          {width / fontScale >= 370 && <Art name={organisation ? 'review' : 'inbox'} width={94} />}
        </View>
        <Button
          label={organisation ? 'Post an opening' : 'Post a job'}
          onPress={() => router.push('/post-job')}
        />
      </View>
      <ActivitySummary user={profile.id} role={organisation ? 'organisation' : 'employer'} />
      <Tap style={styles.shortcut} onPress={() => router.navigate('/jobs?list=received&stage=shortlisted')}>
        <Star size={18} color={color.ink} fill={color.gold} />
        <Copy variant="label">My shortlist</Copy>
        <ArrowRight size={18} color={color.ink} />
      </Tap>
      {organisation ? (
        <View style={shared.group}>
          <View style={shared.row}>
            <Copy variant="heading">Awaiting review</Copy>
            <Tap
              style={shared.row}
              hitSlop={8}
              onPress={() => router.navigate('/jobs?list=received&stage=pending')}
            >
              <Copy variant="small">See all</Copy>
              <ArrowRight size={16} color={color.ink} />
            </Tap>
          </View>
          <ApplicationHistory user={profile.id} direction="received" stage="pending" preview />
        </View>
      ) : (
        <View style={shared.row}>
          <Tap style={styles.shortcut} onPress={() => router.navigate('/services')}>
            <Store size={18} color={color.ink} />
            <Copy variant="small">Find services</Copy>
          </Tap>
          <Tap style={styles.shortcut} onPress={() => router.push('/orders')}>
            <ClipboardList size={18} color={color.ink} />
            <Copy variant="small">My orders</Copy>
          </Tap>
        </View>
      )}
      <View style={shared.group}>
        <View style={shared.row}>
          <Copy variant="heading">{organisation ? 'Your openings' : 'Jobs you posted'}</Copy>
          <Tap style={shared.row} hitSlop={8} onPress={() => router.navigate('/jobs?list=mine&stage=all')}>
            <Copy variant="small">See all</Copy>
            <ArrowRight color={color.ink} size={16} />
          </Tap>
        </View>
        <JobList filters={{ postedBy: profile.id, preview: true }} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  skill: {
    ...shared.card,
    paddingHorizontal: space.lg,
    minHeight: 42,
    justifyContent: 'center',
    borderRadius: 24,
  },
  hiring: { borderRadius: 24, padding: space.gutter, gap: space.lg, alignItems: 'flex-start' },
  shortcut: { ...shared.card, ...shared.row, flexGrow: 1, padding: space.md, justifyContent: 'center' },
  top: { gap: space.lg },
  brand: { ...shared.row, flexWrap: 'nowrap' },
  mark: {
    borderRadius: 11,
    width: 34,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    transform: [{ rotate: '-8deg' }],
  },
  name: { fontSize: 23, letterSpacing: -1, flexShrink: 1 },
  link: { fontFamily: 'Bold', textDecorationLine: 'underline' },
});

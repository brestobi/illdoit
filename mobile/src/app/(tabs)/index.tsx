import { router } from 'expo-router';
import { SvgXml } from 'react-native-svg';
import { mark } from '@/components/artwork';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Hero } from '@/components/Hero';
import { NotificationsButton } from '@/inbox/Badge';
import { CategoryPicker, JobList, SearchBox } from '@/components/Jobs';
import { Copy, Location, Page, shared, Tap } from '@/components/ui';
import { usePreferences } from '@/marketplace/preferences';
import { color, space } from '@/theme';

export default function Home() {
  const { city } = usePreferences();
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
        <SearchBox value={query} onChange={setQuery} />
        {!searching && <Hero />}
      </View>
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
          <Copy variant="heading">{searching ? 'Search results' : 'Latest jobs'}</Copy>
          {!searching && (
            <Tap hitSlop={10} onPress={() => router.navigate('/jobs?list=all')}>
              <Copy variant="small" style={styles.link}>
                See all
              </Copy>
            </Tap>
          )}
        </View>
        <JobList
          filters={{ city, search: query, preview: !searching }}
          reset={searching ? () => setQuery('') : undefined}
        />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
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

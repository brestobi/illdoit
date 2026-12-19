import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Choices } from '@/components/Choices';
import { CategoryPicker, JobList, SearchBox } from '@/components/Jobs';
import { Copy, Location, Page, shared, Tap } from '@/components/ui';
import { nationwide } from '@/marketplace/catalog';
import { usePreferences } from '@/marketplace/preferences';

const modes = ['All', 'In person', 'Remote'] as const;

export default function Explore() {
  const { city, setCity } = usePreferences();
  const params = useLocalSearchParams<{ category?: string }>();
  const category = params.category;
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<typeof modes[number]>('All');
  const [order, setOrder] = useState<'Newest' | 'Highest budget'>('Newest');
  const filtered = !!(category || query || mode !== 'All' || city !== nationwide);

  function reset() {
    setQuery('');
    setMode('All');
    setCity(nationwide);
    router.setParams({ category: '' });
  }

  return (
    <Page>
      <View style={shared.row}>
        <Copy variant="title">Explore</Copy>
        <Location />
      </View>
      <SearchBox value={query} onChange={setQuery} />
      <CategoryPicker value={category}
        choose={name => router.setParams({ category: name === category ? '' : name })} />
      <Choices options={modes} value={mode} select={setMode} />
      <View style={shared.group}>
        <View style={shared.row}>
          <Copy variant="heading">{category || 'Open jobs'}</Copy>
          {filtered && (
            <Tap onPress={reset} hitSlop={10}><Copy variant="small">Clear filters</Copy></Tap>
          )}
        </View>
        <Choices options={['Newest', 'Highest budget'] as const} value={order} select={setOrder} />
        <JobList filters={{ city, search: query, category, highestFirst: order === 'Highest budget',
          type: mode === 'All' ? undefined : mode === 'Remote' ? 'digital' : 'physical' }}
          reset={filtered ? reset : undefined} />
      </View>
    </Page>
  );
}

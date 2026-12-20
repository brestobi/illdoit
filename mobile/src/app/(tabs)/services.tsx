import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Package, Plus, Store } from 'lucide-react-native';
import { useAccount } from '@/auth/account';
import { isHiring } from '@/auth/roles';
import { Choices } from '@/components/Choices';
import { ServiceCard, type Listing, type Seller } from '@/components/ServiceCard';
import { LoadingCards, Reveal } from '@/components/Visuals';
import { Button, Copy, Empty, Location, Page, shared, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { nationwide } from '@/marketplace/catalog';
import { usePreferences } from '@/marketplace/preferences';
import { color, space } from '@/theme';

const sorts = ['Popular', 'Lowest price'] as const;
export default function Services() {
  const { city } = usePreferences();
  const { profile } = useAccount();
  const { width } = useWindowDimensions();
  const [sort, setSort] = useState<(typeof sorts)[number]>('Popular');
  const services = useQuery({
    queryKey: ['services', city, sort],
    retry: 1,
    queryFn: async () => {
      let query = supabase
        .from('services')
        .select(
          'id,user_id,title,description,category,price,delivery_time,images,rating,total_orders,service_type',
        )
        .eq('is_active', true)
        .gt('price', 0);
      query =
        sort === 'Popular'
          ? query.order('total_orders', { ascending: false }).order('rating', { ascending: false })
          : query.order('price');
      const { data, error } = await query.limit(60).returns<Listing[]>();
      if (error) throw error;
      if (!data.length) return [];
      const profiles = await supabase
        .from('public_profiles')
        .select('id,display_name,location,is_verified')
        .in('id', Array.from(new Set(data.map((item) => item.user_id))))
        .returns<Seller[]>();
      if (profiles.error) throw profiles.error;
      const people = new Map(profiles.data.map((row) => [row.id, row]));
      return data
        .map((item) => ({ item, seller: people.get(item.user_id) }))
        .filter(
          ({ item, seller }) =>
            city === nationwide ||
            item.service_type === 'digital' ||
            seller?.location?.toLowerCase().includes(city.toLowerCase()),
        );
    },
  });
  return (
    <Page>
      <View style={shared.row}>
        <Copy variant="title">Services</Copy>
        <Location />
      </View>
      <View style={shared.row}>
        {isHiring(profile?.user_type) ? (
          <Button label="Post a job" icon={Plus} onPress={() => router.push('/post-job')} />
        ) : (
          <Button label="Offer a service" icon={Plus} onPress={() => router.push('/service/new')} />
        )}
        <Tap style={[shared.row, { minHeight: 44 }]} onPress={() => router.push('/orders')}>
          <Package color={color.ink} size={20} />
          <Copy variant="label">My orders</Copy>
        </Tap>
      </View>
      <Choices options={sorts} value={sort} select={setSort} />
      {services.isPending ? (
        <LoadingCards label="Loading services" />
      ) : services.isError ? (
        <Empty
          icon={Store}
          art="offline"
          title="Couldn’t load services"
          body="Check your connection and try again."
        >
          <Button label="Try again" onPress={() => void services.refetch()} />
          <Tap style={{ padding: 12 }} onPress={() => router.push('/preview?mode=Services')}>
            <Copy variant="label">Explore sample services →</Copy>
          </Tap>
        </Empty>
      ) : !services.data.length ? (
        <Empty
          icon={Store}
          art="search"
          title="No services here yet"
          body="Try another city or offer your own service."
        >
          <Button label="Change city" onPress={() => router.push('/location')} />
        </Empty>
      ) : (
        <View style={[shared.row, { alignItems: 'stretch', rowGap: space.lg }]}>
          {services.data.map(({ item, seller }, i) => (
            <Reveal
              key={item.id}
              index={i}
              style={{ width: width >= 940 ? '32%' : width >= 640 ? '49%' : '100%' }}
            >
              <ServiceCard
                item={item}
                seller={seller}
                open={() => router.push({ pathname: '/service/[id]', params: { id: item.id } })}
              />
            </Reveal>
          ))}
        </View>
      )}
    </Page>
  );
}

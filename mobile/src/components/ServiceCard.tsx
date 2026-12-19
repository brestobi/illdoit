import { Image, StyleSheet, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { Star } from 'lucide-react-native';
import { color, radius, space } from '@/theme';
import { rand } from '@/wallet/data';
import { categories, categoryFor, palette } from './artwork';
import { Copy, shared, Tap } from './ui';

export type Listing = {
  id: string;
  user_id: string;
  title: string;
  category: string;
  description: string;
  service_type: string;
  delivery_time: number;
  total_orders: number;
  images: string[] | null;
  price: number;
  rating: number;
};
export type Seller = { id: string; display_name: string; location: string | null; is_verified: boolean };

export function Cover({ item }: { item: Listing }) {
  const key = categoryFor(item.category);
  if (item.images?.[0])
    return <Image source={{ uri: item.images[0] }} accessibilityLabel={item.title} style={styles.cover} />;
  return (
    <View style={[styles.cover, { backgroundColor: palette[key] }]}>
      <View style={styles.orbit} />
      <View style={styles.disk}>
        <SvgXml xml={categories[key]} width={84} height={84} />
      </View>
    </View>
  );
}

export function ServiceCard({ item, seller, open }: { item: Listing; seller?: Seller; open: () => void }) {
  return (
    <Tap style={[shared.card, styles.card]} onPress={open}>
      <Cover item={item} />
      <View style={{ padding: space.lg, gap: space.sm }}>
        <View style={shared.row}>
          <Copy variant="caption" muted>
            {item.service_type === 'digital' ? 'Remote' : seller?.location || 'In person'}
          </Copy>
          {item.rating > 0 ? (
            <View style={styles.score}>
              <Star color={color.ink} size={15} fill={color.gold} />
              <Copy variant="caption">{Number(item.rating).toFixed(1)}</Copy>
            </View>
          ) : (
            <Copy variant="caption">New listing</Copy>
          )}
        </View>
        <Copy variant="heading" numberOfLines={2}>
          {item.title}
        </Copy>
        <Copy muted variant="small">
          {seller?.display_name || 'Service provider'} · {item.delivery_time}{' '}
          {item.delivery_time === 1 ? 'day' : 'days'}
        </Copy>
        <View style={shared.row}>
          <Copy variant="label">{rand(item.price)}</Copy>
          <Copy variant="small">View service ↗</Copy>
        </View>
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', flexGrow: 1 },
  cover: {
    width: '100%',
    aspectRatio: 1.8,
    maxHeight: 280,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  orbit: {
    position: 'absolute',
    width: 184,
    height: 184,
    borderWidth: 1,
    borderColor: '#FFFFFFBB',
    borderRadius: radius.pill,
  },
  disk: {
    width: 122,
    height: 122,
    borderRadius: radius.pill,
    backgroundColor: '#FFFFFF80',
    alignItems: 'center',
    justifyContent: 'center',
  },
  score: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});

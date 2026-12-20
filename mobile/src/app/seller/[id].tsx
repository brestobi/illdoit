import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Image, View } from 'react-native';
import { Button, Copy, Page, shared } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { LoadingCards, SymbolArt } from '@/components/Visuals';
import { isRole, RoleBadge } from '@/auth/roles';
import { rand } from '@/wallet/data';
export default function Seller() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useQuery({
    queryKey: ['seller', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('public_profiles')
        .select('id,display_name,bio,avatar_url,location,rating,completed_jobs,is_verified,user_type')
        .eq('id', id)
        .single();
      if (error) throw error;
      const services = await supabase
        .from('services')
        .select('id,title,price,images')
        .eq('user_id', id)
        .eq('is_active', true);
      if (services.error) throw services.error;
      return { profile: data, services: services.data || [] };
    },
  });
  return (
    <Page detail>
      {q.data ? (
        <View style={shared.group}>
          {q.data.profile.avatar_url ? (
            <Image
              source={{ uri: q.data.profile.avatar_url }}
              style={{ width: 90, height: 90, borderRadius: 45 }}
            />
          ) : (
            <SymbolArt name="avatar" size={80} />
          )}
          <View style={[shared.row, { justifyContent: 'flex-start' }]}>
            <Copy variant="title">{q.data.profile.display_name}</Copy>
            {q.data.profile.user_type !== 'organisation' && q.data.profile.is_verified && (
              <SymbolArt name="verified" size={30} />
            )}
          </View>
          {isRole(q.data.profile.user_type) && <RoleBadge role={q.data.profile.user_type} />}
          <Copy>{q.data.profile.bio || 'Local service provider'}</Copy>
          <Copy muted>
            {q.data.profile.location || 'South Africa'} · ★ {q.data.profile.rating} ·{' '}
            {q.data.profile.completed_jobs} completed
          </Copy>
          <Copy variant="heading">Services</Copy>
          {q.data.services.map((s) => (
            <Button
              key={s.id}
              label={s.title + ' · ' + rand(s.price)}
              onPress={() => router.push({ pathname: '/service/[id]', params: { id: s.id } })}
            />
          ))}
        </View>
      ) : q.isPending ? (
        <LoadingCards label="Loading provider" />
      ) : (
        <Button label="Reload profile" onPress={() => void q.refetch()} />
      )}
    </Page>
  );
}

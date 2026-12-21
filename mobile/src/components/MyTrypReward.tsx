import { useQuery } from '@tanstack/react-query';
import { requireOptionalNativeModule } from 'expo';
import * as Clipboard from 'expo-clipboard';
import { Copy as CopyIcon, ExternalLink } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Linking, Platform, View } from 'react-native';
import { useAction } from '@/auth/forms';
import { supabase } from '@/lib/supabase';
import { color, radius, space } from '@/theme';
import { Button, Copy, shared, Tap } from './ui';

const launcher = Platform.OS === 'android'
  ? requireOptionalNativeModule<{ open: () => Promise<boolean> }>('MyTrypLauncher')
  : null;
const play = 'https://play.google.com/store/apps/details?id=com.hungrydevelopers.tryp';
type Reward = { code: string | null; rate: number | null };

export function MyTrypReward({ job, worker }: { job: string; worker: string }) {
  const action = useAction();
  const [copied, setCopied] = useState(false);
  const result = useQuery({
    queryKey: ['mytryp-reward', worker, job],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('mytryp_reward', { p_job: job });
      if (error) throw error;
      return data as Reward | null;
    },
    gcTime: 0,
    retry: 1,
    refetchInterval: q => q.state.data && !q.state.data.code && q.state.dataUpdateCount < 8 ? 15000 : false,
  });
  if (result.isPending || result.data === null) return null;
  const reward = result.data;
  if (!reward?.code || !reward.rate) return (
    <View style={[shared.card, shared.group, { padding: space.lg }]}>
      <Copy variant="label">{result.isError ? 'Couldn’t load your MyTryp reward' : 'MyTryp discount pending'}</Copy>
      <Copy muted variant="small">Your job is confirmed. You can check back here for your code.</Copy>
      <Tap disabled={result.isFetching} onPress={() => void result.refetch()}><Copy>Refresh reward</Copy></Tap>
    </View>
  );
  const code = reward.code;
  return (
    <View style={[shared.card, shared.group, { padding: space.lg, backgroundColor: color.mint }]}>
      <View style={[shared.row, { justifyContent: 'flex-start' }]}>
        <Image source={require('../../assets/brand/mytryp-logo-red.png')} style={styles.logo} resizeMode="contain" accessibilityLabel="MyTryp" />
        <Copy variant="heading">{reward.rate}% off a MyTryp fare</Copy>
      </View>
      <Copy variant="small">Use once in MyTryp under “Add promo code”. Both accounts must share a verified email or phone number.</Copy>
      <View style={{ backgroundColor: color.white, padding: space.md, borderRadius: radius.small }}>
        <Copy selectable variant="label">{code}</Copy>
      </View>
      <Tap disabled={action.busy} onPress={() => action.run(async () => {
        if (!await Clipboard.setStringAsync(code)) throw new Error('Select the code above to copy it.');
        setCopied(true);
      })}>
        <View style={[shared.row, { justifyContent: 'flex-start' }]}>
          <CopyIcon size={16} color={color.ink} />
          <Copy variant="label" accessibilityLiveRegion="polite">{copied ? 'Code copied' : 'Copy code'}</Copy>
        </View>
      </Tap>
      {Platform.OS !== 'ios' && <Button label={launcher ? 'Open MyTryp' : 'Get MyTryp on Google Play'}
        icon={ExternalLink} onPress={() => action.run(async () => {
          if (launcher && await launcher.open().catch(() => false)) return;
          await Linking.openURL(play).catch(() => { throw new Error('Couldn’t open Google Play. Search for MyTryp in the store.'); });
        })} />}
      {!!action.error && <Copy accessibilityRole="alert">{action.error}</Copy>}
    </View>
  );
}

const styles = { logo: { width: 34, height: 34 } };

import { router, useLocalSearchParams } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { Store } from 'lucide-react-native';
import { AccountGate } from '@/auth/AccountGate';
import { useAccount } from '@/auth/account';
import { Field, Submit, useAction } from '@/auth/forms';
import { Cover, type Listing } from '@/components/ServiceCard';
import { Art, LoadingCards, Progress, Reveal, SymbolArt } from '@/components/Visuals';
import { Button, Copy, Empty, Page, shared, Tap } from '@/components/ui';
import { WalletGate } from '@/wallet/access';
import { supabase } from '@/lib/supabase';
import { rand } from '@/wallet/data';
import { color, space } from '@/theme';

export default function ServiceDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session } = useAccount();
  return (
    <AccountGate>
      <Page detail>
        <Booking key={id + session?.user.id} id={id} />
      </Page>
    </AccountGate>
  );
}

function Booking({ id }: { id: string }) {
  const { session, profile } = useAccount();
  const cache = useQueryClient();
  const action = useAction();
  const [details, setDetails] = useState('');
  const [step, setStep] = useState(0);
  const [requestId, setRequestId] = useState(() => randomUUID());
  const service = useQuery({
    queryKey: ['service', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('services')
        .select('*')
        .eq('id', id)
        .eq('is_active', true)
        .single<Listing>();
      if (error) throw error;
      const seller = await supabase
        .from('public_profiles')
        .select('display_name,is_verified,user_type')
        .eq('id', data.user_id)
        .maybeSingle();
      return { ...data, person: seller.data };
    },
  });

  async function book(ticket: string) {
    const { error } = await supabase.rpc('wallet_book_service', {
      p_ticket: ticket,
      p_service: id,
      p_details: details.trim(),
      p_request: requestId,
    });
    if (error)
      throw new Error(
        error.message.includes('Insufficient')
          ? 'Your available balance is too low.'
          : 'Could not confirm booking. Check your orders before trying again.',
      );
    setStep(2);
    for (const key of ['wallet', 'services', 'orders']) void cache.invalidateQueries({ queryKey: [key] });
  }
  if (step === 2)
    return (
      <Reveal style={shared.group}>
        <Art name="complete" width={190} />
        <Copy variant="title">Service booked</Copy>
        <Copy>Your payment is held in escrow. Follow the provider’s progress in My orders.</Copy>
        <Button label="View my orders" onPress={() => router.replace('/orders')} />
      </Reveal>
    );
  if (service.isPending) return <LoadingCards label="Loading service" />;
  if (service.isError)
    return (
      <Empty art="offline" icon={Store} title="Service unavailable" body="This listing may have changed.">
        <Button label="Try again" onPress={() => void service.refetch()} />
      </Empty>
    );
  const item = service.data;
  return (
    <Reveal key={step} style={shared.group}>
      {step === 0 ? (
        <View style={[shared.card, { overflow: 'hidden' }]}>
          <Cover item={item} />
        </View>
      ) : (
        <>
          <Progress value={2 / 3} label="Booking review" />
          <Copy variant="label">Review booking</Copy>
        </>
      )}
      <Copy variant="title">{item.title}</Copy>
      <View style={shared.row}>
        <Copy variant="heading">{rand(item.price)}</Copy>
        <Copy muted variant="small">
          {item.delivery_time} {item.delivery_time === 1 ? 'day' : 'days'} ·{' '}
          {item.service_type === 'digital' ? 'Remote' : 'In person'}
        </Copy>
      </View>
      {step === 0 && <Copy>{item.description}</Copy>}
      {item.person && (
        <Tap
          style={[shared.card, shared.row, { padding: space.md }]}
          onPress={() => router.push({ pathname: '/seller/[id]', params: { id: item.user_id } })}
        >
          <SymbolArt name="avatar" size={40} />
          <Copy variant="label" style={{ flex: 1 }}>
            {item.person.display_name}
          </Copy>
          {item.person.user_type !== 'organisation' && item.person.is_verified && (
            <SymbolArt name="verified" size={26} />
          )}
          <Copy variant="small">Profile ↗</Copy>
        </Tap>
      )}
      {profile?.id === item.user_id ? (
        <Button label="View orders" onPress={() => router.push('/orders')} />
      ) : !session || !profile ? (
        <Button label="Sign in to book" onPress={() => router.push('/sign-in')} />
      ) : profile.verification_status !== 'verified' ? (
        <Button label="Verify identity to book" onPress={() => router.push('/verify')} />
      ) : step === 0 ? (
        <>
          <Field
            label="What do you need?"
            multiline
            value={details}
            onChangeText={setDetails}
            maxLength={1200}
          />
          <Submit
            label="Review booking"
            busy={action.busy}
            error={action.error}
            onPress={() =>
              action.run(async () => {
                if (details.trim().length < 10)
                  throw new Error('Describe what you need in at least 10 characters.');
                setStep(1);
              })
            }
          />
        </>
      ) : (
        <>
          <Copy>{details.trim()}</Copy>
          <View style={[shared.row, { padding: space.lg, backgroundColor: color.mint, borderRadius: 16 }]}>
            <SymbolArt name="secure" size={32} />
            <Copy style={{ flex: 1 }}>{rand(item.price)} will be reserved in escrow.</Copy>
          </View>
          <WalletGate user={profile.id} email={session.user.email}>
            {({ ticket }) => <View style={shared.group}>
              <Submit
                label={'Confirm and reserve ' + rand(item.price)}
                busy={action.busy}
                error={action.error}
                onPress={() => action.run(() => book(ticket))}
              />
              {action.error?.includes('available balance') && <Button label="Add funds to wallet" onPress={() => router.push('/wallet?section=Deposits')} />}
            </View>}
          </WalletGate>
          <Tap
            disabled={action.busy}
            onPress={() => {
              action.clear();
              setRequestId(randomUUID());
              setStep(0);
            }}
          >
            <Copy>Edit request</Copy>
          </Tap>
        </>
      )}
    </Reveal>
  );
}

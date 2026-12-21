import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Package } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useAccount } from '@/auth/account';
import { Submit, useAction } from '@/auth/forms';
import { WalletGate } from '@/wallet/access';
import { Choices } from '@/components/Choices';
import { CategoryIcon } from '@/components/Jobs';
import { LoadingCards, Progress, Reveal } from '@/components/Visuals';
import { Button, Copy, Empty, Page, shared, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { color, radius, space } from '@/theme';
import { rand } from '@/wallet/data';

type Order = {
  id: string;
  buyer_id: string;
  seller_id: string;
  service_id: string;
  amount: number;
  status: string;
  created_at: string;
  buyer_requirements: string | null;
  service: { title: string; category: string; delivery_time: number } | null;
};

async function readOrders(user: string) {
  const { data, error } = await supabase
    .from('orders')
    .select(
      'id,buyer_id,seller_id,service_id,amount,status,buyer_requirements,created_at,service:services(title,category,delivery_time)',
    )
    .not('service_id', 'is', null)
    .or('buyer_id.eq.' + user + ',seller_id.eq.' + user)
    .order('created_at', { ascending: false })
    .returns<Order[]>();
  if (error) throw error;
  const ids = [...new Set(data.map((row) => (row.buyer_id === user ? row.seller_id : row.buyer_id)))];
  const names = new Map<string, string>();
  if (ids.length) {
    const people = await supabase.from('public_profiles').select('id,display_name').in('id', ids);
    people.data?.forEach((person) => names.set(person.id, person.display_name));
  }
  return data.map((order) => ({
    ...order,
    name: names.get(order.buyer_id === user ? order.seller_id : order.buyer_id),
  }));
}

const filters = ['All', 'Buying', 'Selling'] as const;

export default function Orders() {
  const { session } = useAccount();
  const user = session?.user.id;
  const [filter, setFilter] = useState<(typeof filters)[number]>('All');
  const result = useQuery({
    queryKey: ['orders', user],
    enabled: !!user,
    refetchInterval: 30000,
    queryFn: () => readOrders(user!),
  });
  const orders = result.data?.filter(
    (o) => filter === 'All' || (filter === 'Buying' ? o.buyer_id : o.seller_id) === user,
  );
  return (
    <Page detail>
      <Copy variant="title">Service orders</Copy>
      {!user ? (
        <Empty
          icon={Package}
          art="orders"
          title="Keep track of your orders"
          body="Sign in to see your bookings and the work customers have requested."
        >
          <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        </Empty>
      ) : (
        <>
          <Choices options={filters} value={filter} select={setFilter} />
          {result.isPending ? (
            <LoadingCards label="Loading orders" />
          ) : result.isError ? (
            <Empty
              icon={Package}
              art="offline"
              title="Orders unavailable"
              body="Your order history couldn’t load."
            >
              <Button label="Retry" onPress={() => void result.refetch()} />
            </Empty>
          ) : !orders?.length ? (
            <Empty
              icon={Package}
              art="orders"
              title="No orders here yet"
              body={
                filter === 'Selling'
                  ? 'New requests for your services will appear here.'
                  : 'Book a service to track it here.'
              }
            >
              <Button label="Browse services" onPress={() => router.navigate('/services')} />
            </Empty>
          ) : (
            orders.map((order, i) => (
              <Reveal key={order.id} index={i}>
                <OrderCard order={order} buying={order.buyer_id === user} />
              </Reveal>
            ))
          )}
        </>
      )}
    </Page>
  );
}

function OrderCard({ order, buying }: { order: Order & { name?: string }; buying: boolean }) {
  const cache = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [cancelConfirm, setCancelConfirm] = useState(false);
  const { session, profile } = useAccount();
  const action = useAction();
  async function deliver() {
    const { error } = await supabase.rpc('wallet_submit_work', { p_order: order.id });
    await cache.invalidateQueries({ queryKey: ['orders'] });
    if (error) throw new Error('Couldn’t confirm delivery. Refresh your orders and try again.');
    setConfirm(false);
  }
  async function accept() {
    const { error } = await supabase.rpc('wallet_accept_service', { p_order: order.id });
    if (error) throw new Error('Could not accept this booking. Refresh your orders and try again.');
    await cache.invalidateQueries({ queryKey: ['orders'] });
  }
  async function cancel() {
    const { error } = await supabase.rpc('wallet_cancel_service', { p_order: order.id });
    if (error) throw new Error('Could not cancel this order. Open escrow and raise a dispute if work has started.');
    await Promise.all([
      cache.invalidateQueries({ queryKey: ['orders'] }),
      cache.invalidateQueries({ queryKey: ['wallet'] }),
      cache.invalidateQueries({ queryKey: ['services'] }),
    ]);
    setCancelConfirm(false);
  }
  async function release(ticket: string) {
    const { error } = await supabase.rpc('wallet_release', {
      p_ticket: ticket, p_order: order.id, p_expected: order.amount,
    });
    if (error) throw new Error('Could not release this payment. Refresh escrow or raise a dispute.');
    await Promise.all([
      cache.invalidateQueries({ queryKey: ['orders'] }),
      cache.invalidateQueries({ queryKey: ['wallet'] }),
    ]);
  }
  const progress = ({ pending: 1 / 4, in_progress: 2 / 4, awaiting_approval: 3 / 4, completed: 1 } as Record<string, number>)[
    order.status
  ];
  return (
    <View style={[shared.card, shared.group, { padding: space.lg }]}>
      <View style={shared.row}>
        <CategoryIcon name={order.service?.category ?? ''} />
        <View style={{ flex: 1, gap: 4 }}>
          <Copy variant="label">{order.service?.title || 'Service order'}</Copy>
          <Copy variant="small" muted>
            {buying ? 'Buying from ' : 'Selling to '}
            {order.name || 'a private account'}
          </Copy>
        </View>
      </View>
      <View style={shared.row}>
        <Copy variant="heading">{rand(order.amount)}</Copy>
        <Copy
          variant="caption"
          style={{
            padding: 8,
            backgroundColor: color.mint,
            borderRadius: radius.small,
            textTransform: 'capitalize',
          }}
        >
          {order.status.replaceAll('_', ' ')}
        </Copy>
      </View>
      {!!progress && <Progress value={progress} label="Order stage" />}
      <Copy variant="small" muted>
        {new Date(order.created_at).toLocaleDateString('en-ZA')} · {order.service?.delivery_time} day
        turnaround
      </Copy>
      {!!order.buyer_requirements && <Copy>{order.buyer_requirements}</Copy>}
      {order.status === 'pending' && (buying ? (
        <Copy muted>Your payment is held while the provider reviews this request.</Copy>
      ) : (
        <View style={shared.group}>
          <Copy muted>Accept to begin the work. The buyer’s payment is already reserved in escrow.</Copy>
          <Submit label="Accept booking" busy={action.busy} error={action.error}
            onPress={() => action.run(accept)} />
        </View>
      ))}
      {order.status === 'in_progress' &&
        !buying &&
        (confirm ? (
          <Reveal style={shared.group}>
            <Copy>Is the work ready for the buyer to review? Payment stays on hold.</Copy>
            <Submit
              label="Send for review"
              busy={action.busy}
              error={action.error}
              onPress={() => action.run(deliver)}
            />
            <Tap disabled={action.busy} onPress={() => setConfirm(false)}>
              <Copy>Cancel</Copy>
            </Tap>
          </Reveal>
        ) : (
          <Button label="Mark work complete" onPress={() => setConfirm(true)} />
        ))}
      {order.status === 'awaiting_approval' && (
        buying ? (
          <View style={shared.group}>
            <Copy muted>Work submitted. Approve to release payment, or raise a dispute from escrow.</Copy>
            {profile && session && <WalletGate user={profile.id} email={session.user.email}>
              {({ ticket }) => <Submit label={'Approve and release ' + rand(order.amount)} busy={action.busy}
                error={action.error} onPress={() => action.run(() => release(ticket))} />}
            </WalletGate>}
          </View>
        ) : <Copy muted>Work submitted for buyer review. Funds are still held in escrow.</Copy>
      )}
      {order.status === 'pending' && (cancelConfirm ? (
        <View style={shared.group}>
          <Copy>Cancel or decline this booking? The full held amount returns to the buyer’s wallet.</Copy>
          <Submit label="Confirm cancellation and refund" busy={action.busy} error={action.error}
            onPress={() => action.run(cancel)} />
          <Tap disabled={action.busy} onPress={() => setCancelConfirm(false)}><Copy>Keep booking</Copy></Tap>
        </View>
      ) : <Tap disabled={action.busy} onPress={() => setCancelConfirm(true)}>
        <Copy variant="label">{buying ? 'Cancel booking and refund' : 'Decline booking and refund'}</Copy>
      </Tap>)}
      <Tap
        style={{ minHeight: 44, justifyContent: 'center' }}
        onPress={() => router.push('/wallet?section=Escrow')}
      >
        <Copy variant="label">View escrow ↗</Copy>
      </Tap>
    </View>
  );
}

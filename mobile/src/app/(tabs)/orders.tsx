import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Package } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { useAccount } from '@/auth/account';
import { Submit, useAction } from '@/auth/forms';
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
      'id,buyer_id,seller_id,amount,status,buyer_requirements,created_at,service:services(title,category,delivery_time)',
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
  const action = useAction();
  async function deliver() {
    const { error } = await supabase
      .from('orders')
      .update({ status: 'awaiting_approval', updated_at: new Date().toISOString() })
      .eq('id', order.id)
      .eq('seller_id', order.seller_id)
      .eq('status', 'in_progress')
      .select('id')
      .single();
    await cache.invalidateQueries({ queryKey: ['orders'] });
    if (error) throw new Error('Couldn’t confirm delivery. Refresh your orders and try again.');
    setConfirm(false);
  }
  const progress = ({ in_progress: 1 / 3, awaiting_approval: 2 / 3, completed: 1 } as Record<string, number>)[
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
        <Copy muted>Work submitted for review. Funds are still held in escrow.</Copy>
      )}
      <Tap
        style={{ minHeight: 44, justifyContent: 'center' }}
        onPress={() => router.push('/wallet?section=Escrow')}
      >
        <Copy variant="label">View escrow ↗</Copy>
      </Tap>
    </View>
  );
}

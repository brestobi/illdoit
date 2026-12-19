import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { Art } from '@/components/Visuals';
import { Field, Submit, useAction } from '@/auth/forms';
import { Button, Copy, shared, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';

export function RaiseDispute({ order }: { order: string }) {
  const cache = useQueryClient();
  const action = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  if (!open) return <Tap onPress={() => setOpen(true)}><Copy variant="label">Report a problem</Copy></Tap>;

  async function submit() {
    if (reason.trim().length < 3 || details.trim().length < 10) throw new Error('Add a short reason and at least 10 characters of detail.');
    const { error } = await supabase.from('disputes').insert({
      order_id: order, reason: reason.trim(), description: details.trim(),
      raised_by: (await supabase.auth.getUser()).data.user?.id,
    });
    if (error) throw new Error('Could not open this dispute. Refresh to check the order status.');
    setOpen(false);
    await cache.invalidateQueries({ queryKey: ['wallet'] });
  }
  return <View style={shared.group}>
    <Copy>Both parties and the review team can read this report. Payment stays on hold during review.</Copy>
    <Field label="Reason" value={reason} onChangeText={setReason} maxLength={100} />
    <Field label="What happened?" multiline value={details} onChangeText={setDetails} maxLength={2000} />
    <Submit label="Open dispute" busy={action.busy} error={action.error} onPress={() => action.run(submit)} />
    <Tap disabled={action.busy} onPress={() => setOpen(false)}><Copy>Cancel</Copy></Tap>
  </View>;
}

export function Disputes({ user }: { user: string }) {
  const cases = useQuery({
    queryKey: ['wallet', user, 'disputes'], gcTime: 0, refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await supabase.from('disputes')
        .select('id,reason,description,status,resolution_summary,created_at,orders!inner(buyer_id,seller_id,jobs(title))')
        .or('buyer_id.eq.' + user + ',seller_id.eq.' + user, { referencedTable: 'orders' })
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as unknown as { id: string; reason: string; description: string; status: string;
        resolution_summary: string | null; created_at: string; orders: { jobs: { title: string } | null } }[];
    },
  });
  if (cases.isError) return <Button label="Reload disputes" onPress={() => void cases.refetch()} />;
  if (!cases.data?.length) return <><Art name="review"/><Copy muted>{cases.isPending ? 'Loading…' : 'No disputes. Report a problem from an active escrow hold.'}</Copy></>;
  return <>{cases.data.map(item => <View key={item.id} style={[shared.card, shared.group, { padding: 16 }]}>
    <Copy variant="heading">{item.orders.jobs?.title || item.reason}</Copy>
    <Copy muted>{item.status.replaceAll('_',' ')} · {new Date(item.created_at).toLocaleDateString('en-ZA')}</Copy>
    <Copy variant="label">{item.reason}</Copy>
    <Copy>{item.description}</Copy>
    {!!item.resolution_summary && <Copy variant="label">Decision · {item.resolution_summary}</Copy>}
  </View>)}</>;
}

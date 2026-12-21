import { Reveal, Art } from '@/components/Visuals';
import { Disputes, RaiseDispute } from '@/wallet/Disputes';
import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDownLeft, ArrowUpRight, Eye, EyeOff, Lock, RefreshCw } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { AccountGate } from '@/auth/AccountGate';
import { useAccount } from '@/auth/account';
import { Submit, useAction } from '@/auth/forms';
import { Choices } from '@/components/Choices';
import { Button, Copy, Page, shared, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { color, radius, space } from '@/theme';
import { WalletGate } from '@/wallet/access';
import { rand, useSummary, type Escrow } from '@/wallet/data';
import { Deposit, Withdraw } from '@/wallet/Payments';

export default function Wallet() {
  const { session, profile } = useAccount();
  return (
    <AccountGate>
      <Page detail>
        {session && profile ? (
          <WalletGate key={profile.id} user={profile.id} email={session.user.email}>
            {grant => <Dashboard {...grant} user={profile.id} verified={profile.verification_status === 'verified'} />}
          </WalletGate>
        ) : <Button label="Sign in" onPress={() => router.push('/sign-in')} />}
      </Page>
    </AccountGate>
  );
}

const sections = ['Activity', 'Escrow', 'Deposits', 'Withdrawals', 'Disputes'] as const;
type Section = typeof sections[number];

function Dashboard({ user, ticket, lock, verified }: {
  user: string; ticket: string; lock: () => void; verified: boolean;
}) {
  const params = useLocalSearchParams<{ section?: string }>();
  const [section, setSection] = useState<Section>(() => sections.find(item => item === params.section) ?? 'Activity');
  const [form, setForm] = useState<'withdraw' | 'deposit'>();
  const [hidden, setHidden] = useState(false);
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState('');
  const summary = useSummary(user, ticket, page);
  const data = summary.data;
  useEffect(() => {
    if (summary.error?.message.includes('Wallet locked')) lock();
  }, [summary.error, lock]);

  function finish(next: Section, text: string) {
    setForm(undefined);
    setSection(next);
    setNotice(text);
    void summary.refetch();
  }

  if (!data && summary.isPending) return <ActivityIndicator />;
  if (!data) return <Button label="Retry loading wallet" onPress={() => void summary.refetch()} />;
  const Visible = hidden ? EyeOff : Eye;
  return (
    <>
      <View style={shared.row}>
        {form ? <Tap hitSlop={10} onPress={() => setForm(undefined)}><Copy variant="label">← Wallet</Copy></Tap>
          : <Copy variant="title">Wallet</Copy>}
        <View style={shared.row}>
          <Tap hitSlop={8} accessibilityLabel="Refresh wallet" onPress={() => void summary.refetch()}>
            {summary.isFetching ? <ActivityIndicator /> : <RefreshCw size={20} color={color.ink} />}
          </Tap>
          <Tap onPress={lock} style={styles.lock}><Lock color={color.ink} size={17} /><Copy variant="small">Lock</Copy></Tap>
        </View>
      </View>
      {summary.isError && <Copy accessibilityRole="alert">Couldn’t refresh. Amounts may be out of date.</Copy>}
      {form === 'deposit' ? (
        <Deposit summary={data} done={() => finish('Deposits', 'Only confirmed deposits increase your balance.')} />
      ) : form === 'withdraw' ? (
        verified ? <Withdraw summary={data} ticket={ticket} done={() => finish('Withdrawals', 'Withdrawal submitted for review.')} />
          : <Button label="Verify identity to continue" onPress={() => router.push('/verify')} />
      ) : (
        <>
          <View style={styles.hero}>
            <View style={shared.row}>
              <Copy variant="label">Available balance</Copy>
              <Tap accessibilityLabel={hidden ? 'Show balances' : 'Hide balances'} hitSlop={12} onPress={() => setHidden(!hidden)}>
                <Visible size={22} color={color.ink} />
              </Tap>
            </View>
            <Reveal key={hidden ? 'hidden' : data.available}><Copy variant="title">{hidden ? '••••••' : rand(data.available)}</Copy></Reveal>
            <Copy variant="small">On hold · {hidden ? '••••' : rand(data.held)}</Copy>
            <View style={shared.row}>
              <Button label="Add money" icon={ArrowDownLeft} onPress={() => {
                router.setParams({ section: 'Deposits' });
                setForm('deposit');
              }} />
              <Tap style={styles.withdraw} onPress={() => setForm('withdraw')}>
                <Copy variant="small">Withdraw</Copy><ArrowUpRight size={17} color={color.ink} />
              </Tap>
            </View>
          </View>
          <Choices options={sections} value={section} select={next => { setSection(next); setPage(0); setNotice(''); }} />
           {!!notice && <Reveal style={[shared.row,{backgroundColor:color.mint,padding:space.md,borderRadius:radius.small}]}>
            <Art name={notice.includes('released')?'complete':'activity'} width={70}/>
            <Copy style={{flex:1}} accessibilityLiveRegion="polite" variant="small">{notice}</Copy>
          </Reveal>}
          <View style={shared.group}>
            {section === 'Disputes' && <Disputes user={user} />}
            {section === 'Activity' && (
              <>
                {!data.activity.length && <><Art name="activity"/><Copy muted style={{textAlign:'center'}}>Your first transaction will appear here.</Copy></>}
                {data.activity.slice(0, 20).map(row => {
                  const credit = row.type === 'deposit' || (!row.outgoing && row.type === 'escrow_release');
                  const net = row.amount - (credit && row.type === 'escrow_release' ? row.fee ?? 0 : 0);
                  return <Line key={row.id} title={row.type.replaceAll('_', ' ')}
                    detail={row.status + ' · ' + new Date(row.updated_at).toLocaleDateString('en-ZA')}
                    value={(credit ? '+' : '') + rand(net)}>
                    {!!row.reference && <Copy variant="caption" muted selectable>{row.reference}</Copy>}
                    {row.fee > 0 && <Copy muted variant="small">Fee · {rand(row.fee)}</Copy>}
                  </Line>;
                })}
                <View style={shared.row}>
                  {page > 0 && <Button label="Newer" onPress={() => setPage(page - 1)} />}
                  {data.activity.length > 20 && <Button label="Older" onPress={() => setPage(page + 1)} />}
                </View>
              </>
            )}
            {section === 'Deposits' && (!data.payments.length ? <Copy muted>No deposits yet.</Copy> :
              data.payments.map(row => <Line key={row.id} title={row.status} value={rand(row.amount)}
                detail={new Date(row.created_at).toLocaleString('en-ZA')} />))}
            {section === 'Withdrawals' && (!data.withdrawals.length ? <Copy muted>No withdrawal requests yet.</Copy> :
              data.withdrawals.map(row => <Line key={row.id} title={row.status} value={rand(row.amount)}
                detail={row.bank_name + ' •••• ' + row.ending + ' · ' + new Date(row.created_at).toLocaleDateString('en-ZA')}>
                {!!row.rejection_reason && <Copy muted>{row.rejection_reason}</Copy>}
              </Line>))}
            {section === 'Escrow' && (!data.escrows.length ? <Copy muted>No active escrow holds.</Copy> :
              data.escrows.map(row => <Hold key={row.id} row={row} ticket={ticket}
                done={() => finish('Activity', 'Payment released to the provider.')} />))}
          </View>
        </>
      )}
    </>
  );
}

function Line({ title, detail, value, children }: { title: string; detail: string; value: string; children?: ReactNode }) {
  return (
    <View style={styles.line}>
      <View style={shared.row}>
        <Copy variant="label" style={{ flex: 1, textTransform: 'capitalize' }}>{title}</Copy>
        <Copy variant="label">{value}</Copy>
      </View>
      <Copy variant="small" muted>{detail}</Copy>
      {children}
    </View>
  );
}

function Hold({ row, ticket, done }: { row: Escrow; ticket: string; done: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const action = useAction();
  const cache = useQueryClient();
  async function release() {
    if (!row.order_id) throw new Error('This job budget is waiting for an accepted application.');
    const { error } = await supabase.rpc('wallet_release', { p_ticket: ticket, p_order: row.order_id, p_expected: row.amount });
    if (error) throw new Error('Couldn’t confirm release. Refresh the wallet and check the job status.');
    void cache.invalidateQueries({ queryKey: ['jobs'] });
    void cache.invalidateQueries({ queryKey: ['inbox'] });
    done();
  }
  return (
    <Line title={row.title} value={rand(row.amount)} detail={row.reservation ? 'Reserved job budget' : row.outgoing ? 'Reserved for the worker' : 'Awaiting release'}>
      {!row.reservation && <Copy variant="small">Fee {rand(row.fee ?? 0)} · Provider receives {rand(row.amount - (row.fee ?? 0))}</Copy>}
      {!row.job_id && <Tap onPress={()=>router.push('/orders')}><Copy variant="label">View service orders ↗</Copy></Tap>}
      {row.job_id && <Tap onPress={() => router.push({ pathname: '/job/[id]', params: { id: row.job_id! } })}>
        <Copy variant="label">View job ↗</Copy>
      </Tap>}
      {row.order_id && (row.disputed ? <Copy>Payment paused · See Disputes for updates.</Copy>
        : !confirm && <RaiseDispute order={row.order_id} />)}
      {row.releasable && row.order_id && (confirm ? (
        <>
          <Copy>Confirm the work is complete. This closes the job and releases the held payment to the worker.</Copy>
          <Submit label={'Release ' + rand(row.amount)} busy={action.busy} error={action.error} onPress={() => action.run(release)} />
          <Tap disabled={action.busy} onPress={() => setConfirm(false)}><Copy>Cancel</Copy></Tap>
        </>
      ) : <Button label="Review payment" onPress={() => setConfirm(true)} />)}
    </Line>
  );
}

const styles = StyleSheet.create({
  hero: { padding: space.gutter, borderRadius: radius.banner, gap: space.md, backgroundColor: color.gold },
  withdraw: { ...shared.row, backgroundColor: color.white, paddingHorizontal: space.lg, minHeight: 46, borderRadius: radius.pill },
  line: { ...shared.card, padding: space.lg, gap: space.sm },
  lock: { ...shared.row, padding: space.md },
});

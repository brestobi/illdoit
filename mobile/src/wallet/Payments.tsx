import { randomUUID } from 'expo-crypto';
import * as Browser from 'expo-web-browser';
import { useRef, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Field, Form, Submit, useAction } from '@/auth/forms';
import { Choices } from '@/components/Choices';
import { Copy, shared, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { amount } from '@/marketplace/catalog';
import { rand, type Summary } from './data';

type Props = { summary: Summary; done: () => void };

export function Deposit({ summary, done }: Props) {
  const [value, setValue] = useState('');
  const request = useRef({ reference: randomUUID(), amount: 0 });
  const [link, setLink] = useState('');
  const action = useAction();

  async function start() {
    const cash = amount(value);
    if (cash < summary.minDeposit) throw new Error('Minimum deposit is ' + rand(summary.minDeposit));
    if (request.current.amount !== cash) request.current = { reference: randomUUID(), amount: cash };
    const { data, error } = await supabase.functions.invoke('yoco_checkout', {
      body: { ...request.current, currency: 'ZAR' },
    });
    if (error || !data?.checkout_url) throw new Error('Couldn’t start checkout. Check your payment history or retry.');
    const checkout = new URL(data.checkout_url);
    if (checkout.protocol !== 'https:' || !checkout.hostname.endsWith('.yoco.com')) {
      throw new Error('Unrecognised checkout address.');
    }
    setLink(checkout.href);
  }

  async function pay() {
    if (Platform.OS === 'web') await Linking.openURL(link);
    else await Browser.openBrowserAsync(link);
    done();
  }

  return (
    <Form title="Add money" subtitle={'Minimum deposit ' + rand(summary.minDeposit)}>
      {link ? (
        <>
          <Copy variant="heading">{rand(request.current.amount)}</Copy>
          <Copy muted>Complete payment with Yoco. Check Deposits in your wallet for confirmation.</Copy>
        </>
      ) : (
        <>
          <Choices options={['50','100','250','500']} value={value} select={setValue} />
          <Field label="Amount (R)" keyboardType="decimal-pad" value={value}
            editable={!action.busy} onChangeText={setValue} placeholder="0.00" />
        </>
      )}
      <Submit label={link ? 'Continue to Yoco' : 'Review deposit'} busy={action.busy} error={action.error}
        onPress={() => action.run(link ? pay : start)} />
    </Form>
  );
}

export function Withdraw({ summary, ticket, done }: Props & { ticket: string }) {
  const [value, setValue] = useState('');
  const [holder, setHolder] = useState('');
  const [bank, setBank] = useState('');
  const [number, setNumber] = useState('');
  const [branch, setBranch] = useState('');
  const [kind, setKind] = useState<'Savings' | 'Current'>('Savings');
  const [review, setReview] = useState(false);
  const [id] = useState(() => randomUUID());
  const action = useAction();

  async function submit() {
    const cash = amount(value);
    if (cash < summary.minWithdrawal || cash > summary.available) throw new Error('Check your available balance and withdrawal minimum.');
    if (!bank || holder.trim().length < 2 || !/^\d{5,20}$/.test(number) || !/^\d{6}$/.test(branch)) {
      throw new Error('Choose your bank and enter the account holder, account number and six-digit branch code.');
    }
    if (!review) { setReview(true); return; }
    const { error } = await supabase.rpc('wallet_withdraw', {
      p_ticket: ticket, p_id: id, p_amount: cash, p_bank: bank, p_holder: holder.trim(),
      p_number: number, p_branch: branch, p_kind: kind,
    });
    if (error) throw new Error('Couldn’t confirm your request. Check Withdrawals before trying again.');
    done();
  }

  return (
    <Form title={review ? 'Review withdrawal' : 'Withdraw money'}
      subtitle={'Available ' + rand(summary.available) + ' · Minimum ' + rand(summary.minWithdrawal)}>
      {review ? (
        <View style={shared.group}>
          <Copy variant="title">{rand(amount(value))}</Copy>
          <Copy>{holder} · {bank}</Copy>
          <Copy>{kind} •••• {number.slice(-4)} · Branch {branch}</Copy>
          <Copy muted>The amount will be held while your request is reviewed. If declined, the funds return to your available balance.</Copy>
          <Tap disabled={action.busy} onPress={() => { setReview(false); action.clear(); }}><Copy variant="label">Edit details</Copy></Tap>
        </View>
      ) : (
        <>
          <Field label="Amount (R)" value={value} keyboardType="decimal-pad" onChangeText={setValue} />
          <Copy variant="label">Bank</Copy>
          {summary.banks.length ? <Choices options={summary.banks} value={bank} select={setBank} />
            : <Copy muted>No banks are available for payouts.</Copy>}
          <Field label="Account holder" value={holder} maxLength={255} onChangeText={setHolder} autoCapitalize="words" />
          <Field label="Account number" value={number} maxLength={20} keyboardType="number-pad" onChangeText={setNumber} />
          <Field label="Branch code" value={branch} maxLength={6} keyboardType="number-pad" onChangeText={setBranch} />
          <Choices options={['Savings','Current'] as const} value={kind} select={setKind} />
        </>
      )}
      <Submit label={review ? 'Confirm withdrawal' : 'Review details'} busy={action.busy} error={action.error} onPress={() => action.run(submit)} />
    </Form>
  );
}

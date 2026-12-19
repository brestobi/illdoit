import { useQueryClient } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import * as Location from 'expo-location';
import { Plus, Send, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useAction } from '@/auth/forms';
import { Copy, shared, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { color, radius, space, type } from '@/theme';
import { withinHours, type Thread } from './data';

type Update = { type: 'quick_action' | 'location' | 'progress_update'; label: string; details: Record<string, unknown> };

export function Composer({ thread, user, onSent }: { thread: Thread; user: string; onSent: () => void }) {
  const cache = useQueryClient();
  const action = useAction();
  const [text, setText] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [update, setUpdate] = useState<Update>();
  const [allowed, setAllowed] = useState(withinHours(thread));
  const pending = useRef<{ id: string; content: string; update?: Update } | null>(null);
  const physical = thread.job_type === 'physical';
  const Toggle = expanded ? X : Plus;

  useEffect(() => {
    setAllowed(withinHours(thread));
    const timer = setInterval(() => setAllowed(withinHours(thread)), 15_000);
    return () => clearInterval(timer);
  }, [thread]);

  function choose(value: Update) {
    setUpdate(value);
    setExpanded(false);
    action.clear();
  }

  async function locate() {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) throw new Error('Location permission is off. You can still send a message.');
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const latitude = Number(coords.latitude.toFixed(5));
    const longitude = Number(coords.longitude.toFixed(5));
    const label = latitude + ', ' + longitude;
    choose({ type: 'location', label: 'Share location: ' + label, details: {
      latitude, longitude, address_label: label, shared_at: new Date().toISOString(),
    } });
  }

  async function send() {
    if (!withinHours(thread)) { setAllowed(false); return; }
    const content = [update?.label, text.trim()].filter(Boolean).join('\n');
    if (!content) return;
    if (pending.current?.content !== content || pending.current.update !== update) {
      pending.current = { id: randomUUID(), content, update };
    }
    const { error } = await supabase.from('messages').insert({
      id: pending.current.id, sender_id: user, receiver_id: thread.other_user_id, job_id: thread.job_id,
      content, message_type: update?.type ?? 'text', metadata: update?.details ?? {}, is_read: false,
    });
    if (error && error.code !== '23505') {
      throw new Error(error.code === '42501' ? 'Messaging is unavailable for this job.' : 'Message not sent. Tap send to retry.');
    }
    pending.current = null;
    setText('');
    setUpdate(undefined);
    setExpanded(false);
    void cache.invalidateQueries({ queryKey: ['inbox', user] });
    onSent();
  }

  const canSend = !!(text.trim() || update) && !action.busy;
  if (!allowed) return (
    <View style={styles.panel}>
      <Copy variant="label">Chat reopens at 07:00</Copy>
      <Copy muted variant="small">In-person job messages are available from 07:00 to 16:00 South African time.</Copy>
    </View>
  );
  return (
    <View style={styles.panel}>
      {expanded && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tools}>
        {physical && <Tap disabled={action.busy} style={styles.chip} onPress={() => action.run(locate)}>
          <Copy variant="small">Add location</Copy>
        </Tap>}
        {(physical ? ['On my way', 'I’ve arrived'] : ['Getting started', 'Ready for review']).map(label => (
          <Tap key={label} style={styles.chip} onPress={() => choose({
            type: 'quick_action', label, details: { action_key: label.toLowerCase().replaceAll(' ', '_'), action_label: label },
          })}><Copy variant="small">{label}</Copy></Tap>
        ))}
        {[25, 50, 75, 100].map(percent => (
          <Tap key={percent} style={styles.chip} onPress={() => choose({
            type: 'progress_update', label: 'Job progress: ' + percent + '%', details: { progress_percent: percent },
          })}><Copy variant="small">{percent}% done</Copy></Tap>
        ))}
      </ScrollView>}
      {update && <Tap disabled={action.busy} style={styles.chip} onPress={() => setUpdate(undefined)} accessibilityLabel="Remove update">
        <Copy variant="small">{update.label}  ×</Copy>
      </Tap>}
      {/(\d[\s()-]*){9}|\S+@\S+\.\S+|\b(whatsapp|eft|cash|bank|transfer)\b/i.test(text) &&
        <Copy variant="small">Keep messages and payments inside I’ll Do It.</Copy>}
      {!!action.error && <Copy accessibilityRole="alert" variant="small">{action.error}</Copy>}
      <View style={styles.row}>
        <Tap disabled={action.busy} accessibilityLabel="Job updates and quick replies" style={styles.round} onPress={() => setExpanded(!expanded)}>
          <Toggle color={color.ink} size={22} />
        </Tap>
        <TextInput style={styles.input} placeholder="Write a message" placeholderTextColor={color.muted}
          accessibilityLabel="Message" value={text} onChangeText={setText} editable={!action.busy} multiline maxLength={4000} />
        <Tap accessibilityLabel="Send message" disabled={!canSend} style={[styles.round, { backgroundColor: canSend ? color.gold : color.line }]}
          onPress={() => action.run(send)}>
          {action.busy ? <ActivityIndicator color={color.ink} /> : <Send color={color.ink} size={19} />}
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: space.sm, backgroundColor: color.white, borderTopWidth: 1, borderColor: color.line, padding: space.md },
  tools: { gap: space.sm },
  chip: { padding: space.md, backgroundColor: color.mint, borderRadius: radius.card, alignSelf: 'flex-start' },
  row: { ...shared.row, flexWrap: 'nowrap' },
  round: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  input: { flex: 1, minWidth: 0, ...type.body, padding: 10, backgroundColor: color.paper, borderRadius: radius.card, maxHeight: 116, color: color.ink },
});

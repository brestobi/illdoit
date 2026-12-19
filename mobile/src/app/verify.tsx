import { useQuery } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import * as Picker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, View } from 'react-native';
import { Art, Progress, SymbolArt } from '@/components/Visuals';
import { AccountGate } from '@/auth/AccountGate';
import { useAccount } from '@/auth/account';
import { Field, Form, Submit, useAction } from '@/auth/forms';
import { Choices } from '@/components/Choices';
import { Button, Copy, Page, shared, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';

export default function Verify() {
  const { profile } = useAccount();
  return (
    <AccountGate>
      <Page detail>
        {profile ? (
          <Submission key={profile.id} user={profile.id} status={profile.verification_status} />
        ) : (
          <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        )}
      </Page>
    </AccountGate>
  );
}

const labels = { front: 'Document front or photo page', back: 'Document back', selfie: 'Recent selfie' };
type Slot = keyof typeof labels;
type Photo = { uri: string; bytes: ArrayBuffer; mime: string; path: string; uploaded?: boolean };

function Submission({ user, status }: { user: string; status: string | null }) {
  const { reload } = useAccount();
  const action = useAction();
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [kind, setKind] = useState('');
  const [photos, setPhotos] = useState<Partial<Record<Slot, Photo>>>({});
  const [uploaded, setUploaded] = useState(0);
  const [review, setReview] = useState(false);
  const info = useQuery({
    queryKey: ['verification', user, status],
    gcTime: 0,
    queryFn: async () => {
      const types = await supabase.from('id_types').select('name').eq('is_active', true).order('name');
      if (types.error) throw types.error;
      const result = await supabase
        .from('users')
        .select('verification_metadata,verification_rejection_reason')
        .eq('id', user)
        .single();
      if (result.error) throw result.error;
      return {
        types: types.data.map((row) => String(row.name)),
        reason:
          result.data.verification_metadata?.rejection_reason || result.data.verification_rejection_reason,
      };
    },
    enabled: status !== 'verified' && status !== 'pending',
  });
  const slots: Slot[] = /card|license|licence/i.test(kind)
    ? ['front', 'back', 'selfie']
    : ['front', 'selfie'];

  async function choose(slot: Slot) {
    const result = await Picker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.85,
    });
    if (result.canceled) return;
    const { uri, base64 } = result.assets[0];
    if (!base64 || base64.length > 6990508) throw new Error('Choose a JPEG or PNG up to 5 MB.');
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const png = bytes[0] === 137 && bytes[1] === 80;
    if (!png && !(bytes[0] === 255 && bytes[1] === 216)) throw new Error('Choose a JPEG or PNG.');
    const path = user + '/' + randomUUID() + (png ? '.png' : '.jpg');
    setPhotos((old) => ({
      ...old,
      [slot]: { uri, bytes: bytes.buffer, mime: png ? 'image/png' : 'image/jpeg', path },
    }));
  }

  async function submit() {
    if (!kind || name.trim().length < 2 || number.trim().length < 4 || slots.some((slot) => !photos[slot]))
      throw new Error('Enter your details and attach each requested photo.');
    if (!review) {
      setReview(true);
      return;
    }
    setUploaded(slots.filter((key) => photos[key]?.uploaded).length);
    for (const slot of slots) {
      const photo = photos[slot]!;
      if (photo.uploaded) continue;
      const { error } = await supabase.storage
        .from('verification-docs')
        .upload(photo.path, photo.bytes, { contentType: photo.mime });
      if (error) throw new Error('Could not upload your photo. Retry or choose a different image.');
      photo.uploaded = true;
      setUploaded((count) => count + 1);
    }
    const { error } = await supabase.rpc('submit_identity', {
      p_name: name.trim(),
      p_number: number.trim(),
      p_kind: kind,
      p_front: photos.front!.path,
      p_back: slots.includes('back') ? photos.back!.path : null,
      p_selfie: photos.selfie!.path,
    });
    await reload();
    if (error) throw new Error('Could not submit your documents. Check your status and retry.');
    setPhotos({});
    setName('');
    setNumber('');
    setReview(false);
  }

  if (status === 'verified' || status === 'pending')
    return (
      <Form
        title={status === 'verified' ? 'Identity verified' : 'Under review'}
        subtitle={
          status === 'verified'
            ? 'Your identity check is complete.'
            : 'Your documents are with the review team.'
        }
      >
        <Art name={status === 'verified' ? 'verified' : 'review'} width={190} />
        <Button label="Refresh status" onPress={() => void reload()} />
      </Form>
    );
  return (
    <Form
      title={review ? 'Check your details' : 'Verify your identity'}
      subtitle="Your photos go to the review team. They stay off your public profile."
    >
      {review && action.busy && (
        <View style={shared.group}>
          <Progress value={uploaded / slots.length} label="Documents uploaded" />
          <Copy accessibilityLiveRegion="polite" variant="small">
            {uploaded === slots.length
              ? 'Submitting for review…'
              : uploaded + ' of ' + slots.length + ' photos uploaded'}
          </Copy>
        </View>
      )}
      {status === 'rejected' && <Copy>{info.data?.reason || 'Review your documents and submit again.'}</Copy>}
      {review ? (
        <Copy>
          {name} · {kind} · ••••{number.slice(-4)}
        </Copy>
      ) : (
        <>
          <Field
            label="Full legal name"
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            maxLength={150}
          />
          <Copy variant="label">Document type</Copy>
          {info.data?.types.length ? (
            <Choices options={info.data.types} value={kind} select={setKind} />
          ) : (
            <Button
              label={info.isFetching ? 'Loading documents…' : 'Reload document types'}
              onPress={() => void info.refetch()}
            />
          )}
          <Field label="Document number" value={number} onChangeText={setNumber} maxLength={50} />
        </>
      )}
      {slots.map((slot) => (
        <View key={slot} style={shared.card}>
          <Tap
            disabled={review || action.busy}
            style={{ padding: 16, gap: 10 }}
            onPress={() => action.run(() => choose(slot))}
          >
            <View style={shared.row}>
              <SymbolArt name={slot} size={56} />
              <View style={{ flex: 1, gap: 4 }}>
                <Copy variant="label">{labels[slot]}</Copy>
                <Copy muted variant="small">
                  {slot === 'selfie'
                    ? 'Face the camera in even light.'
                    : 'Show all four corners and avoid glare.'}
                </Copy>
              </View>
            </View>
            {photos[slot] && (
              <Image source={{ uri: photos[slot].uri }} resizeMode="contain" style={{ height: 135 }} />
            )}
            {!review && <Copy muted>{photos[slot] ? 'Replace photo' : '+ Choose photo'}</Copy>}
          </Tap>
        </View>
      ))}
      {review && (
        <Tap disabled={action.busy} onPress={() => setReview(false)}>
          <Copy>Edit details</Copy>
        </Tap>
      )}
      <Submit
        label={review ? 'Submit for verification' : 'Review documents'}
        busy={action.busy}
        error={action.error}
        onPress={() => action.run(submit)}
      />
    </Form>
  );
}

import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { randomUUID } from 'expo-crypto';
import { Image, View } from 'react-native';
import { AccountGate } from '@/auth/AccountGate';
import { useAccount } from '@/auth/account';
import { Field, Submit, useAction } from '@/auth/forms';
import { Choices } from '@/components/Choices';
import { Button, Copy, Page, shared, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { amount, useCategories } from '@/marketplace/catalog';
import { space } from '@/theme';
import { useState } from 'react';

export default function NewService() {
  const { session, profile } = useAccount();
  return (
    <AccountGate>
      <Page detail>
        {session && profile ? (
          profile.user_type === 'job_seeker' ? (
            <Editor user={profile.id} verified={profile.verification_status === 'verified'} />
          ) : (
            <Copy>Only job seeker profiles can offer services. Employers and organisations can book services.</Copy>
          )
        ) : (
          <Button label="Sign in" onPress={() => router.push('/sign-in')} />
        )}
      </Page>
    </AccountGate>
  );
}
function Editor({ user, verified }: { user: string; verified: boolean }) {
  const cache = useQueryClient(),
    action = useAction();
  const categories = useCategories();
  const [mode, setMode] = useState<'Remote' | 'In person'>('Remote');
  const service_type = mode === 'Remote' ? 'digital' : 'physical';
  const options = categories.data
    ?.filter((c) => c.type === service_type || c.type === 'both')
    .map((c) => c.name);
  const [title, setTitle] = useState(''),
    [description, setDescription] = useState(''),
    [category, setCategory] = useState(''),
    [price, setPrice] = useState(''),
    [days, setDays] = useState('3'),
    [image, setImage] = useState<{ uri: string; base64: string } | null>(null),
    [review, setReview] = useState(false);
  async function publish() {
    if (!verified) throw new Error('Identity verification is required to offer services.');
    if (title.trim().length < 5 || description.trim().length < 25 || !category)
      throw new Error('Add a title, category and a detailed description.');
    const cost = amount(price),
      turnaround = Number(days);
    if (!Number.isInteger(turnaround) || turnaround < 1 || turnaround > 90)
      throw new Error('Set a turnaround between 1 and 90 days.');
    if (!review) {
      setReview(true);
      return;
    }
    let images: string[] = [];
    if (image) {
      const bytes = Uint8Array.from(atob(image.base64), (c) => c.charCodeAt(0));
      const path = user + '/' + randomUUID() + '.jpg';
      const { error } = await supabase.storage
        .from('job-images')
        .upload(path, bytes.buffer, { contentType: 'image/jpeg' });
      if (error) throw new Error('Photo upload failed. Retry or remove the photo.');
      images = [supabase.storage.from('job-images').getPublicUrl(path).data.publicUrl];
    }
    const { error } = await supabase
      .from('services')
      .insert({
        user_id: user,
        title: title.trim(),
        description: description.trim(),
        category,
        service_type,
        price: cost,
        delivery_time: turnaround,
        images,
        is_active: true,
      });
    if (error) throw new Error('Could not publish this service. Check your profile and retry.');
    await cache.invalidateQueries({ queryKey: ['services'] });
    router.replace('/(tabs)/services');
  }
  async function photo() {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.8,
    });
    if (!r.canceled && r.assets[0].base64) setImage({ uri: r.assets[0].uri, base64: r.assets[0].base64 });
  }
  return (
    <View style={[shared.group, { paddingBottom: space.section }]}>
      <Copy variant="title">Offer a service</Copy>
      {!verified && (
        <Button label="Verify identity before publishing" onPress={() => router.push('/verify')} />
      )}
      {!review ? (
        <>
          <Field label="Service title" value={title} onChangeText={setTitle} maxLength={100} />
          <Field
            label="Describe your service"
            value={description}
            onChangeText={setDescription}
            multiline
            maxLength={2500}
          />
          <Choices
            options={['Remote', 'In person'] as const}
            value={mode}
            select={(next) => {
              setMode(next);
              setCategory('');
            }}
          />
          <Copy variant="label">Category</Copy>
          {categories.isError ? (
            <Button label="Reload categories" onPress={() => void categories.refetch()} />
          ) : options ? (
            <Choices options={options} value={category} select={setCategory} />
          ) : (
            <Copy muted>Loading categories…</Copy>
          )}
          <Field label="Price (R)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
          <Field label="Turnaround (days)" value={days} onChangeText={setDays} keyboardType="number-pad" />
          <Tap onPress={() => action.run(photo)}>
            <Copy>{image ? 'Change cover photo' : 'Add cover photo (optional)'}</Copy>
          </Tap>
        </>
      ) : (
        <View style={[shared.card, shared.group, { padding: space.lg }]}>
          <Copy variant="heading">{title}</Copy>
          <Copy>{description}</Copy>
          <Copy>
            {mode} · {category} · R{amount(price).toFixed(2)} · {days} days
          </Copy>
        </View>
      )}
      {image && (
        <>
          <Image source={{ uri: image.uri }} style={{ height: 160, borderRadius: 16 }} />
          {!review && (
            <Tap onPress={() => setImage(null)}>
              <Copy>Remove photo</Copy>
            </Tap>
          )}
        </>
      )}
      <Submit
        label={review ? 'Publish service' : 'Review listing'}
        busy={action.busy}
        error={action.error}
        onPress={() => action.run(publish)}
      />
      {review && (
        <Tap onPress={() => setReview(false)}>
          <Copy>Edit listing</Copy>
        </Tap>
      )}
    </View>
  );
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { Camera, LocateFixed, ShieldCheck } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, View } from 'react-native';
import { AccountGate } from '@/auth/AccountGate';
import { useAccount, type Profile } from '@/auth/account';
import { Field, Form, Submit, useAction } from '@/auth/forms';
import { WalletGate } from '@/wallet/access';
import { Choices } from '@/components/Choices';
import { Button, Copy, Empty, Page, shared, Tap } from '@/components/ui';
import { money, useCategories, useCities } from '@/marketplace/catalog';
import { newDraft, prepare, publish, uploadPhoto, type Draft } from '@/marketplace/post';
import { radius, space } from '@/theme';

export default function PostJob() {
  const { profile, session } = useAccount();
  if (!session) return (
    <Page detail>
      <Empty title="Ready to hire?" icon={ShieldCheck} body="Sign in with a verified account to post your job.">
        <Button label="Sign in" onPress={() => router.replace('/sign-in?post=1')} />
      </Empty>
    </Page>
  );
  return (
    <AccountGate>
      {profile?.user_type !== 'employer' && profile?.user_type !== 'organisation'
        ? <Page detail><Empty title="Employer profile required" icon={ShieldCheck}
            body="Job seeker profiles can apply for work. Use an employer or organisation account to post and fund a job." /></Page>
        : profile.verification_status === 'verified'
        ? <Editor key={profile.id} profile={profile} email={session.user.email} />
        : <Page detail><Empty title="Verification required" icon={ShieldCheck}
            body="Verify your identity before posting a job.">
            <Button label="Verify identity" onPress={() => router.push('/verify')} /></Empty></Page>}
    </AccountGate>
  );
}

function Editor({ profile, email }: { profile: Profile; email?: string }) {
  const userId=profile.id;
  const organisation = profile.user_type==='organisation';
  const key = 'job-draft.v1.' + userId;
  const cache = useQueryClient();
  const categories = useCategories();
  const cities = useCities();
  const action = useAction();
  const [draft, setDraft] = useState<Draft>();
  const [review, setReview] = useState<ReturnType<typeof prepare>>();
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset>();
  const [uploaded, setUploaded] = useState('');
  const [storageError, setStorageError] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(key).then(raw => setDraft(raw ? JSON.parse(raw) : {...newDraft(),type:profile.preferred_job_type==='physical'?'physical':'digital'}))
      .catch(() => { setStorageError(true); setDraft(newDraft()); });
  }, [key, profile.preferred_job_type]);

  useEffect(() => {
    if (draft) AsyncStorage.setItem(key, JSON.stringify(draft)).catch(() => setStorageError(true));
  }, [key, draft]);

  if (!draft) return <ActivityIndicator style={{ flex: 1 }} />;
  const change = (values: Partial<Draft>) => setDraft(previous => previous && { ...previous, ...values });
  const physical = draft.type === 'physical';
  const options = (categories.data ?? []).filter(item => item.type === draft.type || item.type === 'both');
  const matches = options.filter(item => item.name.toLowerCase().includes(draft.category.toLowerCase()));
  const towns = (cities.data ?? []).filter(name => name.toLowerCase().includes(draft.location.toLowerCase()));

  async function locate() {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) throw new Error('Location access is off. Enter a map point manually.');
    const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    change({ latitude: coords.latitude.toFixed(2), longitude: coords.longitude.toFixed(2) });
  }

  async function pickPhoto() {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], base64: true, quality: 0.75 });
    if (!result.canceled) {
      setPhoto(result.assets[0]);
      setUploaded('');
    }
  }

  async function submit(ticket?: string) {
    if (!draft) return;
    if (!review) {
      const job = prepare(draft);
      if (!options.some(item => item.name === job.category)) throw new Error('Select a category from the suggestions.');
      setReview(job);
      return;
    }
    let url = uploaded;
    if (photo && !url) {
      url = await uploadPhoto(photo, userId);
      setUploaded(url);
    }
    if (!ticket) throw new Error('Unlock your wallet to reserve the job budget.');
    await publish(ticket, review, url ? [url] : []);
    await AsyncStorage.removeItem(key).catch(() => setStorageError(true));
    void cache.invalidateQueries({ queryKey: ['jobs'] });
    router.replace({ pathname: '/job/[id]', params: { id: review.id } });
  }

  return (
    <Page detail key={review ? 'review' : 'edit'}>
      <Form title={review ? 'Review your job' : organisation ? 'Post an opening' : 'Post a job'}
        subtitle={organisation ? 'Hiring for ' + profile.display_name : undefined}>
        {review ? (
          <View style={[shared.card, shared.group, { padding: space.gutter }]}>
            <Copy variant="heading">{review.title}</Copy>
            <Copy variant="label">{money(review.budget)} · {review.category}</Copy>
            <Copy>{review.description}</Copy>
            <Copy muted>{review.location ?? 'Remote'} · Due {new Date(review.deadline).toLocaleString('en-ZA')}</Copy>
            {review.location && (
              <Tap onPress={() => void Linking.openURL('https://www.google.com/maps/search/?api=1&query=' + review.latitude + ',' + review.longitude)}>
                <Copy variant="label">View public map point ↗</Copy>
                <Copy muted variant="small">{review.latitude}, {review.longitude}</Copy>
              </Tap>
            )}
          </View>
        ) : (
          <>
            <Copy muted variant="small">{storageError ? 'Local draft storage unavailable.' : 'Draft saved on this device. Reattach your photo if you leave.'}</Copy>
            <Choices options={['Remote', 'In person'] as const} value={physical ? 'In person' : 'Remote'}
              select={value => {
                const type = value === 'Remote' ? 'digital' : 'physical';
                if (draft.type !== type) change({ type, category: '' });
              }} />
            <Field label="Job title" value={draft.title} maxLength={255} autoCapitalize="sentences"
              placeholder={physical ? 'Install two floating shelves' : 'Design a bakery logo'} onChangeText={title => change({ title })} />
            <Field label="What needs doing?" multiline value={draft.description} autoCapitalize="sentences"
              placeholder="Include the scope, materials and what a finished job looks like." onChangeText={description => change({ description })} />
            <Field label="Category" placeholder="Type to find a category" value={draft.category}
              onChangeText={category => change({ category })} />
            {categories.isError ? <Button label="Reload categories" onPress={() => void categories.refetch()} />
              : categories.isPending ? <ActivityIndicator /> : matches.length
                ? <Choices options={matches.slice(0, 6).map(item => item.name)} value={draft.category} select={category => change({ category })} />
                : <Copy muted>No matching category. Try another keyword.</Copy>}
            {physical && (
              <>
                <Field label="Town or suburb" value={draft.location} maxLength={100} onChangeText={location => change({ location })} />
                <Choices options={towns.slice(0, 4)} value={draft.location} select={location => change({ location })} />
                <Copy muted variant="small">The public map point is rounded to two decimal places. Use a nearby landmark or your current location.</Copy>
                <Button label="Use my location" icon={LocateFixed} onPress={() => action.run(locate)} />
                <Field label="Latitude" value={draft.latitude} placeholder="-26.20" onChangeText={latitude => change({ latitude })} />
                <Field label="Longitude" value={draft.longitude} placeholder="28.04" onChangeText={longitude => change({ longitude })} />
              </>
            )}
            <Field label="Budget (R)" value={draft.budget} keyboardType="decimal-pad" onChangeText={budget => change({ budget })} />
            <Field label="Days until deadline" value={draft.days} keyboardType="number-pad" maxLength={3} onChangeText={days => change({ days })} />
            <Button label={photo ? 'Change photo' : 'Add a photo'} icon={Camera} onPress={() => action.run(pickPhoto)} />
          </>
        )}
        {photo && (
          <View style={shared.group}>
            <Image source={{ uri: photo.uri }} style={{ height: 200, borderRadius: radius.card }} resizeMode="contain" />
            {!review && <Tap onPress={() => { setPhoto(undefined); setUploaded(''); }}><Copy>Remove photo</Copy></Tap>}
          </View>
        )}
        {review ? (
          <WalletGate user={userId} email={email}>
            {({ ticket }) => (
              <View style={shared.group}>
                <Copy muted>The full budget is reserved from your wallet before this job appears. If no one is hired, cancelling or expiry returns it.</Copy>
                <Submit label={'Reserve ' + money(review.budget) + ' and publish'} onPress={() => action.run(() => submit(ticket))} busy={action.busy} error={action.error} />
                {action.error?.includes('Add funds') && <Button label="Add funds to wallet" onPress={() => router.push('/wallet?section=Deposits')} />}
              </View>
            )}
          </WalletGate>
        ) : (
          <Submit label="Review job" onPress={() => action.run(() => submit())} busy={action.busy} error={action.error} />
        )}
        {review && <Tap disabled={action.busy} onPress={() => { action.clear(); setReview(undefined); }}><Copy variant="label">Keep editing</Copy></Tap>}
      </Form>
    </Page>
  );
}

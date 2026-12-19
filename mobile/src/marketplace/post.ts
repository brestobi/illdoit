import { randomUUID } from 'expo-crypto';
import type { ImagePickerAsset } from 'expo-image-picker';
import { supabase } from '@/lib/supabase';
import { amount, type WorkType } from './catalog';

export function newDraft() {
  return {
    id: randomUUID(), title: '', description: '', category: '', type: 'digital' as WorkType,
    budget: '', days: '7', location: '', latitude: '', longitude: '',
  };
}
export type Draft = ReturnType<typeof newDraft>;

export function prepare(draft: Draft) {
  const physical = draft.type === 'physical';
  if (draft.title.trim().length < 5) throw new Error('Give your job a title of at least 5 characters.');
  if (draft.description.trim().length < 20) throw new Error('Describe the work in at least 20 characters.');
  if (!draft.category) throw new Error('Choose a category.');
  const budget = amount(draft.budget);
  if (!/^[1-9]\d{0,2}$/.test(draft.days)) throw new Error('Enter a deadline between 1 and 999 days.');
  const latitude = Number(draft.latitude);
  const longitude = Number(draft.longitude);
  if (physical && (!draft.location.trim() || !draft.latitude.trim() || !draft.longitude.trim()
    || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180)) {
    throw new Error('Enter a town and a valid map point for this job.');
  }
  return {
    id: draft.id, title: draft.title.trim(), description: draft.description.trim(),
    category: draft.category, budget, job_type: draft.type,
    deadline: new Date(Date.now() + Number(draft.days) * 86400000).toISOString(),
    location: physical ? draft.location.trim() : null,
    latitude: physical ? Number(latitude.toFixed(2)) : null,
    longitude: physical ? Number(longitude.toFixed(2)) : null,
  };
}

export async function uploadPhoto(photo: ImagePickerAsset, userId: string) {
  if (!photo.base64) throw new Error('Couldn’t read the photo. Choose another image.');
  const bytes = Uint8Array.from(atob(photo.base64), char => char.charCodeAt(0));
  const bucket = supabase.storage.from('job-images');
  const path = userId + '/' + randomUUID() + '.jpg';
  const { error } = await bucket.upload(path, bytes.buffer, { contentType: photo.mimeType || 'image/jpeg' });
  if (error) throw new Error('Your photo could not be uploaded. Try a smaller image or remove it.');
  return bucket.getPublicUrl(path).data.publicUrl;
}

export async function publish(userId: string, job: ReturnType<typeof prepare>, images: string[]) {
  if (Date.parse(job.deadline) <= Date.now()) throw new Error('Review your deadline before publishing.');
  const { error } = await supabase.from('jobs').insert({ ...job, client_id: userId, status: 'open', images });
  if (!error) return;
  // A retry after a lost response must not publish a duplicate listing.
  if (error.code === '23505') {
    const { data } = await supabase.from('jobs').select('id').eq('id', job.id).eq('client_id', userId).maybeSingle();
    if (data) return;
  }
  if (error.message.includes('Verification required')) throw new Error('Complete identity verification before posting.');
  throw new Error('Couldn’t publish your job. Your draft is still here.');
}

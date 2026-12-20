import { useQuery } from '@tanstack/react-query';
import { randomUUID } from 'expo-crypto';
import { getDocumentAsync } from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import { Linking, Platform } from 'react-native';
import { supabase } from '@/lib/supabase';

export type FileKind = 'cv' | 'project' | 'logo';
export type WorkFile = {
  id: string;
  user_id: string;
  kind: FileKind;
  object_key: string;
  title: string;
  description: string;
  created_at: string;
};

const bucket = supabase.storage.from('work-files');
const limit = 5 * 1024 * 1024;
const fields = 'id,user_id,kind,object_key,title,description,created_at';

export function useWorkFiles(user: string, kind?: FileKind, enabled = true) {
  return useQuery({
    queryKey: ['work-files', user, kind ?? 'mine'],
    enabled: !!user && enabled,
    queryFn: async ({ signal }) => {
      let query = supabase.from('profile_assets').select(fields).eq('user_id', user);
      if (kind) query = query.eq('kind', kind);
      const { data, error } = await query
        .order('created_at', { ascending: false })
        .abortSignal(signal)
        .returns<WorkFile[]>();
      if (error) throw new Error('Could not load files.');
      const images = data.filter((item) => item.kind !== 'cv').map((item) => item.object_key);
      const urls = images.length ? await bucket.createSignedUrls(images, 300) : null;
      if (urls?.error) throw new Error('Could not load images.');
      const links = new Map(urls?.data?.map((item) => [item.path, item.signedUrl]));
      return data.map((item) => ({ ...item, url: links.get(item.object_key) ?? undefined }));
    },
    staleTime: 30_000,
    gcTime: 60_000,
    refetchInterval: 240_000,
    retry: 1,
  });
}

export async function addWorkFile(user: string, kind: FileKind, title = '', description = '') {
  if (kind === 'project' && !title.trim()) throw new Error('Add a title for your work.');
  const picked = await getDocumentAsync({
    type: kind === 'cv' ? 'application/pdf' : ['image/jpeg', 'image/png'],
    copyToCacheDirectory: true,
    base64: false,
  });
  if (picked.canceled) return false;
  const asset = picked.assets[0];
  let buffer: ArrayBuffer;
  const nativeFile = Platform.OS === 'web' ? undefined : new File(asset.uri);
  try {
    const file = asset.file ?? nativeFile;
    if (!file) throw new Error('Could not read this file.');
    if ((file.size ?? asset.size ?? 0) > limit) throw new Error('Choose a file up to 5 MiB.');
    buffer = await file.arrayBuffer();
  } finally {
    if (Platform.OS === 'web') URL.revokeObjectURL(asset.uri);
    else if (
      nativeFile?.exists &&
      nativeFile.uri.startsWith(Paths.cache.uri + (Paths.cache.uri.endsWith('/') ? '' : '/'))
    )
      nativeFile.delete();
  }
  if (!buffer.byteLength || buffer.byteLength > limit)
    throw new Error('Choose a non-empty file up to 5 MiB.');
  const bytes = new Uint8Array(buffer);
  const starts = (...header: number[]) => header.every((v, i) => bytes[i] === v);
  const extension = starts(37, 80, 68, 70, 45)
    ? 'pdf'
    : starts(255, 216, 255)
      ? 'jpg'
      : starts(137, 80, 78, 71, 13, 10, 26, 10)
        ? 'png'
        : null;
  if (!extension || (kind === 'cv') !== (extension === 'pdf'))
    throw new Error(kind === 'cv' ? 'Choose a PDF document.' : 'Choose a JPEG or PNG image.');
  const id = randomUUID();
  const key = user + '/' + id + '.' + extension;
  const contentType = { pdf: 'application/pdf', jpg: 'image/jpeg', png: 'image/png' }[extension];
  const upload = await bucket.upload(key, buffer, { contentType, cacheControl: '0' });
  if (upload.error) throw new Error('Upload failed. Check the file and try again.');
  const { error } = await supabase.from('profile_assets').insert({
    id,
    kind,
    extension,
    title: kind === 'cv' ? 'My CV' : kind === 'logo' ? 'Organisation logo' : title.trim(),
    description: kind === 'project' ? description.trim() : '',
  });
  if (error) {
    // Storage refuses deletion if a record was committed before the response was lost.
    await bucket.remove([key]);
    throw new Error(
      error.code === '23505'
        ? 'Remove the current file before uploading a replacement.'
        : 'Could not save the file. Refresh and try again.',
    );
  }
  return true;
}

export async function removeWorkFile(file: WorkFile) {
  const { error } = await supabase
    .from('profile_assets')
    .delete()
    .eq('user_id', file.user_id)
    .eq('id', file.id)
    .select('id')
    .single();
  if (error) throw new Error('Could not remove this file. Refresh and try again.');
  const removal = await bucket.remove([file.object_key]);
  if (removal.error) throw new Error('File access was removed, but storage cleanup failed.');
}

export async function downloadCV(user: string, id: string) {
  const { data, error } = await bucket.createSignedUrl(user + '/' + id + '.pdf', 60, { download: 'CV.pdf' });
  if (error || !data?.signedUrl) throw new Error('This CV is no longer available. Refresh the application.');
  if (Platform.OS === 'web') {
    const link = document.createElement('a');
    link.href = data.signedUrl;
    link.download = 'CV.pdf';
    link.click();
  } else await Linking.openURL(data.signedUrl);
}

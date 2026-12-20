import type { ViewInstance } from 'react-native';
import { captureRef, releaseCapture } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';

export type CardImage = { share?: () => Promise<void>; download?: () => void; release: () => void };

export async function prepareCard(view: ViewInstance): Promise<CardImage> {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Sharing unavailable');
  const uri = await captureRef(view, { format: 'png', result: 'tmpfile', fileName: 'illdoit-job' });
  return {
    share: () =>
      Sharing.shareAsync(uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: 'Share job card' }),
    release: () => releaseCapture(uri),
  };
}

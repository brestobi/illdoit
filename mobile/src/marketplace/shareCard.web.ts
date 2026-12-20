import type { ViewInstance } from 'react-native';
import { toBlob } from 'html-to-image';
import type { CardImage } from './shareCard';

// Prepare before the tap so the system share sheet still has user activation.
export async function prepareCard(view: ViewInstance): Promise<CardImage> {
  const node = view as unknown as HTMLElement;
  await document.fonts.ready;
  const blob = await toBlob(node, { pixelRatio: 1080 / node.offsetWidth });
  if (!blob) throw new Error('Image export failed');
  const file = new File([blob], 'illdoit-job.png', { type: 'image/png' });
  const data = { files: [file] };
  return {
    share: navigator.canShare?.(data) ? () => navigator.share(data) : undefined,
    download: () => {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    },
    release: () => {},
  };
}

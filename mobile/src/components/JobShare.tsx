import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { Copy as CopyIcon, Download, Image as ImageIcon, Link2, Share2, X } from 'lucide-react-native';
import qrcode from 'qrcode-generator';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Modal, Platform, ScrollView, Share, StyleSheet, View, type ViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, SvgXml } from 'react-native-svg';
import { isOpen, money, type Job } from '@/marketplace/catalog';
import { prepareCard, type CardImage } from '@/marketplace/shareCard';
import { color, radius, space } from '@/theme';
import { categories, categoryFor, mark, palette } from './artwork';
import { Copy, Tap, shared } from './ui';

function jobLink(id: string, sample: boolean) {
  if (sample) return Linking.createURL('/preview', { queryParams: { job: id } });
  const base = process.env.EXPO_PUBLIC_JOB_LINK_ORIGIN || 'https://illdoit.space';
  return base.replace(/\/+$/, '') + '/job/' + encodeURIComponent(id);
}

function Code({ url }: { url: string }) {
  const { path, size } = useMemo(() => {
    const qr = qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    const count = qr.getModuleCount();
    let path = '';
    for (let y = 0; y < count; y++) {
      for (let x = 0; x < count; x++) {
        if (qr.isDark(y, x)) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
      }
    }
    return { path, size: count + 8 };
  }, [url]);
  return (
    <Svg width={96} height={96} viewBox={'0 0 ' + size + ' ' + size}>
      <Path d={path} fill="#000000" />
    </Svg>
  );
}

export function JobShare({
  job,
  sample = false,
  label = false,
}: {
  job: Job;
  sample?: boolean;
  label?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!isOpen(job)) return null;
  return (
    <>
      <Tap
        accessibilityLabel={'Share ' + job.title}
        style={label ? styles.pill : styles.icon}
        onPress={() => setOpen(true)}
      >
        <Share2 size={19} color={label ? color.ink : color.muted} />
        {label && <Copy variant="small">Share</Copy>}
      </Tap>
      {open && <ShareSheet job={job} sample={sample} close={() => setOpen(false)} />}
    </>
  );
}

function ShareSheet({ job, sample, close }: { job: Job; sample: boolean; close: () => void }) {
  const card = useRef<ViewInstance>(null);
  const [image, setImage] = useState<CardImage>();
  const [layout, setLayout] = useState('');
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState('');
  const key = categoryFor(job.category);
  const url = jobLink(job.id, sample);
  const location = job.job_type === 'digital' ? 'Remote' : job.location || 'In person';
  const deadline = new Date(job.deadline).toLocaleDateString('en-ZA', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const canShare = Platform.OS !== 'web' || typeof navigator.share === 'function';
  useEffect(() => {
    if (!layout) return;
    let disposed = false;
    let result: CardImage | undefined;
    setImage(undefined);
    setFailed(false);
    const frame = requestAnimationFrame(() => {
      if (!card.current) return;
      prepareCard(card.current)
        .then((value) => {
          if (disposed) value.release();
          else {
            result = value;
            setImage(value);
          }
        })
        .catch(() => {
          if (!disposed) setFailed(true);
        });
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      result?.release();
    };
  }, [layout, url, job.title, job.budget, job.category, job.job_type, location, deadline]);

  async function act(action: () => Promise<unknown> | void) {
    setNotice('');
    try {
      await action();
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      setNotice('Couldn’t share. Try again or select the link below.');
    }
  }
  async function copyLink() {
    const copied = await Clipboard.setStringAsync(url);
    setNotice(copied ? 'Job link copied.' : 'Select and copy the link below.');
  }
  function shareLink() {
    const text =
      (sample ? 'Sample job · ' : '') +
      job.title +
      ' · ' +
      money(job.budget) +
      ' · ' +
      location +
      ' on IllDOIT';
    if (Platform.OS === 'web') return navigator.share({ title: job.title, text, url });
    return Share.share({ title: job.title, message: text + '\n' + url });
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <SafeAreaView style={styles.scrim}>
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={shared.row}>
            <Copy variant="heading" accessibilityRole="header">
              Share job
            </Copy>
            <Tap accessibilityLabel="Close sharing" style={styles.icon} onPress={close}>
              <X size={22} color={color.ink} />
            </Tap>
          </View>
          <ScrollView contentContainerStyle={shared.group} showsVerticalScrollIndicator={false}>
            <View style={styles.preview}>
              <View
                collapsable={false}
                ref={card}
                style={styles.poster}
                onLayout={({ nativeEvent: { layout } }) => setLayout(layout.width + 'x' + layout.height)}
              >
                <View style={styles.header}>
                  <View style={styles.brand}>
                    <SvgXml xml={mark} width={30} height={30} />
                    <Copy variant="heading" style={{ color: color.white }}>
                      IllDOIT
                    </Copy>
                  </View>
                  <Copy variant="caption" style={{ color: color.gold }}>
                    {sample ? 'SAMPLE JOB' : 'JOB OPENING'}
                  </Copy>
                </View>
                <View style={styles.body}>
                  <View style={styles.brand}>
                    <View style={[styles.tile, { backgroundColor: palette[key] }]}>
                      <SvgXml xml={categories[key]} width={36} height={36} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Copy variant="label">{job.category}</Copy>
                      <Copy muted variant="small">
                        {location}
                      </Copy>
                    </View>
                  </View>
                  <Copy variant="title">{job.title}</Copy>
                  <View style={shared.row}>
                    <View>
                      <Copy variant="small" muted>
                        Budget
                      </Copy>
                      <Copy variant="heading">{money(job.budget)}</Copy>
                    </View>
                    <View>
                      <Copy variant="small" muted>
                        Apply by
                      </Copy>
                      <Copy variant="label">{deadline}</Copy>
                    </View>
                  </View>
                  {job.job_type === 'physical' && (
                    <View style={styles.reward}>
                      <Image
                        source={require('../../assets/brand/mytryp-logo-red.png')}
                        style={styles.rewardLogo}
                        resizeMode="contain"
                        accessibilityLabel="MyTryp"
                      />
                      <View style={{ flex: 1 }}>
                        <Copy variant="label">MyTryp discount after hire</Copy>
                        <Copy variant="caption" muted>Offer may change. Terms apply in MyTryp.</Copy>
                      </View>
                    </View>
                  )}
                </View>
                <View style={styles.footer}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Copy variant="heading">Scan to view</Copy>
                    <Copy variant="small">{sample ? 'Sample listing' : new URL(url).host}</Copy>
                  </View>
                  <View style={{ backgroundColor: color.white, borderRadius: 10 }}>
                    <Code url={url} />
                  </View>
                </View>
              </View>
            </View>
            <View style={styles.actions}>
              {canShare && (
                <Tap style={styles.action} onPress={() => void act(shareLink)}>
                  <Link2 size={19} color={color.ink} />
                  <Copy variant="label">Share link</Copy>
                </Tap>
              )}
              <Tap style={styles.action} onPress={() => void act(copyLink)}>
                <CopyIcon size={18} color={color.ink} />
                <Copy variant="label">Copy link</Copy>
              </Tap>
            </View>
            {image?.share && (
              <Tap style={styles.primary} onPress={() => void act(image.share!)}>
                <ImageIcon color={color.white} size={20} />
                <Copy variant="label" style={{ color: color.white }}>
                  Share as image
                </Copy>
              </Tap>
            )}
            {image?.download && (
              <Tap
                style={image.share ? styles.action : styles.primary}
                onPress={() => void act(image.download!)}
              >
                <Download color={image.share ? color.ink : color.white} size={20} />
                <Copy variant="label" style={{ color: image.share ? color.ink : color.white }}>
                  Download image
                </Copy>
              </Tap>
            )}
            {!image && (
              <Copy muted variant="small">
                {failed ? 'Image unavailable. You can still copy the link.' : 'Preparing image…'}
              </Copy>
            )}
            {!!notice && (
              <Copy accessibilityLiveRegion="polite" variant="small">
                {notice}
              </Copy>
            )}
            <Copy selectable muted variant="caption">
              {url}
            </Copy>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const horizontal = { flexDirection: 'row', alignItems: 'center', gap: space.sm } as const;
const action = {
  ...horizontal,
  minHeight: 48,
  paddingHorizontal: 12,
  justifyContent: 'center',
  borderRadius: radius.pill,
} as const;
const styles = StyleSheet.create({
  icon: { alignItems: 'center', justifyContent: 'center', width: 46, height: 44 },
  pill: { ...action, ...shared.card },
  scrim: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#15171E99',
    padding: 10,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '100%',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 18,
    borderRadius: 24,
    backgroundColor: color.paper,
  },
  preview: { borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: color.line },
  poster: { backgroundColor: color.white, borderRadius: 24, overflow: 'hidden' },
  header: {
    ...horizontal,
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    padding: 16,
    backgroundColor: color.ink,
  },
  brand: horizontal,
  tile: { width: 50, height: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  body: { padding: 20, gap: 16 },
  reward: {
    ...horizontal,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F0C8C2',
    backgroundColor: '#FFF5F3',
  },
  rewardLogo: { width: 36, height: 36 },
  footer: {
    ...horizontal,
    justifyContent: 'space-between',
    backgroundColor: color.gold,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  actions: { ...horizontal, flexWrap: 'wrap' },
  action: { ...action, ...shared.card, flexGrow: 1 },
  primary: { ...action, backgroundColor: color.ink },
});

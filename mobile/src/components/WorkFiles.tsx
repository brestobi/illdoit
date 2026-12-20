import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ChevronDown, Download, FileText, Images, ShieldCheck, Trash2 } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import type { Profile } from '@/auth/account';
import { Field, Submit, useAction } from '@/auth/forms';
import {
  addWorkFile,
  downloadCV,
  removeWorkFile,
  useWorkFiles,
  type FileKind,
  type WorkFile,
} from '@/marketplace/workFiles';
import { color, radius, space } from '@/theme';
import { Button, Copy, shared, Tap } from './ui';

export function Logo({
  user,
  size = 54,
  fallback = null,
}: {
  user: string;
  size?: number;
  fallback?: ReactNode;
}) {
  const logo = useWorkFiles(user, 'logo').data?.[0];
  return logo?.url ? (
    <Image
      source={{ uri: logo.url }}
      resizeMode="contain"
      accessibilityLabel="Organisation logo"
      style={{ width: size, height: size, borderRadius: size / 4, backgroundColor: color.white }}
    />
  ) : (
    <>{fallback}</>
  );
}

export function CVButton({ user, id }: { user: string; id: string }) {
  const action = useAction();
  return (
    <View style={shared.group}>
      <Tap style={styles.link} disabled={action.busy} onPress={() => action.run(() => downloadCV(user, id))}>
        <Download size={18} color={color.ink} />
        <Copy variant="small">{action.busy ? 'Preparing PDF…' : 'Download CV'}</Copy>
      </Tap>
      {!!action.error && (
        <Copy variant="small" accessibilityRole="alert">
          {action.error}
        </Copy>
      )}
    </View>
  );
}

type DisplayFile = WorkFile & { url?: string };
function Project({ file }: { file: DisplayFile }) {
  return (
    <View style={shared.group}>
      {file.url && (
        <Image
          source={{ uri: file.url }}
          resizeMode="contain"
          style={styles.image}
          accessibilityLabel={file.title}
        />
      )}
      <Copy variant="label">{file.title}</Copy>
      {!!file.description && <Copy variant="small">{file.description}</Copy>}
    </View>
  );
}

export function Portfolio({ user }: { user: string }) {
  const [open, setOpen] = useState(false);
  const query = useWorkFiles(user, 'project', open);
  return (
    <View style={shared.group}>
      <Tap style={styles.link} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}>
        <Images size={18} color={color.ink} />
        <Copy variant="small">{open ? 'Hide portfolio' : 'View portfolio'}</Copy>
      </Tap>
      {open &&
        (query.isPending ? (
          <ActivityIndicator />
        ) : query.isError ? (
          <Button label="Retry" onPress={() => void query.refetch()} />
        ) : query.data.length ? (
          query.data.map((file) => <Project key={file.id} file={file} />)
        ) : (
          <Copy muted variant="small">
            No public projects yet.
          </Copy>
        ))}
    </View>
  );
}

export function ManageFiles({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState<string>();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const org = profile.user_type === 'organisation';
  const seeker = profile.user_type === 'job_seeker';
  const { id } = profile;
  const files = useWorkFiles(id, undefined, open || (!org && !seeker));
  const action = useAction();
  const cache = useQueryClient();
  if (!org && !seeker && !files.data?.length) return null;
  const refresh = () =>
    Promise.all([
      cache.invalidateQueries({ queryKey: ['work-files', id] }),
      cache.invalidateQueries({ queryKey: ['jobs', 'applications'] }),
    ]);
  const upload = (kind: FileKind) =>
    action.run(async () => {
      setConfirm(undefined);
      if (await addWorkFile(id, kind, title, description)) {
        if (kind === 'project') {
          setTitle('');
          setDescription('');
        }
        await refresh();
      }
    });
  const renderFile = (file: DisplayFile) => (
    <View style={styles.record} key={file.id}>
      {file.kind === 'project' ? (
        <Project file={file} />
      ) : (
        <View style={shared.row}>
          {file.kind === 'logo' && file.url && (
            <Image
              source={{ uri: file.url }}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel={file.title}
            />
          )}
          <View style={{ flex: 1 }}>
            <Copy variant="label">{file.title}</Copy>
            <Copy muted variant="caption">
              {new Date(file.created_at).toLocaleDateString('en-ZA')}
            </Copy>
          </View>
          {file.kind === 'cv' && <CVButton user={id} id={file.id} />}
        </View>
      )}
      {confirm === file.id ? (
        <>
          <Copy variant="small">
            {file.kind === 'cv'
              ? 'Remove this CV from every application? This cannot recall downloaded copies.'
              : 'Permanently remove this image and its details?'}
          </Copy>
          <View style={shared.row}>
            <Tap disabled={action.busy} style={styles.link} onPress={() => setConfirm(undefined)}>
              <Copy variant="label">Cancel</Copy>
            </Tap>
            <Tap
              disabled={action.busy}
              style={styles.link}
              onPress={() =>
                action.run(async () => {
                  try {
                    await removeWorkFile(file);
                  } finally {
                    setConfirm(undefined);
                    await refresh();
                  }
                })
              }
            >
              <Copy variant="label" style={styles.danger}>
                Remove file
              </Copy>
            </Tap>
          </View>
        </>
      ) : (
        <Tap
          disabled={action.busy}
          style={styles.link}
          onPress={() => {
            action.clear();
            setConfirm(file.id);
          }}
        >
          <Trash2 size={16} color="#983621" />
          <Copy variant="small" style={styles.danger}>
            Remove
          </Copy>
        </Tap>
      )}
    </View>
  );
  const rows = files.data ?? [];
  const cv = rows.find((file) => file.kind === 'cv'),
    logo = rows.find((file) => file.kind === 'logo');
  return (
    <View style={styles.panel}>
      <Tap style={shared.row} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}>
        {org ? <Images size={22} color={color.ink} /> : <FileText size={22} color={color.ink} />}
        <Copy variant="label" style={{ flex: 1 }}>
          {org ? 'Organisation branding' : seeker ? 'CV and portfolio' : 'Manage saved files'}
        </Copy>
        <ChevronDown
          size={19}
          color={color.ink}
          style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}
        />
      </Tap>
      {open &&
        (files.isPending ? (
          <ActivityIndicator />
        ) : files.isError ? (
          <Button label="Retry loading files" onPress={() => void files.refetch()} />
        ) : (
          <>
            {seeker && (
              <View style={shared.group}>
                <View style={styles.link}>
                  <ShieldCheck color={color.green} size={18} />
                  <Copy variant="label">Private CV</Copy>
                </View>
                <Copy variant="small" muted>
                  Choose whether to attach it each time you apply. PDF up to 5 MiB.
                </Copy>
                {cv ? (
                  renderFile(cv)
                ) : (
                  <Submit label="Upload CV" busy={action.busy} error="" onPress={() => upload('cv')} />
                )}
              </View>
            )}
            {(org || seeker) && (
              <>
                <Copy variant="heading">{org ? 'Your logo' : 'Work samples'}</Copy>
                <Copy variant="small" muted>
                  {profile.is_profile_public
                    ? org
                      ? 'Your logo appears on your public job listings.'
                      : 'Employers can see these projects alongside your applications.'
                    : 'Your profile is private. Only you can see these images until you make it public.'}{' '}
                  JPEG or PNG up to 5 MiB.
                </Copy>
                {!profile.is_profile_public && (
                  <Tap style={styles.link} onPress={() => router.push('/edit-profile')}>
                    <Copy variant="label">Edit profile visibility</Copy>
                  </Tap>
                )}
              </>
            )}
            {org &&
              (logo ? (
                renderFile(logo)
              ) : (
                <Submit label="Upload logo" busy={action.busy} error="" onPress={() => upload('logo')} />
              ))}
            {seeker && (
              <>
                <Field
                  label="Project title"
                  value={title}
                  onChangeText={setTitle}
                  maxLength={100}
                  placeholder="Bakery brand design"
                  autoCapitalize="sentences"
                />
                <Field
                  label="What did you do? (optional)"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  maxLength={500}
                  autoCapitalize="sentences"
                />
                <Submit
                  label="Choose image and add project"
                  busy={action.busy}
                  error=""
                  onPress={() => upload('project')}
                />
                {rows.filter((file) => file.kind === 'project').map(renderFile)}
              </>
            )}
            {!!action.error && (
              <Copy accessibilityRole="alert" style={styles.danger}>
                {action.error}
              </Copy>
            )}
            {rows.some((file) => (file.kind === 'logo' ? !org : !seeker)) && (
              <>
                <Copy variant="label">Files from another profile type</Copy>
                <Copy muted variant="small">
                  Images are hidden while you use this profile type. Existing CV attachments stay shared until
                  removed.
                </Copy>
                {rows.filter((file) => (file.kind === 'logo' ? !org : !seeker)).map(renderFile)}
              </>
            )}
          </>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { ...shared.card, padding: space.lg, gap: space.lg },
  record: { ...shared.group, padding: space.md, backgroundColor: color.paper, borderRadius: radius.small },
  link: { ...shared.row, alignSelf: 'flex-start', minHeight: 42, justifyContent: 'flex-start' },
  image: { width: '100%', aspectRatio: 1.45, borderRadius: radius.small, backgroundColor: color.paper },
  logo: { width: 60, height: 60, borderRadius: 12 },
  danger: { color: '#983621' },
});

import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Check, Laptop, MapPin, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import { Copy, Page, shared, Tap } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { color, radius, space } from '@/theme';
import { useAccount, type Profile } from './account';
import { Field, Form, SignOut, Submit, useAction } from './forms';

import { isRole, RoleBadge, RoleOptions, type Role } from './roles';
import { Progress } from '@/components/Visuals';
const workTypes = [
  { value: 'digital', title: 'Remote', icon: Laptop },
  { value: 'physical', title: 'In person', icon: MapPin },
  { value: 'both', title: 'Both', icon: Check },
] as const;

function Options<T extends string>({
  options,
  value,
  select,
}: {
  options: ReadonlyArray<{ value: T; title: string; icon: LucideIcon }>;
  value: T;
  select: (value: T) => void;
}) {
  return (
    <View style={shared.group}>
      {options.map(({ value: id, title, icon: Icon }) => (
        <Tap
          key={id}
          style={[styles.option, value === id && styles.selected]}
          onPress={() => select(id)}
          accessibilityState={{ selected: id === value }}
        >
          <Icon size={22} color={color.ink} />
          <Copy variant="label" style={{ flex: 1 }}>
            {title}
          </Copy>
          <View style={[styles.radio, id === value && styles.checked]} />
        </Tap>
      ))}
    </View>
  );
}

export function Onboarding({ profile, editing = false }: { profile: Profile; editing?: boolean }) {
  const { saveProfile, session } = useAccount();
  const action = useAction();
  // Signup metadata can preselect a form. Only the saved profile drives the app.
  const hint = session?.user.user_metadata?.user_type;
  const initial = isRole(profile.user_type) ? profile.user_type : !editing && isRole(hint) ? hint : undefined;
  const [step, setStep] = useState(!editing && initial ? 1 : 0);
  const [role, setRole] = useState<Role | undefined>(initial);
  const organisation = role === 'organisation';
  const seeker = role === 'job_seeker';
  const [orgName, setOrgName] = useState(initial === 'organisation' ? profile.display_name : '');
  const [work, setWork] = useState(profile.preferred_job_type ?? 'both');
  const [name, setName] = useState(
    initial === 'organisation' ||
      profile.display_name === session?.user.email ||
      profile.display_name === session?.user.phone
      ? ''
      : profile.display_name,
  );
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [location, setLocation] = useState(profile.location ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [visible, setVisible] = useState(editing && !!profile.is_profile_public);
  const [skills, setSkills] = useState(profile.skills?.join(', ') ?? '');
  const selected = [
    ...new Set(
      skills
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
  const last = seeker ? 3 : 2;
  const titles = [
    'Choose a profile',
    seeker ? 'Where can you work?' : 'How will you hire?',
    organisation ? 'Your organisation' : seeker ? 'Your work profile' : 'Your hiring profile',
    'Your skills',
  ];
  const { data: suggestions } = useQuery({
    queryKey: ['skills'],
    enabled: step === 3,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('skills')
        .select('name')
        .eq('is_active', true)
        .order('name')
        .limit(16);
      if (error) throw error;
      return data.map((item) => String(item.name));
    },
  });

  async function next() {
    if (!role) throw new Error('Choose an account type to continue.');
    const displayName = (organisation ? orgName : name).trim();
    if (step === 2 && displayName.length < 2)
      throw new Error(organisation ? 'Enter the organisation name.' : 'Choose a display name.');
    if (step < last) {
      setStep(step + 1);
      return;
    }
    await saveProfile({
      display_name: displayName,
      user_type: role,
      preferred_job_type: work,
      phone: phone.trim() || null,
      location: location.trim() || null,
      bio: bio.trim() || null,
      skills: seeker ? selected : (profile.skills ?? []),
      is_profile_public: visible,
    });
    if (editing) router.replace('/profile');
  }

  return (
    <Page key={step}>
      <Form title={titles[step]}>
        <View style={shared.row}>
          <Copy muted variant="small">
            Step {step + 1} of {last + 1}
          </Copy>
          {editing && (
            <Tap disabled={action.busy} onPress={() => router.replace('/profile')} hitSlop={10}>
              <Copy variant="small">Cancel</Copy>
            </Tap>
          )}
        </View>
        <Progress label="Profile setup" value={(step + 1) / (last + 1)} />
        {step === 0 ? (
          <>
            <RoleOptions
              value={role}
              select={(next) => {
                action.clear();
                if ((next === 'organisation') !== organisation) {
                  setBio('');
                  setVisible(false);
                }
                setRole(next);
              }}
            />
            {editing && (
              <Copy muted variant="small">
                Changing profiles keeps your wallet, orders, applications and saved skills. Check your public
                details before saving.
              </Copy>
            )}
          </>
        ) : (
          role && <RoleBadge role={role} />
        )}
        {step === 1 && (
          <Copy muted>
            {seeker
              ? 'We’ll use this preference for jobs on your home screen.'
              : 'Choose the usual work setting for new job posts. You can change it for each job.'}
          </Copy>
        )}
        {step === 1 && <Options options={workTypes} value={work} select={setWork} />}
        {step === 2 && (
          <>
            {organisation ? (
              <>
                <Field
                  label="Organisation name"
                  value={orgName}
                  maxLength={255}
                  autoCapitalize="words"
                  onChangeText={setOrgName}
                />
                <Copy muted variant="small">
                  You manage hiring on behalf of this organisation. Identity checks apply to you as its
                  representative.
                </Copy>
              </>
            ) : (
              <Field
                label="Display name"
                value={name}
                maxLength={255}
                autoCapitalize="words"
                onChangeText={setName}
              />
            )}
            <Field
              label="Location (optional)"
              value={location}
              placeholder="Rosebank, Gauteng"
              autoCapitalize="words"
              maxLength={255}
              onChangeText={setLocation}
            />
            <Field
              label="Contact phone (optional)"
              value={phone}
              keyboardType="phone-pad"
              maxLength={20}
              onChangeText={setPhone}
            />
            <Field
              label={organisation ? 'About the organisation (optional)' : 'Bio (optional)'}
              value={bio}
              multiline
              maxLength={800}
              autoCapitalize="sentences"
              placeholder={
                seeker
                  ? 'Describe your experience and availability.'
                  : organisation
                    ? 'What does your organisation do, and who do you hire?'
                    : 'What kind of help do you usually need?'
              }
              onChangeText={setBio}
            />
            <View style={shared.row}>
              <Copy variant="label">Public profile</Copy>
              <Switch
                accessibilityLabel="Public profile"
                value={visible}
                onValueChange={setVisible}
                trackColor={{ true: color.gold, false: color.line }}
              />
            </View>
            <Copy variant="small" muted>
              {visible
                ? seeker
                  ? 'People can see your name, bio, location and skills.'
                  : 'People can see your name, location, description and any previously saved skills.'
                : 'Your profile will be hidden from public listings.'}
            </Copy>
          </>
        )}
        {step === 3 && (
          <>
            <Field
              label="Skills, separated by commas (optional)"
              value={skills}
              multiline
              placeholder="Painting, illustration, bookkeeping"
              onChangeText={setSkills}
            />
            <View style={styles.chips}>
              {suggestions?.map((skill) => {
                const active = selected.includes(skill);
                return (
                  <Tap
                    key={skill}
                    style={[styles.chip, active && styles.selected]}
                    accessibilityState={{ selected: active }}
                    onPress={() =>
                      setSkills(
                        (active ? selected.filter((s) => s !== skill) : [...selected, skill]).join(', '),
                      )
                    }
                  >
                    <Copy variant="small">{skill}</Copy>
                  </Tap>
                );
              })}
            </View>
          </>
        )}
        <Submit
          label={step === last ? 'Save profile' : 'Continue'}
          error={action.error}
          busy={action.busy}
          onPress={() => action.run(next)}
        />
        {step > 0 && (
          <Tap
            disabled={action.busy}
            onPress={() => {
              action.clear();
              setStep(step - 1);
            }}
            style={styles.back}
          >
            <Copy variant="label">Back</Copy>
          </Tap>
        )}
        {!editing && !action.busy && <SignOut />}
      </Form>
    </Page>
  );
}

const styles = StyleSheet.create({
  option: { ...shared.row, ...shared.card, padding: space.gutter, gap: space.lg },
  selected: { borderColor: color.ink, backgroundColor: '#FFF3CA' },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: color.muted },
  checked: { borderWidth: 6, borderColor: color.ink, backgroundColor: color.gold },
  chips: { ...shared.row, justifyContent: 'flex-start' },
  chip: { ...shared.card, paddingHorizontal: space.md, paddingVertical: space.md, borderRadius: radius.pill },
  back: { alignSelf: 'center', padding: space.sm },
});

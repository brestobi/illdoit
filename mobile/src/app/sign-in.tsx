import { Redirect, useLocalSearchParams } from 'expo-router';
import { Check, Mail, Smartphone } from 'lucide-react-native';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { RoleBadge, RoleOptions, roles, type Role } from '@/auth/roles';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { useAccount } from '@/auth/account';
import { Art } from '@/components/Visuals';
import { checkPassword, Field, Form, passwordHint, Submit, useAction } from '@/auth/forms';
import { callbackUrl } from '@/auth/links';
import { googleAvailable, googleSignIn } from '@/auth/google';
import { Copy, Page, shared, Tap } from '@/components/ui';
import { authProviders, supabase } from '@/lib/supabase';
import { color, radius, space } from '@/theme';

const titles = {
  login: 'Welcome back',
  register: 'Create your account',
  reset: 'Reset your password',
  email: 'Sign in by email',
  sms: 'Sign in by phone',
};
type Mode = keyof typeof titles;
const actions = {
  login: 'Sign in',
  register: 'Create account',
  reset: 'Send reset link',
  email: 'Send email',
  sms: 'Send SMS code',
};

export default function SignIn() {
  const { job, post } = useLocalSearchParams<{ job?: string; post?: string }>();
  const { session } = useAccount();
  const providers = useQuery({
    queryKey: ['auth-providers'],
    queryFn: authProviders,
    staleTime: 30000,
    retry: 1,
    refetchInterval: 60000,
  });
  const [role, setRole] = useState<Role>();
  const [choosing, setChoosing] = useState(false);
  const [organisation, setOrganisation] = useState('');
  const [mode, setMode] = useState<Mode>('login');
  const [sent, setSent] = useState(false);
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [token, setToken] = useState('');
  const action = useAction();
  const signup = mode === 'register';
  const sms = mode === 'sms';
  const otp = sms || mode === 'email' || (signup && sent);
  const address = email.trim();
  const number = phone.replace(/[\s()-]/g, '').replace(/^0/, '+27');
  const destination = sms ? number : address;

  if (session) {
    if (job && typeof job === 'string')
      return <Redirect href={{ pathname: '/job/[id]', params: { id: job } }} />;
    if (post === '1') return <Redirect href="/post-job" />;
    return <Redirect href="/" />;
  }

  function change(next: Mode) {
    action.clear();
    setChoosing(next === 'register');
    setMode(next);
    setSent(false);
    setPassword('');
    setConfirm('');
    setToken('');
    setAgreed(false);
  }

  async function request() {
    if (sms) {
      if (!/^\+27[1-9]\d{8}$/.test(number))
        throw new Error('Enter a South African number like 082 123 4567.');
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      throw new Error('Enter a valid email address.');
    }

    if (mode === 'login') {
      if (!password) throw new Error('Enter your password.');
      const { error } = await supabase.auth.signInWithPassword({ email: address, password });
      if (error) throw error;
      return;
    }
    if (signup) {
      if (!role) throw new Error('Choose an account type.');
      const display = (role === 'organisation' ? organisation : name).trim();
      if (display.length < 2)
        throw new Error(role === 'organisation' ? 'Enter your organisation name.' : 'Enter your name.');
      checkPassword(password, confirm);
      if (!agreed) throw new Error('Read and accept the terms to create your account.');
      const { data, error } = await supabase.auth.signUp({
        email: address,
        password,
        options: { data: { full_name: display, user_type: role } },
      });
      if (error) throw error;
      if (data.session) return;
    } else if (mode === 'reset') {
      const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: callbackUrl() });
      if (error) throw error;
    } else {
      const { error } = await supabase.auth.signInWithOtp(
        sms
          ? { phone: number, options: { shouldCreateUser: false } }
          : { email: address, options: { shouldCreateUser: false, emailRedirectTo: callbackUrl() } },
      );
      if (error) throw error;
    }
    setPassword('');
    setConfirm('');
    setToken('');
    setSent(true);
  }

  async function verify() {
    if (!/^\d{6}$/.test(token.trim())) throw new Error('Enter the 6-digit code from your email or message.');
    const { error } = await supabase.auth.verifyOtp(
      sms
        ? { type: 'sms', phone: number, token: token.trim() }
        : { type: signup ? 'signup' : 'email', email: address, token: token.trim() },
    );
    if (error) throw error;
  }

  async function resend() {
    if (signup) {
      const { error } = await supabase.auth.resend({ type: 'signup', email: address });
      if (error) throw error;
      return;
    }
    await request();
  }

  function link(text: string, next: Mode) {
    return (
      <Tap disabled={action.busy} style={styles.link} onPress={() => change(next)}>
        <Copy variant="small" style={styles.underline}>
          {text}
        </Copy>
      </Tap>
    );
  }

  if (choosing)
    return (
      <Page key="roles" detail>
        <Form
          title="How will you use I’ll Do It?"
          subtitle="Choose your starting profile. You can change it later."
        >
          <RoleOptions value={role} select={setRole} />
          {role && (
            <Submit busy={false} label={roles[role].action} error="" onPress={() => setChoosing(false)} />
          )}
          {link('Already registered? Sign in', 'login')}
        </Form>
      </Page>
    );

  if (sent) {
    const instruction = sms
        ? 'Enter the 6-digit SMS code sent to '
      : mode === 'email'
        ? 'Open the sign-in link or enter the code sent to '
        : signup
          ? 'Enter the 6-digit confirmation code sent to '
          : 'If your account exists, a reset link is on its way to ';
    return (
      <Page key="sent" detail>
        <Art name="messages" width={120} />
        <Form
          title={sms ? 'Check your phone' : 'Check your inbox'}
          subtitle={instruction + destination + '.'}
        >
          {otp && (
            <>
              <Field
                label="Verification code"
                keyboardType="number-pad"
                autoComplete="one-time-code"
                value={token}
                maxLength={6}
                onChangeText={setToken}
              />
              <Submit
                busy={action.busy}
                error={action.error}
                label="Verify code"
                onPress={() => action.run(verify)}
              />
              <Tap style={styles.link} disabled={action.busy} onPress={() => action.run(resend)}>
                <Copy variant="small">Send again</Copy>
              </Tap>
            </>
          )}
          {!sms && mode !== 'register' && (
            <Copy variant="small" muted>
              Open the link on this device in the same app or browser.
            </Copy>
          )}
          {link('Return to sign in', 'login')}
        </Form>
      </Page>
    );
  }

  return (
    <Page key={mode} detail>
      {!signup && <Art name="access" width={112} />}
      <Form
        key={mode}
        title={titles[mode]}
        subtitle={
          mode === 'reset'
            ? 'Enter your email to get a link to choose a new password.'
            : otp
              ? 'Use the details linked to your existing account.'
              : undefined
        }
      >
        {signup && role && (
          <>
            <View style={shared.row}>
              <RoleBadge role={role} />
              <Tap disabled={action.busy} onPress={() => change('register')} style={styles.link}>
                <Copy variant="small" style={styles.underline}>
                  Change
                </Copy>
              </Tap>
            </View>
            {role === 'organisation' ? (
              <Field
                label="Organisation name"
                value={organisation}
                autoCapitalize="words"
                placeholder="e.g. Cape Town Garden Co."
                maxLength={255}
                onChangeText={setOrganisation}
              />
            ) : (
              <Field
                label="Your name"
                value={name}
                autoComplete="name"
                autoCapitalize="words"
                maxLength={255}
                onChangeText={setName}
              />
            )}
          </>
        )}
        {sms ? (
          <Field
            label="Mobile number"
            placeholder="082 123 4567"
            keyboardType="phone-pad"
            autoComplete="tel"
            value={phone}
            onChangeText={setPhone}
          />
        ) : (
          <Field
            label={signup && role === 'organisation' ? 'Work email address' : 'Email address'}
            keyboardType="email-address"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
          />
        )}
        {(mode === 'login' || signup) && (
          <Field
            label="Password"
            secret
            autoComplete={signup ? 'new-password' : 'current-password'}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={signup ? undefined : () => action.run(request)}
          />
        )}
        {signup && (
          <>
            <Copy muted variant="small">
              {passwordHint}
            </Copy>
            <Field
              label="Confirm password"
              secret
              autoComplete="new-password"
              value={confirm}
              onChangeText={setConfirm}
            />
            <View style={styles.terms}>
              <Tap
                style={styles.terms}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: agreed }}
                onPress={() => setAgreed(!agreed)}
              >
                <View style={[styles.box, agreed && { backgroundColor: color.gold }]}>
                  {agreed && <Check color={color.ink} size={17} />}
                </View>
                <Copy variant="small">I agree to the</Copy>
              </Tap>
              <Tap
                accessibilityRole="link"
                onPress={() =>
                  action.run(async () => {
                    await Linking.openURL('https://illdoit.space/tncs');
                  })
                }
              >
                <Copy variant="small" style={styles.underline}>
                  Terms and Conditions
                </Copy>
              </Tap>
            </View>
          </>
        )}
        {mode === 'login' && link('Forgot password?', 'reset')}
        <Submit
          busy={action.busy}
          error={action.error}
          label={actions[mode]}
          onPress={() => action.run(request)}
        />
        {mode === 'login' ? (
          <>
            {googleAvailable && providers.data?.google && (
              <Tap
                accessibilityLabel="Sign in with Google"
                style={styles.google}
                disabled={action.busy}
                onPress={() => action.run(googleSignIn)}
              >
                <Image
                  source={require('../../assets/google-sign-in.png')}
                  accessible={false}
                  resizeMode="contain"
                  style={{ width: '100%', height: '100%' }}
                />
              </Tap>
            )}
            <View style={shared.row}>
              <Tap style={styles.provider} disabled={action.busy} onPress={() => change('email')}>
                <Mail size={18} color={color.ink} />
                <Copy variant="small">Email sign-in link</Copy>
              </Tap>
              {providers.data?.phone && (
                <Tap style={styles.provider} disabled={action.busy} onPress={() => change('sms')}>
                  <Smartphone size={18} color={color.ink} />
                  <Copy variant="small">SMS code</Copy>
                </Tap>
              )}
            </View>
            {providers.data?.signup !== false && link('New here? Create an account', 'register')}
          </>
        ) : (
          link('Return to sign in', 'login')
        )}
      </Form>
    </Page>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline', fontFamily: 'Bold' },
  google: { alignSelf: 'center', width: 216, maxWidth: '100%', height: 48 },
  provider: {
    ...shared.card,
    ...shared.row,
    minHeight: 50,
    justifyContent: 'center',
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    flexGrow: 1,
  },
  terms: { ...shared.row, justifyContent: 'flex-start', minHeight: 42 },
  box: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 1,
  },
});

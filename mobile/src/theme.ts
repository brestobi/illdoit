import { DMSans_400Regular } from '@expo-google-fonts/dm-sans/400Regular';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { DMSans_800ExtraBold } from '@expo-google-fonts/dm-sans/800ExtraBold';

export const fonts = {
  Body: DMSans_400Regular,
  Medium: DMSans_500Medium,
  Bold: DMSans_700Bold,
  Display: DMSans_800ExtraBold,
};

export const color = {
  paper: '#FAFAF7',
  white: '#FFFFFF',
  ink: '#191C21',
  muted: '#626871',
  line: '#E6E6E1',
  gold: '#FFCE39',
  mint: '#D9F3E6',
  green: '#14674B',
};

export const type = {
  title: { fontFamily: 'Display', fontSize: 30, letterSpacing: -1.2, lineHeight: 36 },
  heading: { fontFamily: 'Display', fontSize: 21, letterSpacing: -0.7, lineHeight: 28 },
  label: { fontFamily: 'Bold', fontSize: 16, letterSpacing: -0.3 },
  body: { fontFamily: 'Body', fontSize: 16, lineHeight: 24 },
  small: { fontFamily: 'Medium', fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: 'Bold', fontSize: 12, lineHeight: 17 },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, gutter: 20, section: 26 };
export const radius = { small: 12, card: 18, banner: 24, pill: 100 };
export const motion = { press: 90, release: 160, enter: 280 };

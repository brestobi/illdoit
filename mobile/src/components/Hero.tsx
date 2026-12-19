import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInRight, useReducedMotion } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { color, motion, radius } from '@/theme';
import { Button, Copy } from './ui';

// Keep the illustration scalable and anchored to the lower edge of the banner.
function Painter() {
  return (
    <Svg viewBox="0 0 230 220" width="100%" height="100%" preserveAspectRatio="xMaxYMax meet">
      <Circle cx="130" cy="129" r="90" fill="#FFE891" />
      <Path d="M2 220v-41h14v-19h17v-23h16v37h12v-22h20v68M189 220v-108h11v-11h13v41h17v78" fill="#F3A72B" />
      <Path d="M22 179v-12m17-23v5m0 5v6m166-43v8m0 5v6" stroke="#FFDD6A" strokeWidth="4" />
      <G stroke={color.ink} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
        {/* Roller and frame */}
        <G transform="rotate(20 178 55)">
          <Path d="M201 39h12v18l-36 8v44" fill="none" />
          <Rect x="150" y="28" width="54" height="22" rx="6" fill="#FAF5DE" />
          <Path d="M157 29v12q4 6 8 0v-6l9 1v-7" fill="#4788F7" stroke="none" />
          <Rect x="171" y="87" width="13" height="61" rx="5" fill="#346CDB" />
        </G>
        {/* Neck, shirt and overalls */}
        <Path d="M103 95l-3 37 39 7 7-61" fill="#93502E" />
        <Path d="M102 113q9 16 39-8l27 10q23 7 35 51l-26 13 5 48H43l24-80q5-20 35-34Z" fill="#FFFAE6" />
        <Path d="M98 117q12 22 49-10M177 179l-9-34" fill="none" />
        <Path d="M81 126l-15 76-12 26h121l-11-65 7-47-15-6-10 46-54 8 6-47Z" fill="#3670E4" />
        <Path d="M97 178l44-6 4 25-19 14-26-7Z" fill="#528BF2" />
        <Circle cx="84" cy="172" r="4" fill={color.gold} />
        <Circle cx="155" cy="163" r="4" fill={color.gold} />
        {/* Face and cap */}
        <Path d="M96 53q-5 14-6 23l-7 10 7 3q1 32 24 24 20-5 27-27l9-23-15-22Z" fill="#AE5C34" />
        <Path d="M117 59q3 12 11 13l-1 12 8 1 4 13q13-9 14-30 9-5 3-16l-8-10Z" fill={color.ink} />
        <Path d="M132 82c8-14 23-2 10 9l-6 1" fill="#AE5C34" />
        <Path d="M102 72v4m-4-10 8-1m-11 29q9 3 15-4" fill="none" />
        <Path d="M92 91q7 12 19 3l10-10 5 4-5 17-11 8q-17 5-18-22Z" fill={color.ink} />
        <Path d="M96 96q6 3 12-2" stroke="#FFFAE6" strokeWidth="2" />
        <Path d="M90 53C93 12 154 10 158 59l-3 8Z" fill="#3670E4" />
        <Path d="M107 52q3-24 22-27" stroke="#1D4794" strokeWidth="2" fill="none" />
        <Path d="M143 63Q98 36 61 50q-9 7 23 10Z" fill="#528BF2" />
        <Path d="M116 43l4 4 10-9" stroke="#FFF9DB" fill="none" />
        {/* Hand and bent arm */}
        <Path d="M176 178l25-13q15 33 0 45-22 17-54-26l-19-23 14-15 27 17Z" fill="#AE5C34" />
        <Path d="M135 168q-16-4-11-24l11-16q8-6 10 3l6-3q10-1 8 6 8 0 6 8 6 3 1 11l-10 11" fill="#AE5C34" />
        <Path d="M145 131l-8 10m22-7-11 10m17-2-10 9m14 12 15 22" fill="none" strokeWidth="2" />
        <Path d="M41 85l8 3m-3-18 9 8m2-18 3 9" fill="none" />
      </G>
    </Svg>
  );
}

export function Hero() {
  const { width, fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const wide = width >= 620 && fontScale < 1.4;
  const compact = width / fontScale < 375;
  const showArt = width / fontScale >= 340;
  return (
    <Animated.View entering={FadeIn.duration(motion.enter)} style={[styles.banner, wide && styles.large]}>
      {showArt && (
        <Animated.View entering={reduced ? undefined : FadeInRight.withInitialValues({transform:[{translateX:16}]}).duration(360)} pointerEvents="none" style={[styles.art, { width: compact || fontScale > 1.1 ? '45%' : '52%' }]}>
          <Painter />
        </Animated.View>
      )}
      <Copy variant="title" style={[wide && styles.largeTitle, compact && styles.compact]}>
        {'Find your\nnext hustle.'}
      </Copy>
      {wide && <Copy style={{maxWidth:'53%'}}>Explore local jobs and remote work across South Africa.</Copy>}
      <View style={{alignSelf:"flex-start"}}><Button label="Browse jobs"  onPress={() => router.navigate('/jobs?list=all')} /></View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: radius.banner, backgroundColor: color.gold, overflow: 'hidden',
    justifyContent: 'center', gap: 20, padding: 20, minHeight: 190,
  },
  art: { position: 'absolute', bottom: 0, right: 0, height: '100%' },
  compact: { fontSize: 25, lineHeight: 29 },
  large: { minHeight: 282, paddingHorizontal: 36 },
  largeTitle: { fontSize: 46, lineHeight: 49, letterSpacing: -2 },
});

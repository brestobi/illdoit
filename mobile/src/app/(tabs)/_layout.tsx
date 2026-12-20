import { Tabs } from 'expo-router';
import { BriefcaseBusiness, House, MessageCircle, Search, Store, UserRound } from 'lucide-react-native';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAccount } from '@/auth/account';
import { isHiring } from '@/auth/roles';
import { AccountGate } from '@/auth/AccountGate';
import { useThreads } from '@/inbox/data';
import { color, motion, radius } from '@/theme';

const screens = [
  { name: 'index', title: 'Home', icon: House },
  { name: 'explore', title: 'Explore', icon: Search },
  { name: 'services', title: 'Services', icon: Store },
  { name: 'messages', title: 'Inbox', icon: MessageCircle },
  { name: 'jobs', title: 'Jobs', icon: BriefcaseBusiness },
  { name: 'profile', title: 'Profile', icon: UserRound },
];

function TabIcon({ active, icon: Icon }: { active: boolean; icon: typeof House }) {
  const style = useAnimatedStyle(() => ({
    backgroundColor: withTiming(active ? color.gold : 'transparent', { duration: motion.release }),
  }));
  return (
    <Animated.View style={[styles.icon, style]}>
      <Icon size={21} color={active ? color.ink : color.muted} strokeWidth={active ? 2.4 : 1.8} />
    </Animated.View>
  );
}

export default function Navigation() {
  return (
    <AccountGate>
      <MarketplaceTabs />
    </AccountGate>
  );
}

function MarketplaceTabs() {
  const { profile } = useAccount();
  const threads = useThreads();
  const unread = threads.data?.reduce((sum, row) => sum + Number(row.unread_count), 0) ?? 0;
  const { bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: color.ink,
        tabBarInactiveTintColor: color.muted,
        tabBarLabelPosition: 'below-icon',
        tabBarLabelStyle: [styles.label, width < 360 && { fontSize: 10 }],
        tabBarStyle: {
          height: 72 + bottom,
          paddingTop: 6,
          paddingBottom: bottom + 6,
          paddingHorizontal: Math.max(0, (width - 960) / 2),
          backgroundColor: color.white,
          borderTopColor: color.line,
          elevation: 0,
        },
        sceneStyle: { backgroundColor: color.paper },
      }}
    >
      {screens.map(({ name, title, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            tabBarBadge: name === 'messages' && unread ? (unread > 99 ? '99+' : unread) : undefined,
            tabBarBadgeStyle: { backgroundColor: color.ink, color: color.white },
            title: name === 'jobs' && isHiring(profile?.user_type) ? 'Hiring' : title,
            tabBarIcon: ({ focused }) => <TabIcon active={focused} icon={icon} />,
          }}
        />
      ))}
      <Tabs.Screen name="orders" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: 'Bold', fontSize: 11, marginTop: 3 },
  icon: { width: 48, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});

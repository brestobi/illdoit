import { BriefcaseBusiness, Building2, Check, UserRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Copy, shared, Tap } from '@/components/ui';
import { color, radius, space } from '@/theme';

export const roles = {
  job_seeker: {
    title: 'Job seeker',
    action: 'Find work',
    description: 'Show your skills, apply for jobs and track your applications.',
    icon: BriefcaseBusiness,
    tint: '#FFF1BD',
  },
  employer: {
    title: 'Individual employer',
    action: 'Hire for myself',
    description: 'Post personal jobs, compare offers and hire someone directly.',
    icon: UserRound,
    tint: '#D9F3E6',
  },
  organisation: {
    title: 'Organisation',
    action: 'Hire for an organisation',
    description: 'Publish openings and manage applicants under a business or group name.',
    icon: Building2,
    tint: '#EAE2FF',
  },
} as const;
export type Role = keyof typeof roles;
export function isRole(value: unknown): value is Role {
  return value === 'job_seeker' || value === 'employer' || value === 'organisation';
}
export function isHiring(value: unknown) {
  return value === 'employer' || value === 'organisation';
}

export function RoleBadge({ role }: { role: Role }) {
  const { title, icon: Icon, tint } = roles[role];
  return (
    <View style={[styles.badge, { backgroundColor: tint }]}>
      <Icon size={15} color={color.ink} />
      <Copy variant="caption">{title}</Copy>
    </View>
  );
}

export function RoleOptions({ value, select }: { value?: Role; select: (role: Role) => void }) {
  return (
    <View style={shared.group} accessibilityRole="radiogroup" accessibilityLabel="Account type">
      {(Object.keys(roles) as Role[]).map((role) => {
        const { icon: Icon, title, description, tint } = roles[role];
        const active = role === value;
        return (
          <Tap
            key={role}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => select(role)}
            style={[styles.option, active && styles.active]}
          >
            <View style={[styles.tile, { backgroundColor: tint }]}>
              <Icon size={23} color={color.ink} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Copy variant="label">{title}</Copy>
              <Copy variant="small" muted>
                {description}
              </Copy>
            </View>
            <View style={[styles.radio, active && { backgroundColor: color.ink }]}>
              {active && <Check color={color.white} size={14} strokeWidth={3} />}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  option: { ...shared.card, flexDirection: 'row', alignItems: 'center', padding: space.lg, gap: space.md },
  active: { borderColor: color.ink, backgroundColor: '#FFFCF1' },
  tile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    flexDirection: 'row',
    gap: 6,
    alignSelf: 'flex-start',
    alignItems: 'center',
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
});

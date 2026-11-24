// Profile tab — design 06-profile. Shows the signed-in user (local auth server) and logs out.
// Edit profile, Admin Panel and most options are still placeholders.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { useSession } from '@/auth/SessionProvider';
import { ScreenContainer } from '@/components/ScreenContainer';
import { useCows } from '@/data/hooks';
import { colors, radii, shadows, spacing, statusColors, typography } from '@/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const VERSION = Constants.expoConfig?.version ?? '1.0.0';


type Notice = { icon: IconName; title: string; body: string };
const SOON = (title: string, icon: IconName): Notice => ({
  icon,
  title,
  body: 'This option arrives in a later version of CowPulse.',
});

export default function ProfileScreen() {
  const cows = useCows();
  const { user, logout } = useSession();
  const [loggingOut, setLoggingOut] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const rows: { icon: IconName; label: string; value?: string; notice: Notice }[] = [
    { icon: 'home', label: 'Farm Details', notice: SOON('Farm Details', 'home') },
    {
      icon: 'access-point',
      label: 'Manage Collars',
      value: cows.data ? `${cows.data.length} cows` : undefined,
      notice: SOON('Manage Collars', 'access-point'),
    },
    {
      icon: 'bell',
      label: 'Notifications & alert preferences',
      notice: SOON('Notifications & alert preferences', 'bell'),
    },
    {
      icon: 'ruler',
      label: 'Units',
      value: 'km · °C',
      notice: { icon: 'ruler', title: 'Units', body: 'CowPulse shows distance in km, rumination in hours and temperature in °C.' },
    },
  ];
  const infoRows: { icon: IconName; label: string; notice: Notice }[] = [
    { icon: 'help-circle', label: 'Help & Support', notice: SOON('Help & Support', 'help-circle') },
    {
      icon: 'information',
      label: 'About CowPulse',
      notice: {
        icon: 'information',
        title: `CowPulse v${VERSION}`,
        body: 'Edge-AI cattle collar app. A small on-device model reads each cow’s daily activity and flags possible estrus. Results are advisory — always check the cow in person.',
      },
    },
    { icon: 'shield-half-full', label: 'Privacy Policy', notice: SOON('Privacy Policy', 'shield-half-full') },
  ];

  return (
    <ScreenContainer>
      <Text style={styles.title} accessibilityRole="header">
        Profile
      </Text>

      <View style={[styles.card, styles.profile]}>
        <Image
          source={require('@/assets/images/default-avatar.png')}
          style={styles.avatar}
          contentFit="cover"
          accessibilityLabel="Default profile photo"
        />
        <Text style={styles.name} testID="profile-name">
          {user?.name ?? '–'}
        </Text>
        <Text style={styles.contact} testID="profile-email">
          {user?.email ?? ''}
        </Text>
        <View style={styles.farmChip}>
          <MaterialCommunityIcons name="barn" size={15} color={colors.primary} />
          <Text style={styles.farmText}>My farm</Text>
        </View>
        <Pressable
          onPress={() => setNotice(SOON('Edit profile', 'account-edit'))}
          accessibilityRole="button"
          style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
          <Text style={styles.primaryText}>Edit profile</Text>
        </Pressable>
      </View>

      <View style={[styles.card, styles.list]}>
        {rows.map((r) => (
          <Row key={r.label} icon={r.icon} label={r.label} value={r.value} onPress={() => setNotice(r.notice)} />
        ))}
        <Row icon="weather-night" label="Dark Mode">
          <Switch
            value={false}
            disabled
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.surface}
            accessibilityLabel="Dark mode, coming soon"
          />
        </Row>
        {infoRows.map((r, i) => (
          <Row
            key={r.label}
            icon={r.icon}
            label={r.label}
            onPress={() => setNotice(r.notice)}
            last={i === infoRows.length - 1}
          />
        ))}
      </View>

      <Pressable
        onPress={() => setNotice(SOON('Admin Panel', 'account-cog'))}
        accessibilityRole="button"
        style={({ pressed }) => [styles.admin, pressed && styles.pressed]}>
        <View style={styles.adminIcon}>
          <MaterialCommunityIcons name="account-cog" size={20} color={colors.onInk} />
        </View>
        <Text style={styles.adminText}>Admin Panel</Text>
        <View style={styles.adminTag}>
          <Text style={styles.adminTagText}>Admins only</Text>
        </View>
        <View style={styles.flex} />
        <MaterialCommunityIcons name="chevron-right" size={20} color={colors.onInk} />
      </Pressable>

      <Pressable
        onPress={() => setConfirmLogout(true)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.logout, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="logout" size={20} color={colors.danger} />
        <Text style={styles.logoutText}>Log out</Text>
      </Pressable>
      <Text style={styles.version}>CowPulse v{VERSION}</Text>

      {/* Log-out confirmation (design). */}
      <Dialog visible={confirmLogout} onClose={() => setConfirmLogout(false)}>
        <View style={[styles.dialogIcon, { backgroundColor: statusColors.health.soft }]}>
          <MaterialCommunityIcons name="logout" size={22} color={colors.danger} />
        </View>
        <Text style={styles.dialogTitle}>Log out of CowPulse?</Text>
        <Text style={styles.dialogBody}>You will stop receiving alert notifications on this phone.</Text>
        <View style={styles.dialogButtons}>
          <Pressable
            onPress={() => setConfirmLogout(false)}
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, styles.btnOutline, pressed && styles.pressed]}>
            <Text style={styles.btnOutlineText}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={async () => {
              setLoggingOut(true);
              await logout(); // the route guard then shows the login screen
            }}
            disabled={loggingOut}
            accessibilityRole="button"
            style={({ pressed }) => [styles.btn, styles.btnDanger, (pressed || loggingOut) && styles.pressed]}>
            <Text style={styles.btnDangerText}>{loggingOut ? 'Logging out…' : 'Log out'}</Text>
          </Pressable>
        </View>
      </Dialog>

      <Dialog visible={notice != null} onClose={() => setNotice(null)}>
        {notice && (
          <>
            <View style={[styles.dialogIcon, { backgroundColor: colors.primarySoft }]}>
              <MaterialCommunityIcons name={notice.icon} size={22} color={colors.primary} />
            </View>
            <Text style={styles.dialogTitle}>{notice.title}</Text>
            <Text style={styles.dialogBody}>{notice.body}</Text>
            <Pressable
              onPress={() => setNotice(null)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.btn, styles.btnPrimary, pressed && styles.pressed]}>
              <Text style={styles.primaryText}>OK</Text>
            </Pressable>
          </>
        )}
      </Dialog>
    </ScreenContainer>
  );
}

function Row({
  icon,
  label,
  value,
  onPress,
  last,
  children,
}: {
  icon: IconName;
  label: string;
  value?: string;
  onPress?: () => void;
  last?: boolean;
  children?: ReactNode;
}) {
  const content = (
    <>
      <View style={styles.rowIcon}>
        <MaterialCommunityIcons name={icon} size={20} color={colors.primary} />
      </View>
      <Text style={styles.rowLabel}>{label}</Text>
      {value && <Text style={styles.rowValue}>{value}</Text>}
      {children ?? <MaterialCommunityIcons name="chevron-right" size={20} color={colors.textDisabled} />}
    </>
  );
  if (!onPress) return <View style={[styles.row, !last && styles.divider]}>{content}</View>;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, !last && styles.divider, pressed && styles.rowPressed]}>
      {content}
    </Pressable>
  );
}

function Dialog({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close dialog">
        {/* inner Pressable stops taps inside the card from closing it */}
        <Pressable style={styles.dialog} onPress={() => {}} role="dialog" aria-modal>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  title: { ...typography.display, color: colors.ink, marginBottom: spacing.lg },
  card: { backgroundColor: colors.surface, borderRadius: radii.xl, ...shadows.card },

  profile: { alignItems: 'center', padding: spacing.xl, gap: spacing.xs },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: radii.pill,
    borderWidth: 3,
    borderColor: colors.primarySoft,
    marginBottom: spacing.sm,
  },
  name: { ...typography.title, color: colors.ink },
  contact: { ...typography.label, color: colors.textSecondary, textAlign: 'center' },
  farmChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginTop: spacing.xs,
  },
  farmText: { ...typography.label, fontWeight: '700', color: colors.primaryDark },
  primaryBtn: {
    alignSelf: 'stretch',
    alignItems: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.pill,
    paddingVertical: spacing.md + 2,
    marginTop: spacing.lg,
  },
  primaryText: { ...typography.bodyStrong, fontWeight: '700', color: colors.onPrimary },

  list: { marginTop: spacing.lg, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: 60,
  },
  rowPressed: { backgroundColor: colors.surfaceMuted },
  divider: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: { ...typography.bodyStrong, color: colors.ink, flex: 1 },
  rowValue: { ...typography.label, color: colors.textMuted },

  admin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.ink,
    borderRadius: radii.xl,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
    ...shadows.card,
  },
  adminIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminText: { ...typography.bodyStrong, fontWeight: '700', color: colors.onInk },
  adminTag: {
    backgroundColor: colors.textSecondary,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  adminTagText: { ...typography.caption, fontWeight: '600', color: colors.onInk },

  logout: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.dangerSoft,
    borderWidth: 1.5,
    borderColor: statusColors.health.border,
    borderRadius: radii.xl,
    paddingVertical: spacing.lg,
    marginTop: spacing.lg,
  },
  logoutText: { ...typography.cardTitle, color: colors.danger },
  version: { ...typography.caption, color: colors.textMuted, textAlign: 'center', marginTop: spacing.md },

  backdrop: {
    flex: 1,
    backgroundColor: colors.scrim,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    padding: spacing.xl,
    gap: spacing.sm,
    ...shadows.raised,
  },
  dialogIcon: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  dialogTitle: { ...typography.title, color: colors.ink },
  dialogBody: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.md },
  dialogButtons: { flexDirection: 'row', gap: spacing.md },
  btn: { flex: 1, alignItems: 'center', borderRadius: radii.pill, paddingVertical: spacing.md + 2 },
  btnOutline: { borderWidth: 1.5, borderColor: colors.border },
  btnOutlineText: { ...typography.bodyStrong, color: colors.ink },
  btnDanger: { backgroundColor: colors.danger },
  btnDangerText: { ...typography.bodyStrong, fontWeight: '700', color: colors.onPrimary },
  btnPrimary: { flex: 0, alignSelf: 'stretch', backgroundColor: colors.primary },
});

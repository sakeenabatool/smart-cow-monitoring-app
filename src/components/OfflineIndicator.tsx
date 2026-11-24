// Small pill above the tab bar while the app shows saved data (network off or a refresh failed).
// Tap to try again.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useQueryClient } from '@tanstack/react-query';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSession } from '@/auth/SessionProvider';
import { TAB_BAR_CLEARANCE } from '@/components/TabBar';
import { useConnectivity } from '@/data/QueryProvider';
import { timestampLabel } from '@/lib/dates';
import { colors, radii, shadows, spacing, typography } from '@/theme';

export function OfflineIndicator() {
  const { status, offline: sessionOffline } = useSession();
  const { showingSaved, offline, savedAt } = useConnectivity();
  const client = useQueryClient();
  const insets = useSafeAreaInsets();

  if (status !== 'signedIn' || (!showingSaved && !offline && !sessionOffline)) return null;

  const title = offline || sessionOffline ? 'Offline' : "Couldn't refresh";
  const detail = savedAt ? `saved ${timestampLabel(new Date(savedAt).toISOString())}` : 'saved data';

  return (
    <View style={[styles.wrap, { bottom: insets.bottom + TAB_BAR_CLEARANCE }]} pointerEvents="box-none">
      <Pressable
        onPress={() => client.refetchQueries({ type: 'active' })}
        accessibilityRole="button"
        accessibilityLabel={`${title}, showing ${detail}. Tap to try again.`}
        testID="offline-indicator"
        style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
        <MaterialCommunityIcons name="cloud-off-outline" size={14} color={colors.onInk} />
        <Text style={styles.text} numberOfLines={1}>
          <Text style={styles.bold}>{title}</Text> · {detail}
        </Text>
        <MaterialCommunityIcons name="refresh" size={14} color={colors.onInk} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: spacing.lg },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    maxWidth: 460,
    backgroundColor: colors.ink,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
    ...shadows.raised,
  },
  pressed: { opacity: 0.85 },
  text: { ...typography.caption, color: colors.onInk, flexShrink: 1 },
  bold: { fontWeight: '700' },
});

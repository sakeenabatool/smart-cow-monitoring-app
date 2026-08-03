import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../theme';

const NAV_ITEMS = [
  { key: 'Home', label: 'Home', icon: 'home' },
  { key: 'Herd', label: 'Herd', icon: 'paw-outline' },
  { key: 'Map', label: 'Map', icon: 'map-outline' },
  { key: 'Analytics', label: 'Analytics', icon: 'bar-chart-outline' },
  { key: 'Profile', label: 'Profile', icon: 'person-outline' },
];

/**
 * Visual-only bottom navigation bar. "Home" is hardcoded as the active
 * tab — there is no routing/state wired to this component.
 */
export default function BottomNavBar({ activeKey = 'Home' }) {
  return (
    <View style={styles.bar}>
      {NAV_ITEMS.map((item) => {
        const isActive = item.key === activeKey;
        return (
          <View key={item.key} style={styles.item}>
            <View style={[styles.iconWrap, isActive && styles.iconWrapActive]}>
              <Ionicons
                name={isActive ? item.icon.replace('-outline', '') : item.icon}
                size={20}
                color={isActive ? colors.accent : colors.placeholder}
              />
            </View>
            <Text style={[styles.label, isActive && styles.labelActive]}>{item.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrap: {
    width: 40,
    height: 28,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  iconWrapActive: {
    backgroundColor: colors.accentSoft,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.placeholder,
  },
  labelActive: {
    color: colors.accentDark,
  },
});

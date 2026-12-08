import { use, useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type WithSpringConfig,
} from 'react-native-reanimated';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';

import { colors, radii, shadows, spacing } from '@/theme';

const BAR_HEIGHT = 64; // the dark floating bar
const PILL_HEIGHT = 48; // selected pill inside the bar
const BAR_PADDING = spacing.sm; // gap between bar edge and the pills
const ICON_SIZE = 24;
const LABEL_GAP = 8; // space between icon and label inside the selected pill
const LABEL_PAD = 6; // a little extra breathing room on the pill's right side
const MAX_BAR_WIDTH = 440; // keep a phone-sized bar centred on desktop web

/** Space to leave above the screen's bottom inset so floating UI clears the bar. */
export const TAB_BAR_CLEARANCE = BAR_HEIGHT + spacing.sm * 3;

/** Smooth, nearly critically damped spring: no wobble, just a soft settle. */
const SPRING: WithSpringConfig = { damping: 22, stiffness: 210, mass: 0.9 };

/**
 * Floating dark pill tab bar. The selected tab grows into a light pill and its
 * label slides in next to the icon; the others shrink back to icon-only.
 * Positioned absolutely so screens draw their background behind it; screens add
 * bottom padding with `useBottomTabBarHeight()` (reported via the height callback).
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const onHeightChange = use(BottomTabBarHeightCallbackContext);
  const onLayout = (e: LayoutChangeEvent) => onHeightChange?.(e.nativeEvent.layout.height);

  // Natural width of each label, measured once off-screen so the pill can grow to fit it exactly.
  const [labelWidths, setLabelWidths] = useState<Record<string, number>>({});
  const measure = (key: string) => (e: LayoutChangeEvent) => {
    const w = Math.ceil(e.nativeEvent.layout.width) + 2; // +2: layout widths are rounded; avoid a clipped "…"
    setLabelWidths((prev) => (prev[key] === w ? prev : { ...prev, [key]: w }));
  };

  const labelOf = (key: string, name: string) => {
    const { options } = descriptors[key];
    return typeof options.tabBarLabel === 'string' ? options.tabBarLabel : (options.title ?? name);
  };

  return (
    <View
      pointerEvents="box-none"
      onLayout={onLayout}
      style={[
        styles.wrapper,
        {
          paddingBottom: Math.max(insets.bottom, spacing.sm) + spacing.sm,
          paddingLeft: Math.max(insets.left, spacing.lg),
          paddingRight: Math.max(insets.right, spacing.lg),
        },
      ]}>
      <View role="tablist" style={styles.bar}>
        {/* Hidden measuring row: same text style as the visible labels. */}
        <View style={styles.measure} pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants">
          {state.routes.map((route) => (
            <View key={route.key} style={styles.measureItem}>
              <Text numberOfLines={1} style={styles.label} onLayout={measure(route.key)}>
                {labelOf(route.key, route.name)}
              </Text>
            </View>
          ))}
        </View>

        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;
          const label = labelOf(route.key, route.name);

          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          const onLongPress = () => emitter.emit({ type: 'tabLongPress', target: route.key });

          const icon = (active: boolean) =>
            options.tabBarIcon?.({
              focused: active,
              color: active ? colors.tabOnActive : colors.tabInactive,
              size: ICON_SIZE,
            });

          return (
            <TabItem
              key={route.key}
              focused={focused}
              label={label}
              labelWidth={labelWidths[route.key] ?? 0}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? label}
              testID={options.tabBarButtonTestID}
              onPress={onPress}
              onLongPress={onLongPress}
              iconActive={icon(true)}
              iconInactive={icon(false)}
            />
          );
        })}
      </View>
    </View>
  );
}

type TabItemProps = {
  focused: boolean;
  label: string;
  labelWidth: number;
  accessibilityLabel: string;
  testID?: string;
  onPress: () => void;
  onLongPress: () => void;
  iconActive: ReactNode;
  iconInactive: ReactNode;
};

function TabItem({
  focused,
  label,
  labelWidth,
  accessibilityLabel,
  testID,
  onPress,
  onLongPress,
  iconActive,
  iconInactive,
}: TabItemProps) {
  // 0 = icon only, 1 = expanded pill with label. Starts at its final value (no animation on mount).
  const progress = useSharedValue(focused ? 1 : 0);
  const press = useSharedValue(0);
  const extra = useSharedValue(labelWidth + LABEL_GAP + LABEL_PAD);

  useEffect(() => {
    progress.value = withSpring(focused ? 1 : 0, SPRING);
  }, [focused, progress]);

  useEffect(() => {
    extra.value = labelWidth + LABEL_GAP + LABEL_PAD; // measured once; no need to animate
  }, [labelWidth, extra]);

  // Every slot shares the free space equally; the selected one also reserves room for its label.
  const slotStyle = useAnimatedStyle(() => ({
    flexBasis: progress.value * extra.value,
  }));

  const pillStyle = useAnimatedStyle(() => ({
    opacity: progress.value,
    transform: [{ scale: interpolate(progress.value, [0, 1], [0.7, 1]) }],
  }));

  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(press.value, [0, 1], [1, 0.9]) }],
  }));

  const activeIconStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const inactiveIconStyle = useAnimatedStyle(() => ({ opacity: 1 - progress.value }));

  const labelBoxStyle = useAnimatedStyle(() => ({
    width: progress.value * labelWidth,
    marginLeft: progress.value * LABEL_GAP,
  }));

  // Label fades in during the second half of the grow, and slides in from the icon.
  const labelTextStyle = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0.45, 1], [0, 1], 'clamp'),
    transform: [{ translateX: interpolate(progress.value, [0, 1], [-10, 0]) }],
  }));

  return (
    <Animated.View style={[styles.slot, slotStyle]}>
      <Pressable
        role="tab"
        aria-selected={focused}
        aria-label={accessibilityLabel}
        testID={testID}
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={() => press.set(withSpring(1, SPRING))}
        onPressOut={() => press.set(withSpring(0, SPRING))}
        style={styles.pressable}>
        <Animated.View style={[styles.pill, pillStyle]} />
        <Animated.View style={[styles.content, contentStyle]}>
          <View style={styles.icon}>
            <Animated.View style={[styles.iconLayer, inactiveIconStyle]}>{iconInactive}</Animated.View>
            <Animated.View style={[styles.iconLayer, activeIconStyle]}>{iconActive}</Animated.View>
          </View>
          <Animated.View style={[styles.labelBox, labelBoxStyle]}>
            <Animated.Text
              numberOfLines={1}
              style={[styles.label, styles.labelVisible, { width: labelWidth || undefined }, labelTextStyle]}>
              {label}
            </Animated.Text>
          </Animated.View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
  },
  bar: {
    width: '100%',
    maxWidth: MAX_BAR_WIDTH,
    height: BAR_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: BAR_PADDING,
    borderRadius: radii.pill,
    backgroundColor: colors.tabBar,
    ...shadows.raised,
  },
  measure: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 600,
    height: 0,
    overflow: 'hidden',
    opacity: 0,
  },
  measureItem: { alignItems: 'flex-start' },
  slot: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    height: PILL_HEIGHT,
  },
  pressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    ...StyleSheet.absoluteFill,
    borderRadius: radii.pill,
    backgroundColor: colors.tabActive,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: { width: ICON_SIZE, height: ICON_SIZE },
  iconLayer: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  labelBox: { overflow: 'hidden' },
  label: { fontSize: 14, lineHeight: 18, fontWeight: '700', letterSpacing: 0.1 },
  labelVisible: { color: colors.tabOnActive },
});

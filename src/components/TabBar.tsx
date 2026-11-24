import { use } from 'react';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { BottomTabBarHeightCallbackContext, type BottomTabBarProps } from 'expo-router/js-tabs';

import { colors, palette, radii, shadows, spacing } from '@/theme';

/** Route that gets the enlarged, raised centre button. */
const CENTER_ROUTE = 'index';

const BAR_HEIGHT = 64; // the dark pill
const ITEM_SIZE = 46; // active circle behind a normal tab icon
const CENTER_SIZE = 72; // raised home circle
const CENTER_RAISE = 24; // how far the centre circle rises above the pill
/** Space to leave above the screen's bottom inset so floating UI clears the bar. */
export const TAB_BAR_CLEARANCE = BAR_HEIGHT + CENTER_RAISE + spacing.sm * 3;
const MAX_BAR_WIDTH = 440; // keep a phone-sized bar centred on desktop web

const ICON_ACTIVE = palette.white;
const ICON_INACTIVE = palette.gray400;

/**
 * Floating dark pill tab bar from the designs, with Home as an enlarged raised circle.
 * Positioned absolutely so screens draw their background behind it; screens add
 * bottom padding with `useBottomTabBarHeight()` (reported via the height callback).
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const onHeightChange = use(BottomTabBarHeightCallbackContext);
  const onLayout = (e: LayoutChangeEvent) => onHeightChange?.(e.nativeEvent.layout.height);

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
      {/* The raised circle stays inside this box, so it is tappable on Android too. */}
      <View pointerEvents="box-none" role="tablist" style={styles.bar}>
        <View style={styles.pill} />
        <View pointerEvents="box-none" style={styles.items}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const focused = state.index === index;
            const isCenter = route.name === CENTER_ROUTE;
            const label = options.tabBarAccessibilityLabel ?? options.title ?? route.name;

            const onPress = () => {
              const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigateToTab(route.key);
            };
            const onLongPress = () => emitter.emit({ type: 'tabLongPress', target: route.key });

            const icon = options.tabBarIcon?.({
              focused,
              color: focused || isCenter ? ICON_ACTIVE : ICON_INACTIVE,
              size: isCenter ? 30 : 24,
            });

            return (
              <Pressable
                key={route.key}
                role="tab"
                aria-selected={focused}
                aria-label={label}
                testID={options.tabBarButtonTestID}
                onPress={onPress}
                onLongPress={onLongPress}
                style={[styles.slot, isCenter && styles.centerSlot]}>
                {({ pressed }) =>
                  isCenter ? (
                    <View style={[styles.center, pressed && styles.pressed]}>
                      <View style={[styles.centerInner, focused && styles.active]}>{icon}</View>
                    </View>
                  ) : (
                    <View style={[styles.item, focused && styles.active, pressed && styles.pressed]}>
                      {icon}
                    </View>
                  )
                }
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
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
    height: BAR_HEIGHT + CENTER_RAISE,
    justifyContent: 'flex-end',
  },
  pill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: BAR_HEIGHT,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    ...shadows.raised,
  },
  items: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.sm,
  },
  slot: {
    flex: 1,
    height: BAR_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerSlot: {
    height: BAR_HEIGHT + CENTER_RAISE,
    justifyContent: 'flex-start',
  },
  item: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  active: { backgroundColor: colors.primary },
  center: {
    width: CENTER_SIZE,
    height: CENTER_SIZE,
    borderRadius: radii.pill,
    backgroundColor: colors.ink, // same colour as the bar
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: palette.mint, // "cut-out" ring matching the bottom of the screen gradient
    ...shadows.raised,
  },
  centerInner: {
    width: CENTER_SIZE - 20,
    height: CENTER_SIZE - 20,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.75 },
});

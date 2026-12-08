import { use, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { BottomTabBarHeightContext } from 'expo-router/js-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ScreenBackground } from '@/components/ScreenBackground';
import { layout, spacing } from '@/theme';

type Props = {
  children: ReactNode;
  /** Fixed content above the scroll area (e.g. a back/close header). */
  header?: ReactNode;
  /** false = render children without a ScrollView (e.g. when the screen owns a FlatList). */
  scroll?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
};

/**
 * Standard screen frame: flat app background, safe-area top, centred max-width column on
 * desktop web, and bottom padding that clears the floating tab bar (when inside tabs).
 */
export function ScreenContainer({ children, header, scroll = true, contentStyle }: Props) {
  const insets = useSafeAreaInsets();
  // undefined outside the tab navigator (e.g. cow details, add cow)
  const tabBarHeight = use(BottomTabBarHeightContext);
  const bottom = (tabBarHeight ?? insets.bottom) + spacing.xxl;

  // side gutter + safe-area (landscape notch). Set left/right explicitly: they override paddingHorizontal.
  const gutter = {
    paddingLeft: insets.left + layout.screenGutter,
    paddingRight: insets.right + layout.screenGutter,
  };
  const column = [styles.column, gutter];

  return (
    <ScreenBackground>
      <View style={[styles.top, { paddingTop: insets.top + spacing.sm }]}>
        {header && <View style={[column, styles.header]}>{header}</View>}
      </View>
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[column, styles.content, { paddingBottom: bottom }, contentStyle]}>
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, column, styles.content, { paddingBottom: bottom }, contentStyle]}>
          {children}
        </View>
      )}
    </ScreenBackground>
  );
}

/** Bottom padding for screens that render their own list inside `scroll={false}`. */
export function useScreenBottomPadding() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = use(BottomTabBarHeightContext);
  return (tabBarHeight ?? insets.bottom) + spacing.xxl;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: { width: '100%' },
  column: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  header: { paddingBottom: spacing.sm },
  content: { paddingTop: spacing.sm },
});

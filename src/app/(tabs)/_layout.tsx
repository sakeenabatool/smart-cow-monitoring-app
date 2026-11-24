import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';
import { Tabs, type BottomTabNavigationOptions } from 'expo-router/js-tabs';

import { TabBar } from '@/components/TabBar';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type IconProps = Parameters<NonNullable<BottomTabNavigationOptions['tabBarIcon']>>[0];

/** Filled icon when focused, outline otherwise (icons match the ./design tab bar). */
function TabIcon({ focused, color, size, on, off }: IconProps & { on: IconName; off: IconName }) {
  // TabBar always passes plain colour strings; narrow the navigator's wider ColorValue type.
  const c = typeof color === 'string' ? color : undefined;
  return <MaterialCommunityIcons name={focused ? on : off} color={c} size={size} />;
}

// Order = left → right. Home ("index") is the centre button and the app's start screen (`/`).
export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen
        name="herd"
        options={{ title: 'Herd', tabBarIcon: (p) => <TabIcon {...p} on="clipboard-text" off="clipboard-text-outline" /> }}
      />
      <Tabs.Screen
        name="analytics"
        options={{ title: 'Analytics', tabBarIcon: (p) => <TabIcon {...p} on="chart-bar" off="chart-bar" /> }}
      />
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: (p) => <TabIcon {...p} on="home" off="home" /> }}
      />
      <Tabs.Screen
        name="environment"
        options={{ title: 'Environment', tabBarIcon: (p) => <TabIcon {...p} on="thermometer" off="thermometer" /> }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: (p) => <TabIcon {...p} on="account" off="account-outline" /> }}
      />
    </Tabs>
  );
}

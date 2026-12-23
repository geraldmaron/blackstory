/**
 * The four primary tabs: Nearby, Archive, Stories, More (docs/ui/redesign-2026-12.md §5).
 *
 * Names come straight from `MOBILE_PRIMARY_TABS`, with `nearby` mapped onto Expo Router's
 * root `index` tab screen (`/`).
 *
 * `data`, `explore`, `records`, `search` and `history` are registered but hidden (`href: null`)
 * so `/data` and legacy deep links all resolve cleanly.
 */
import { Tabs } from 'expo-router';

import { editionTabIcon, useEditionTabBarOptions } from '@/shell/edition-chrome';
import { MOBILE_PRIMARY_TABS } from '@/shell/mobile-nav';

export default function TabLayout() {
  const tabBarOptions = useEditionTabBarOptions();

  return (
    <Tabs screenOptions={tabBarOptions}>
      {MOBILE_PRIMARY_TABS.map((tab, index) => (
        <Tabs.Screen
          key={tab.id}
          name={tab.id === 'nearby' ? 'index' : tab.id}
          options={{
            title: tab.label,
            tabBarIcon: editionTabIcon(tab.icon),
            // The default label counts the hidden redirect routes too.
            tabBarAccessibilityLabel: `${tab.label}, tab, ${index + 1} of ${MOBILE_PRIMARY_TABS.length}`,
          }}
        />
      ))}
      <Tabs.Screen name="data" options={{ href: null }} />
      <Tabs.Screen name="explore" options={{ href: null }} />
      <Tabs.Screen name="records" options={{ href: null }} />
      <Tabs.Screen name="search" options={{ href: null }} />
      <Tabs.Screen name="history" options={{ href: null }} />
    </Tabs>
  );
}

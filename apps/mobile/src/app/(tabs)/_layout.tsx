/**
 * The five primary tabs: Home, Archive, Stories, Data, More.
 *
 * Names come straight from `MOBILE_PRIMARY_TABS`, with `home` mapped onto Expo Router's
 * root `index` tab screen (`/`).
 *
 * `explore`, `records`, `search` and `history` are registered but hidden: each was a tab or a
 * tab root once and still arrives as a deep link and as restored navigation state. Each
 * redirects into the Archive and keeps the reader's query.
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
          name={tab.id === 'home' ? 'index' : tab.id}
          options={{
            title: tab.label,
            tabBarIcon: editionTabIcon(tab.icon),
            // The default label counts the hidden redirect routes too.
            tabBarAccessibilityLabel: `${tab.label}, tab, ${index + 1} of ${MOBILE_PRIMARY_TABS.length}`,
          }}
        />
      ))}
      <Tabs.Screen name="explore" options={{ href: null }} />
      <Tabs.Screen name="records" options={{ href: null }} />
      <Tabs.Screen name="search" options={{ href: null }} />
      <Tabs.Screen name="history" options={{ href: null }} />
    </Tabs>
  );
}

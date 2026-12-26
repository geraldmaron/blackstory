/**
 * The four primary pocket field-guide tabs: Explore, Handbook, Data, Read.
 *
 * `explore` maps onto Expo Router's root `index` tab screen (`/`). Legacy and overflow routes
 * (`archive`, `more`, `explore`, `records`, `search`, `history`) remain registered with
 * `href: null` so saved deep links and search handoffs resolve cleanly without crowding the bar.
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
          name={tab.id === 'explore' ? 'index' : tab.id}
          options={{
            title: tab.label,
            tabBarIcon: editionTabIcon(tab.icon),
            tabBarAccessibilityLabel: `${tab.label}, tab, ${index + 1} of ${MOBILE_PRIMARY_TABS.length}`,
          }}
        />
      ))}
      <Tabs.Screen name="archive" options={{ href: null }} />
      <Tabs.Screen name="more" options={{ href: null }} />
      <Tabs.Screen name="explore" options={{ href: null }} />
      <Tabs.Screen name="records" options={{ href: null }} />
      <Tabs.Screen name="search" options={{ href: null }} />
      <Tabs.Screen name="history" options={{ href: null }} />
    </Tabs>
  );
}

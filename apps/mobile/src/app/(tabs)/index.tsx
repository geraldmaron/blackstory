/**
 * Root Nearby tab (`/`): BlackStory's living 3D Night Stage front door
 * (docs/ui/redesign-2026-12.md §§5, 8).
 *
 * A first launch opens the documentary Opening once; every returning launch lands directly on
 * the full-bleed 3D Night Stage map with floating Night Glass telemetry, 0-1 tap "Near me",
 * and the spring-detent records sheet. If the seen marker cannot be read, Nearby opens
 * immediately so the opening never gates the app.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { ExploreView, useExploreMapSource } from '@/features/explore';
import { hasSeenOpening } from '@/features/opening';
import { filterStateToRouteParams, parseFilterState } from '@/lib/route-params';
import { ARCHIVE_LIST_HREF } from '@/shell/mobile-nav';
import { nightStage } from '@/ui';

export default function NearbyTabRoute() {
  const [seen, setSeen] = useState<boolean | undefined>(undefined);
  const rawParams = useLocalSearchParams();
  const filters = parseFilterState(rawParams as Record<string, unknown>);
  const mapSource = useExploreMapSource();
  const focused = useIsFocused();

  useEffect(() => {
    let live = true;
    hasSeenOpening().then(
      (result) => {
        if (live) setSeen(result);
      },
      () => {
        if (live) setSeen(true);
      },
    );
    return () => {
      live = false;
    };
  }, []);

  if (seen === undefined) return null;
  if (!seen) return <Redirect href="/opening" />;

  return (
    <View style={styles.root} testID="nearby-stage-root">
      {focused ? <StatusBar style="light" /> : null}
      <ExploreView
        focused={focused}
        edges={['top', 'left', 'right']}
        source={mapSource.source}
        loadState={mapSource.loadState}
        usingDemo={mapSource.usingDemo}
        onRetryMap={mapSource.retry}
        filters={filters}
        selectedParam={rawParams.selected}
        onOpenEntity={(id) => router.push({ pathname: '/entity/[id]', params: { id } })}
        onOpenStory={(slug) => router.push({ pathname: '/stories/[slug]', params: { slug } })}
        onOpenSearch={() => router.push(ARCHIVE_LIST_HREF)}
        onSelectionChange={(entityId) => router.setParams({ selected: entityId ?? '' })}
        onFiltersChange={(next) => router.setParams(filterStateToRouteParams(next))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: nightStage.ink,
  },
});

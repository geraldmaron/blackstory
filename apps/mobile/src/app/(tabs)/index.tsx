/**
 * Root Explore tab (`/`): BlackStory's clean-slate Google Maps / Yelp spatial archive.
 *
 * First launch shows the documentary Opening once; returning launches open straight onto
 * PocketExploreScreen (floating search bar + icon lenses + live Night Stage map + immediate cards).
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useExploreMapSource } from '@/features/explore';
import { PocketExploreScreen } from '@/features/explore/PocketExploreScreen';
import { hasSeenOpening } from '@/features/opening';
import { BrandLaunchScreen, nightStage } from '@/ui';

export default function ExploreTabRoute() {
  const [seen, setSeen] = useState<boolean | undefined>(undefined);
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

  if (seen === undefined) {
    return (
      <View style={styles.root}>
        <StatusBar style="light" />
        <BrandLaunchScreen label="Opening archive" testID="nearby-launch-hold" />
      </View>
    );
  }
  if (!seen) return <Redirect href="/opening" />;

  return (
    <View style={styles.root} testID="nearby-stage-root">
      {focused ? <StatusBar style="light" /> : null}
      <PocketExploreScreen
        source={mapSource.source}
        loadState={mapSource.loadState}
        onRetryMap={mapSource.retry}
        onOpenEntity={(id) => router.push({ pathname: '/entity/[id]', params: { id } })}
        onOpenUtility={() => router.push('/utility' as never)}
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

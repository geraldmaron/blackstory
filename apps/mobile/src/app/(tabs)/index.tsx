/**
 * Root Explore tab (`/`): BlackStory's clean-slate Google Maps / Yelp spatial archive.
 *
 * First launch shows the documentary Opening once; returning launches open straight onto
 * PocketExploreScreen (floating search bar + icon lenses + live Night Stage map + immediate cards).
 */
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Redirect, router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useExploreMapSource } from '@/features/explore';
import { PocketExploreScreen } from '@/features/explore/PocketExploreScreen';
import { hasSeenOpening } from '@/features/opening';
import type { EntityKind } from '@/lib/route-params';
import { ENTITY_KINDS } from '@/lib/route-params';
import { BrandLaunchScreen, nightStage } from '@/ui';

const VALID_KINDS = new Set<string>(ENTITY_KINDS);

function firstParam(raw: string | string[] | undefined): string | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : undefined;
}

export default function ExploreTabRoute() {
  const [seen, setSeen] = useState<boolean | undefined>(undefined);
  const mapSource = useExploreMapSource();
  const focused = useIsFocused();
  const params = useLocalSearchParams<{
    q?: string | string[];
    kind?: string | string[];
    era?: string | string[];
    status?: string | string[];
    state?: string | string[];
  }>();
  const initialQuery = firstParam(params.q);
  const rawKind = firstParam(params.kind)?.toLowerCase();
  const initialKind = rawKind && VALID_KINDS.has(rawKind) ? (rawKind as EntityKind) : undefined;
  const initialEra = firstParam(params.era);
  const initialStatus = firstParam(params.status);
  const initialState = firstParam(params.state);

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
        initialQuery={initialQuery}
        initialKind={initialKind}
        initialEra={initialEra}
        initialStatus={initialStatus}
        initialState={initialState}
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

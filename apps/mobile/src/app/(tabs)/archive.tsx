/**
 * Archive tab: the map with its list and filters behind one Map and List switch
 * (docs/ui/DESIGN.md sections 9.2 and 11). It is what the Explore and Records tabs were.
 *
 * The map view stands on ink in both themes; the list view is paper. The view, the filters, the
 * query and the selected record all ride the route params, so the two views read one filter
 * model and a link reopens the same view. The map camera and the device's position never enter
 * the address.
 *
 * This route file owns only the router surface: it validates params through the shared parser
 * and supplies navigation callbacks. `ExploreView` and `SearchScreen` stay router-free.
 */
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExploreView, useExploreMapSource } from '@/features/explore';
import { SearchScreen } from '@/features/search';
import { triggerSelectionHaptic } from '@/lib/haptics';
import { filterStateToRouteParams, parseFilterState, parseSearchQuery } from '@/lib/route-params';
import type { ArchiveView } from '@/shell/mobile-nav';
import {
  CHROME_MAX_FONT_SCALE,
  DevMenuHeaderButton,
  Segmented,
  Text,
  nightStage,
  space,
  useThemeColors,
  useThemeName,
} from '@/ui';

const VIEWS = [
  { id: 'map', label: 'Map' },
  { id: 'list', label: 'List' },
] as const;

/** Anything but `map` is the clean catalog list, since Tab 1 (`Nearby`) owns the live 3D map. */
export function parseArchiveView(raw: unknown): ArchiveView {
  return (Array.isArray(raw) ? raw[0] : raw) === 'map' ? 'map' : 'list';
}

export default function ArchiveTabScreen() {
  const rawParams = useLocalSearchParams();
  const view = parseArchiveView(rawParams.view);
  const filters = parseFilterState(rawParams as Record<string, unknown>);
  const query = parseSearchQuery(rawParams.q) || undefined;
  const mapSource = useExploreMapSource();
  const theme = useThemeColors();
  const themeName = useThemeName();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const isMapView = view === 'map';

  const preservedParams: Record<string, string> = {
    ...(query ? { q: query } : {}),
    ...(filters.kind ? { kind: filters.kind } : {}),
    ...(filters.era ? { era: filters.era } : {}),
    ...(filters.state ? { state: filters.state } : {}),
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.confidence ? { confidence: filters.confidence } : {}),
    ...(filters.theme ? { theme: filters.theme } : {}),
    ...(filters.tone ? { tone: filters.tone } : {}),
  };

  const switchView = (next: ArchiveView) => {
    if (next !== view) {
      triggerSelectionHaptic();
    }
    router.setParams({ ...preservedParams, view: next });
  };
  const showList = () => switchView('list');
  const showFilteredMap = () => switchView('map');
  const handleFiltersChange = (next: ReturnType<typeof parseFilterState>) =>
    router.setParams(filterStateToRouteParams(next));

  return (
    <View style={[styles.root, { backgroundColor: isMapView ? nightStage.ink : theme.canvas }]}>
      {focused ? (
        <StatusBar style={isMapView || themeName === 'dark' ? 'light' : 'dark'} />
      ) : null}
      <View style={[styles.bar, { paddingTop: insets.top + space['2'] }]}>
        <View style={styles.titleBlock}>
          {!isMapView ? (
            <View style={styles.kickerRow}>
              <View
                style={[styles.kickerTick, { backgroundColor: theme.accentGraphic }]}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              />
              <Text
                variant="meta"
                colorRole="accent"
                numberOfLines={1}
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                style={styles.kicker}
              >
                BlackStory
              </Text>
            </View>
          ) : null}
          <Text
            variant={isMapView ? 'title' : 'headline'}
            isHeading
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            style={isMapView ? { color: nightStage.paper } : undefined}
          >
            Archive
          </Text>
        </View>
        {__DEV__ ? <DevMenuHeaderButton /> : null}
        <Segmented
          options={VIEWS}
          value={view}
          onChange={switchView}
          accessibilityLabel="Archive view"
          testID="archive-view-switch"
        />
      </View>
      {isMapView ? (
        <ExploreView
          focused={focused}
          edges={['left', 'right']}
          source={mapSource.source}
          loadState={mapSource.loadState}
          usingDemo={mapSource.usingDemo}
          onRetryMap={mapSource.retry}
          filters={filters}
          selectedParam={rawParams.selected}
          onOpenEntity={(id) => router.push({ pathname: '/entity/[id]', params: { id } })}
          onOpenStory={(slug) => router.push({ pathname: '/stories/[slug]', params: { slug } })}
          onOpenSearch={showList}
          onSelectionChange={(entityId) => router.setParams({ selected: entityId ?? '' })}
          onFiltersChange={handleFiltersChange}
        />
      ) : (
        <SearchScreen
          initialQuery={query}
          initialKind={filters.kind}
          initialEra={filters.era}
          filters={filters}
          onFiltersChange={handleFiltersChange}
          catalogSource={mapSource.loadState.kind === 'ready' ? mapSource.source : undefined}
          onShowFilteredMap={showFilteredMap}
          pinnedRecordCount={
            mapSource.loadState.kind === 'ready' ? mapSource.source.features.length : undefined
          }
          archiveScopeLabel={mapSource.usingDemo ? 'Demo fixtures' : 'Active release'}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: space['2'],
    paddingHorizontal: space['4'],
    paddingBottom: space['2'],
  },
  titleBlock: {
    gap: space['1'],
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space['2'],
  },
  kickerTick: {
    width: 3,
    height: 12,
  },
  kicker: {
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
});

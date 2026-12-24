/**
 * Screen-level tests: deep-link round trip, browse mode (no enumeration), and the honest
 * degraded/offline states actually reaching the rendered UI, not just the controller's internal
 * state (MOB-013 item 7 and the offline requirement in item 5).
 *
 * Uses `waitFor` (rather than manual microtask flushing + a bare assertion) for anything that
 * depends on the controller's async `onChange` callback re-rendering the screen -- that update
 * happens outside a React-tracked event, so the assertion must poll/re-check, not assume a single
 * flush already landed.
 */
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { TransportError } from '@/data';
import type { MapFeatureCollection } from '@/features/map/demoMapSource';
import { resetSpatialState } from '@/lib/spatial';
import { MIN_TOUCH_TARGET, radius } from '@/ui';
import { SearchScreen } from '../SearchScreen';
import {
  buildRuntime,
  fakeReleaseCache,
  flushMicrotasks,
  makeControllableTransport,
  page,
} from '../test-support';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), setParams: jest.fn() },
}));

jest.mock('@/features/exhibits', () => ({
  FeaturedExhibitsShelf: () => null,
  FEATURED_EXHIBITS: [
    { id: 'cabinet-bed', entityId: 'inv_goode_cabinet_bed', title: 'Cabinet Bed' },
  ],
}));

jest.mock('@/features/saved', () => ({
  ContinueReadingShelf: () => null,
}));

// SearchScreen now measures its bottom inset from the live tab bar via `useScreenScrollInsets()`
// → `useSafeAreaInsets()`, which throws without a provider. Supply a minimal safe-area context
// (zero insets) so the screen renders under test exactly as it would inside `<SafeAreaProvider>`.
jest.mock('react-native-safe-area-context', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, style }: { children?: unknown; style?: unknown }) =>
      React.createElement(View, { style }, children as never),
    SafeAreaProvider: ({ children }: { children?: unknown }) => children,
    SafeAreaInsetsContext: React.createContext(null),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

// eslint-disable-next-line import/first
import { router } from 'expo-router';

beforeEach(() => {
  (router.push as jest.Mock).mockClear();
  (router.setParams as jest.Mock).mockClear();
  resetSpatialState();
  jest.clearAllMocks();
});

describe('SearchScreen — deep-link round trip (MOB-013 item 7)', () => {
  it('an initialQuery prop (as the route would derive from a deep-linked `q` param) drives an immediate search', async () => {
    const { transport, calls, resolveNext } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    await render(<SearchScreen initialQuery="harriet tubman" runtime={runtime} />);

    await waitFor(() => expect(calls.some((c) => c.includes('q=harriet+tubman'))).toBe(true));
    resolveNext(page());
    await flushMicrotasks(10);
  });

  it('reflects the settled query back into the route params via router.setParams (so the deep link stays shareable)', async () => {
    const { transport, resolveNext } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    await render(
      <SearchScreen initialQuery="harriet tubman" initialKind="person" runtime={runtime} />,
    );
    await flushMicrotasks(10);
    resolveNext(page());

    await waitFor(() =>
      expect(router.setParams).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'harriet tubman', kind: 'person' }),
      ),
    );
  });

  it('an empty initialQuery renders browse mode, not a request', async () => {
    const { transport, calls } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByText } = await render(<SearchScreen runtime={runtime} />);
    await flushMicrotasks(10);

    expect(calls).toHaveLength(0);
    expect(getByText('By category')).toBeTruthy();
  });
});

describe('SearchScreen — browse mode never enumerates (T3)', () => {
  it('renders category chips and an empty recent-searches prompt without ever calling the transport', async () => {
    const { transport, calls } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByText } = await render(<SearchScreen runtime={runtime} />);
    await flushMicrotasks(10);

    expect(getByText('Start searching')).toBeTruthy();
    expect(getByText('Organizations')).toBeTruthy();
    expect(calls).toEqual([]);
  });
});

describe('SearchScreen — result rendering', () => {
  it('renders a successful result', async () => {
    const { transport, resolveNext } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByText, getByTestId, getByLabelText } = await render(
      <SearchScreen initialQuery="tubman" runtime={runtime} />,
    );
    await flushMicrotasks(10);
    resolveNext(page());

    await waitFor(() => expect(getByText('Harriet Tubman')).toBeTruthy());
    expect(getByTestId('search-results-list').props.accessibilityRole).toBe('list');
    expect(getByLabelText(/^Harriet Tubman\./).props.accessibilityLabel).toMatch(/ 1 of 1\.$/);
  });

  // Found on the iOS simulator: the kind chips were 37pt tall, and iOS got the native
  // clearButtonMode glyph, a 14pt target, instead of the screen's own clear button.
  it('keeps the kind chips and the clear control at the platform touch-target floor', async () => {
    const { transport, resolveNext } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByLabelText } = await render(
      <SearchScreen initialQuery="tubman" runtime={runtime} />,
    );
    fireEvent.changeText(getByLabelText('Search'), 'tubman');
    await flushMicrotasks(10);
    resolveNext(page());

    const chip = await waitFor(() => getByLabelText('People'));
    const chipStyle = StyleSheet.flatten(
      typeof chip.props.style === 'function'
        ? chip.props.style({ pressed: false })
        : chip.props.style,
    );
    expect(chipStyle.minHeight).toBe(32);
    expect(chipStyle.borderRadius).toBe(radius.full);
    expect(
      (chipStyle.minHeight as number) + chip.props.hitSlop.top + chip.props.hitSlop.bottom,
    ).toBeGreaterThanOrEqual(44);
    // The label-only "All" chip was 31pt wide on the simulator.
    expect(chipStyle.minWidth).toBe(MIN_TOUCH_TARGET);
    // jest-expo runs as iOS, where this control used to be hidden in favor of the native glyph.
    expect(getByLabelText('Clear search')).toBeTruthy();
  });

  it('wires Show on map to Explore with selected id and kind', async () => {
    const { transport, resolveNext } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByLabelText } = await render(
      <SearchScreen initialQuery="tubman" runtime={runtime} />,
    );
    await flushMicrotasks(10);
    resolveNext(page());

    await waitFor(() => expect(getByLabelText('Show Harriet Tubman on map')).toBeTruthy());
    fireEvent.press(getByLabelText('Show Harriet Tubman on map'));

    expect(router.push).toHaveBeenCalledWith({
      pathname: '/archive',
      params: { view: 'map', selected: 'ent_1', kind: 'person' },
    });
  });
});

describe('SearchScreen — offline states reach the actual rendered UI (never a silent hang)', () => {
  it('shows an explicit "You\'re offline" state when there is no compatible cache', async () => {
    const { transport, rejectNext } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache(undefined);
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByText } = await render(
      <SearchScreen initialQuery="nobody searched this yet" runtime={runtime} />,
    );
    await flushMicrotasks(10);
    rejectNext(new TransportError('offline', { kind: 'network', attempts: 4 }));

    await waitFor(() => expect(getByText("You're offline")).toBeTruthy());
  });

  it('labels a served cached page as saved/offline, never as live', async () => {
    const { transport, resolveNext, rejectNext } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    // First mount fetches successfully and populates the cache under stamp r1.
    const first = await render(<SearchScreen initialQuery="tubman" runtime={runtime} />);
    await flushMicrotasks(10);
    resolveNext(page());
    await flushMicrotasks(10);
    await first.unmount();

    // A second screen instance (e.g. re-opening the tab) issues a fresh request that now fails.
    const { getByText } = await render(<SearchScreen initialQuery="tubman" runtime={runtime} />);
    await flushMicrotasks(10);
    rejectNext(new TransportError('offline', { kind: 'network', attempts: 4 }));

    await waitFor(() => expect(getByText(/Showing saved results/)).toBeTruthy());
  });

  it('supports pull-to-refresh retry on error states', async () => {
    const { transport, calls, rejectNext, resolveNext } = makeControllableTransport({
      cooperative: true,
    });
    const releaseCache = fakeReleaseCache(undefined);
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByTestId, getByText } = await render(
      <SearchScreen initialQuery="tubman" runtime={runtime} />,
    );
    await flushMicrotasks(10);
    rejectNext(new TransportError('bad parse', { kind: 'parse', attempts: 1 }));
    await waitFor(() => expect(getByText('Search could not finish')).toBeTruthy());

    const refreshControl = getByTestId('search-results-list').props.refreshControl;
    await act(async () => {
      refreshControl.props.onRefresh();
    });

    await waitFor(() => expect(calls).toHaveLength(2));
    resolveNext(page());
    await waitFor(() => expect(getByText('Harriet Tubman')).toBeTruthy());
  });
});

describe('SearchScreen — era filter, lenses, and map-only facet notice', () => {
  it('shows the active era chip and clears era when tapped', async () => {
    const { transport, calls, resolveNext } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByLabelText } = await render(
      <SearchScreen initialQuery="school" initialEra="1950s" runtime={runtime} />,
    );
    await flushMicrotasks(10);
    expect(calls.some((c) => c.includes('era=1950s'))).toBe(true);
    resolveNext(page());

    const activeEraChip = await waitFor(() => getByLabelText('1950s, selected'));
    await fireEvent.press(activeEraChip);

    await waitFor(() => expect(calls.length).toBeGreaterThanOrEqual(2));
    expect(calls[calls.length - 1]).not.toContain('era=1950s');
    resolveNext(page());
    await waitFor(() =>
      expect(router.setParams).toHaveBeenCalledWith(
        expect.objectContaining({ q: 'school', era: '' }),
      ),
    );
  });

  it('offers Archive lenses in browse mode for collection routes and inventions filter', async () => {
    const { transport, calls, resolveNext } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByText, getByTestId } = await render(<SearchScreen runtime={runtime} />);
    await flushMicrotasks(10);
    expect(getByText('Lenses')).toBeTruthy();

    await fireEvent.press(getByTestId('archive-lens-law'));
    expect(router.push).toHaveBeenCalledWith('/law');

    await fireEvent.press(getByTestId('archive-lens-books'));
    expect(router.push).toHaveBeenCalledWith('/books');

    await fireEvent.press(getByTestId('archive-lens-presidents'));
    expect(router.push).toHaveBeenCalledWith('/presidents');

    await fireEvent.press(getByTestId('archive-lens-inventions'));
    await waitFor(() => expect(calls.some((c) => c.includes('kind=invention'))).toBe(true));
    resolveNext(page());
    await flushMicrotasks(10);
  });

  it('filters List results client-side across all 7 unified Archive facets without a dead-end notice', async () => {
    const { transport } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);
    const onShowFilteredMap = jest.fn();
    const onFiltersChange = jest.fn();
    const catalogSource: MapFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'ent_hayti',
          geometry: { type: 'Point', coordinates: [-78.898, 35.992] },
          properties: {
            entityId: 'ent_hayti',
            kind: 'place',
            displayName: 'Hayti Heritage Center',
            precision: 'site',
            statePostalCode: 'NC',
            stateName: 'North Carolina',
            topicIds: ['civil-rights'],
            confidenceTier: 'high',
          },
        },
        {
          type: 'Feature',
          id: 'ent_other',
          geometry: { type: 'Point', coordinates: [-95.37, 29.76] },
          properties: {
            entityId: 'ent_other',
            kind: 'place',
            displayName: 'Houston Landmark',
            precision: 'site',
            statePostalCode: 'TX',
            stateName: 'Texas',
            topicIds: ['education'],
            confidenceTier: 'high',
          },
        },
      ],
    };

    const { getByTestId, getByText, getByLabelText, queryByText } = await render(
      <SearchScreen
        runtime={runtime}
        catalogSource={catalogSource}
        filters={{ state: 'NC', theme: 'civil-rights' }}
        onFiltersChange={onFiltersChange}
        onShowFilteredMap={onShowFilteredMap}
      />,
    );
    await flushMicrotasks(10);

    expect(queryByText('Map filters are active')).toBeNull();
    expect(getByTestId('search-active-filters')).toBeTruthy();
    expect(getByText('Hayti Heritage Center')).toBeTruthy();
    expect(queryByText('Houston Landmark')).toBeNull();

    const headerMapPill = getByTestId('search-show-on-map-pill');
    expect(headerMapPill).toHaveTextContent(/Show on map/);
    const headerMapPillStyle = StyleSheet.flatten(
      typeof headerMapPill.props.style === 'function'
        ? headerMapPill.props.style({ pressed: false })
        : headerMapPill.props.style,
    );
    expect(headerMapPillStyle.minHeight).toBe(30);
    expect(headerMapPillStyle.borderRadius).toBe(radius.full);
    await fireEvent.press(headerMapPill);
    expect(onShowFilteredMap).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByLabelText('Show filtered records on map'));
    expect(onShowFilteredMap).toHaveBeenCalledTimes(2);

    await fireEvent.press(getByText('Clear all'));
    expect(onFiltersChange).toHaveBeenCalledWith({});
  });

  it('supports 1-tap Near me in List view with honest distance badges for sited records and no mileage for city/county', async () => {
    const { transport } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValueOnce({
      status: Location.PermissionStatus.GRANTED,
      granted: true,
      canAskAgain: true,
      expires: 'never',
    });
    jest.mocked(Location.getLastKnownPositionAsync).mockResolvedValueOnce({
      coords: {
        latitude: 35.994,
        longitude: -78.8986,
        altitude: null,
        accuracy: 25,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    });
    jest.mocked(Location.reverseGeocodeAsync).mockResolvedValueOnce([
      {
        city: 'Durham',
        region: 'NC',
        country: 'US',
        isoCountryCode: 'US',
        district: null,
        name: null,
        postalCode: '27701',
        street: null,
        streetNumber: null,
        subregion: null,
        timezone: null,
        formattedAddress: null,
      },
    ]);

    const catalogSource: MapFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'ent_hayti_site',
          geometry: { type: 'Point', coordinates: [-78.902, 35.996] },
          properties: {
            entityId: 'ent_hayti_site',
            kind: 'place',
            displayName: 'Hayti Heritage Center',
            precision: 'site',
            statePostalCode: 'NC',
            stateName: 'North Carolina',
            confidenceTier: 'high',
          },
        },
        {
          type: 'Feature',
          id: 'ent_durham_city',
          geometry: { type: 'Point', coordinates: [-78.899, 35.995] },
          properties: {
            entityId: 'ent_durham_city',
            kind: 'organization',
            displayName: 'Durham Committee on Negro Affairs',
            precision: 'city',
            statePostalCode: 'NC',
            stateName: 'North Carolina',
            confidenceTier: 'medium',
          },
        },
      ],
    };

    const { getByTestId, getAllByTestId, getByText } = await render(
      <SearchScreen runtime={runtime} catalogSource={catalogSource} />,
    );
    await flushMicrotasks(10);

    await fireEvent.press(getByTestId('search-near-me-button'));

    await waitFor(() => expect(getByTestId('search-spatial-bar')).toBeTruthy());
    await waitFor(() => expect(getByText('Nearby · Durham, NC')).toBeTruthy());
    expect(getByText('Hayti Heritage Center')).toBeTruthy();
    expect(getByText('Durham Committee on Negro Affairs')).toBeTruthy();
    expect(getByTestId('search-also-in-place-header')).toBeTruthy();
    expect(getByText('Also on the record in Durham, NC')).toBeTruthy();
    // Only the sited record gets a distance badge, never the city-precision record.
    expect(getAllByTestId('search-result-distance', { includeHiddenElements: true })).toHaveLength(
      1,
    );
  });

  it('keeps Surprise me compact in browse mode without duplicate Saved & recent or 3D Exhibits shelves', async () => {
    const { transport, calls } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByTestId, queryByTestId } = await render(<SearchScreen runtime={runtime} />);
    await flushMicrotasks(10);

    expect(queryByTestId('archive-quick-saved')).toBeNull();
    expect(queryByTestId('archive-quick-exhibits')).toBeNull();
    const surpriseChip = getByTestId('archive-quick-surprise');
    expect(StyleSheet.flatten(surpriseChip.props.style).minHeight).toBe(MIN_TOUCH_TARGET);

    await fireEvent.press(surpriseChip);
    expect(router.push).toHaveBeenCalledWith('/entity/inv_goode_cabinet_bed');
    expect(calls).toEqual([]);
  });

  it('uses height behavior on Android KeyboardAvoidingView', async () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const seenBehaviors: unknown[] = [];
    const origRender = KeyboardAvoidingView.prototype.render;
    const renderSpy = jest
      .spyOn(KeyboardAvoidingView.prototype, 'render')
      .mockImplementation(function (this: KeyboardAvoidingView) {
        seenBehaviors.push(this.props.behavior);
        return origRender.call(this);
      });
    try {
      const { transport } = makeControllableTransport({ cooperative: true });
      const releaseCache = fakeReleaseCache('r1');
      const { runtime } = buildRuntime(transport, releaseCache);

      const { getByTestId } = await render(<SearchScreen runtime={runtime} />);
      await flushMicrotasks(10);

      expect(getByTestId('search-keyboard-avoiding')).toBeTruthy();
      expect(seenBehaviors).toContain('height');
    } finally {
      renderSpy.mockRestore();
      os.restore();
    }
  });
});

describe('SearchScreen — always-visible sort & filter toolbar', () => {
  const datedCatalog: MapFeatureCollection = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        id: 'ent_zora',
        geometry: { type: 'Point', coordinates: [-81.38, 28.62] },
        properties: {
          entityId: 'ent_zora',
          kind: 'place',
          displayName: 'Zora Neale Hurston House',
          precision: 'site',
          statePostalCode: 'FL',
          stateName: 'Florida',
          eraBuckets: ['1950s'],
          confidenceTier: 'medium',
        },
      },
      {
        type: 'Feature',
        id: 'ent_allen',
        geometry: { type: 'Point', coordinates: [-75.15, 39.94] },
        properties: {
          entityId: 'ent_allen',
          kind: 'institution',
          displayName: 'Allen Chapel AME',
          precision: 'site',
          statePostalCode: 'PA',
          stateName: 'Pennsylvania',
          eraBuckets: ['1860s'],
          confidenceTier: 'high',
        },
      },
      {
        type: 'Feature',
        id: 'ent_museum',
        geometry: { type: 'Point', coordinates: [-77.03, 38.89] },
        properties: {
          entityId: 'ent_museum',
          kind: 'institution',
          displayName: 'National Museum of African American History',
          precision: 'site',
          statePostalCode: 'DC',
          stateName: 'District of Columbia',
          eraBuckets: ['2010s'],
          confidenceTier: 'high',
        },
      },
      {
        type: 'Feature',
        id: 'ent_undated',
        geometry: { type: 'Point', coordinates: [-78.9, 35.99] },
        properties: {
          entityId: 'ent_undated',
          kind: 'place',
          displayName: 'Banneker Marker',
          precision: 'site',
          statePostalCode: 'NC',
          stateName: 'North Carolina',
          confidenceTier: 'low',
        },
      },
    ],
  };

  it('shows Sort & Filter bar and Quick Kind bar in browse mode and expands inline filter panel with all facets', async () => {
    const { transport } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByTestId, getByText, queryByTestId, queryByText } = await render(
      <SearchScreen runtime={runtime} catalogSource={datedCatalog} />,
    );
    await flushMicrotasks(10);

    // Always visible in browse mode (no query typed yet).
    expect(getByTestId('search-sort-filter-bar')).toBeTruthy();
    expect(getByTestId('search-quick-kind-bar')).toBeTruthy();
    expect(queryByTestId('search-filters-panel')).toBeNull();

    const toggle = getByTestId('search-filters-toggle');
    const toggleStyle = StyleSheet.flatten(
      typeof toggle.props.style === 'function'
        ? toggle.props.style({ pressed: false })
        : toggle.props.style,
    );
    expect(toggleStyle.minHeight).toBe(34);
    expect(toggleStyle.borderRadius).toBe(radius.full);
    expect(
      (toggleStyle.minHeight as number) + toggle.props.hitSlop.top + toggle.props.hitSlop.bottom,
    ).toBeGreaterThanOrEqual(44);

    const alphaSort = getByTestId('search-sort-alpha');
    const alphaStyle = StyleSheet.flatten(
      typeof alphaSort.props.style === 'function'
        ? alphaSort.props.style({ pressed: false })
        : alphaSort.props.style,
    );
    expect(alphaStyle.minHeight).toBe(34);
    expect(alphaStyle.borderRadius).toBe(radius.full);

    // Open the inline Filters panel and apply Evidence grade (Strong) + State (PA).
    await fireEvent.press(toggle);
    expect(getByTestId('search-filters-panel')).toBeTruthy();
    expect(getByText('Strong')).toBeTruthy();
    expect(getByText('Supported')).toBeTruthy();
    expect(getByText('Partial')).toBeTruthy();

    await fireEvent.press(getByTestId('search-panel-confidence-high'));
    expect(getByTestId('search-filters-badge', { includeHiddenElements: true })).toHaveTextContent(
      '1',
    );
    expect(getByText('Allen Chapel AME')).toBeTruthy();
    expect(getByText('National Museum of African American History')).toBeTruthy();
    expect(queryByText('Zora Neale Hurston House')).toBeNull();
    expect(queryByText('Banneker Marker')).toBeNull();

    await fireEvent.press(getByTestId('search-panel-state-PA'));
    expect(getByTestId('search-filters-badge', { includeHiddenElements: true })).toHaveTextContent(
      '2',
    );
    expect(getByText('Allen Chapel AME')).toBeTruthy();
    expect(queryByText('National Museum of African American History')).toBeNull();
  });

  it('shows catalog records immediately above the fold on initial load and sorts A to Z, Earliest, and Latest', async () => {
    const { transport } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByTestId } = await render(
      <SearchScreen runtime={runtime} catalogSource={datedCatalog} />,
    );
    await flushMicrotasks(10);

    // Records appear immediately on initial load sorted A to Z.
    expect(
      getByTestId('search-results-list').props.data.map(
        (item: { displayName: string }) => item.displayName,
      ),
    ).toEqual([
      'Allen Chapel AME',
      'Banneker Marker',
      'National Museum of African American History',
      'Zora Neale Hurston House',
    ]);

    // A to Z remains sorted alphabetically.
    await fireEvent.press(getByTestId('search-sort-alpha'));
    expect(
      getByTestId('search-results-list').props.data.map(
        (item: { displayName: string }) => item.displayName,
      ),
    ).toEqual([
      'Allen Chapel AME',
      'Banneker Marker',
      'National Museum of African American History',
      'Zora Neale Hurston House',
    ]);

    // Earliest puts 1860s -> 1950s -> 2010s, with undated last.
    await fireEvent.press(getByTestId('search-sort-earliest'));
    expect(
      getByTestId('search-results-list').props.data.map(
        (item: { displayName: string }) => item.displayName,
      ),
    ).toEqual([
      'Allen Chapel AME',
      'Zora Neale Hurston House',
      'National Museum of African American History',
      'Banneker Marker',
    ]);

    // Latest puts 2010s -> 1950s -> 1860s, with undated last.
    await fireEvent.press(getByTestId('search-sort-latest'));
    expect(
      getByTestId('search-results-list').props.data.map(
        (item: { displayName: string }) => item.displayName,
      ),
    ).toEqual([
      'National Museum of African American History',
      'Zora Neale Hurston House',
      'Allen Chapel AME',
      'Banneker Marker',
    ]);
  });

  it('sorts live API search results when Relevance, A to Z, Earliest, or Latest is chosen', async () => {
    const { transport, resolveNext } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    const { getByTestId } = await render(<SearchScreen initialQuery="freedom" runtime={runtime} />);
    await flushMicrotasks(10);
    resolveNext(
      page({
        totalMatched: 3,
        results: [
          {
            id: 'ent_mid',
            kind: 'event',
            displayName: 'Montgomery Bus Boycott',
            matchedOn: 'displayName',
            matchedText: 'Montgomery Bus Boycott',
            summary: '1955 boycott.',
            explanation: 'Matched display name.',
            eraBuckets: ['1950s'],
            notabilityLabels: [],
          },
          {
            id: 'ent_early',
            kind: 'person',
            displayName: 'Harriet Tubman',
            matchedOn: 'displayName',
            matchedText: 'Harriet Tubman',
            summary: 'Abolitionist.',
            explanation: 'Matched display name.',
            eraBuckets: ['1860s'],
            notabilityLabels: [],
          },
          {
            id: 'ent_late',
            kind: 'place',
            displayName: 'Apex Heritage Plaza',
            matchedOn: 'displayName',
            matchedText: 'Apex Heritage Plaza',
            summary: 'Modern landmark.',
            explanation: 'Matched display name.',
            eraBuckets: ['2010s'],
            notabilityLabels: [],
          },
        ],
      }),
    );

    await waitFor(() => expect(getByTestId('search-results-list').props.data).toHaveLength(3));

    // Relevance preserves API order.
    expect(getByTestId('search-sort-relevance').props.accessibilityState.checked).toBe(true);
    expect(
      getByTestId('search-results-list').props.data.map(
        (item: { displayName: string }) => item.displayName,
      ),
    ).toEqual(['Montgomery Bus Boycott', 'Harriet Tubman', 'Apex Heritage Plaza']);

    await fireEvent.press(getByTestId('search-sort-alpha'));
    expect(
      getByTestId('search-results-list').props.data.map(
        (item: { displayName: string }) => item.displayName,
      ),
    ).toEqual(['Apex Heritage Plaza', 'Harriet Tubman', 'Montgomery Bus Boycott']);

    await fireEvent.press(getByTestId('search-sort-earliest'));
    expect(
      getByTestId('search-results-list').props.data.map(
        (item: { displayName: string }) => item.displayName,
      ),
    ).toEqual(['Harriet Tubman', 'Montgomery Bus Boycott', 'Apex Heritage Plaza']);

    await fireEvent.press(getByTestId('search-sort-latest'));
    expect(
      getByTestId('search-results-list').props.data.map(
        (item: { displayName: string }) => item.displayName,
      ),
    ).toEqual(['Apex Heritage Plaza', 'Montgomery Bus Boycott', 'Harriet Tubman']);
  });

  it('auto-selects Nearest when a spatial anchor is active and supports switching back from A to Z', async () => {
    const { transport } = makeControllableTransport({ cooperative: true });
    const releaseCache = fakeReleaseCache('r1');
    const { runtime } = buildRuntime(transport, releaseCache);

    jest.mocked(Location.requestForegroundPermissionsAsync).mockResolvedValueOnce({
      status: Location.PermissionStatus.GRANTED,
      granted: true,
      canAskAgain: true,
      expires: 'never',
    });
    jest.mocked(Location.getLastKnownPositionAsync).mockResolvedValueOnce({
      coords: {
        latitude: 35.994,
        longitude: -78.8986,
        altitude: null,
        accuracy: 25,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
      },
      timestamp: Date.now(),
    });
    jest.mocked(Location.reverseGeocodeAsync).mockResolvedValueOnce([
      {
        city: 'Durham',
        region: 'NC',
        country: 'US',
        isoCountryCode: 'US',
        district: null,
        name: null,
        postalCode: '27701',
        street: null,
        streetNumber: null,
        subregion: null,
        timezone: null,
        formattedAddress: null,
      },
    ]);

    const nearbyCatalog: MapFeatureCollection = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: 'ent_close',
          geometry: { type: 'Point', coordinates: [-78.899, 35.9942] },
          properties: {
            entityId: 'ent_close',
            kind: 'place',
            displayName: 'Zebra Site Closest',
            precision: 'site',
            statePostalCode: 'NC',
            stateName: 'North Carolina',
          },
        },
        {
          type: 'Feature',
          id: 'ent_farther',
          geometry: { type: 'Point', coordinates: [-78.92, 36.01] },
          properties: {
            entityId: 'ent_farther',
            kind: 'place',
            displayName: 'Alpha Site Farther',
            precision: 'site',
            statePostalCode: 'NC',
            stateName: 'North Carolina',
          },
        },
      ],
    };

    const { getByTestId, queryByTestId } = await render(
      <SearchScreen runtime={runtime} catalogSource={nearbyCatalog} />,
    );
    await flushMicrotasks(10);

    expect(queryByTestId('search-sort-nearest')).toBeNull();

    await fireEvent.press(getByTestId('search-near-me-button'));
    await waitFor(() => expect(getByTestId('search-sort-nearest')).toBeTruthy());
    expect(getByTestId('search-sort-nearest').props.accessibilityState.checked).toBe(true);
    expect(
      getByTestId('search-results-list').props.data.map(
        (item: { displayName: string }) => item.displayName,
      ),
    ).toEqual(['Zebra Site Closest', 'Alpha Site Farther']);

    await fireEvent.press(getByTestId('search-sort-alpha'));
    expect(
      getByTestId('search-results-list').props.data.map(
        (item: { displayName: string }) => item.displayName,
      ),
    ).toEqual(['Alpha Site Farther', 'Zebra Site Closest']);

    await fireEvent.press(getByTestId('search-sort-nearest'));
    expect(
      getByTestId('search-results-list').props.data.map(
        (item: { displayName: string }) => item.displayName,
      ),
    ).toEqual(['Zebra Site Closest', 'Alpha Site Farther']);
  });
});

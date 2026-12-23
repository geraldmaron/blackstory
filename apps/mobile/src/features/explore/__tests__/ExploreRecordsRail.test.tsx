/**
 * Tests for v6 Explore records rail — hairline rows, copper selection rule plus a
 * non-color checkmark mark, fact strips. BottomSheetFlatList is mocked as a
 * passthrough FlatList host for RNTL.
 */
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { themeColors } from '@/ui';

jest.mock('@gorhom/bottom-sheet', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { FlatList, View } = require('react-native');
  return {
    BottomSheetFlatList: (props: Record<string, unknown>) => {
      const { ListHeaderComponent, ListEmptyComponent, ...rest } = props;
      const header =
        typeof ListHeaderComponent === 'function' ? ListHeaderComponent() : ListHeaderComponent;
      const data = rest.data as unknown[] | undefined;
      const empty =
        (!data || data.length === 0) && ListEmptyComponent
          ? typeof ListEmptyComponent === 'function'
            ? ListEmptyComponent()
            : ListEmptyComponent
          : null;
      return React.createElement(
        View,
        null,
        header ?? null,
        empty ?? null,
        React.createElement(FlatList, rest),
      );
    },
  };
});

// eslint-disable-next-line import/first
import { ExploreRecordsRail } from '../ExploreRecordsRail';
// eslint-disable-next-line import/first
import type { ExploreFeature } from '@/features/explore/explore-feature';
// eslint-disable-next-line import/first
import { resetTestWindowSize, setTestWindowSize } from '@/ui/layout/testing';

function feature(entityId: string, label: string): ExploreFeature {
  return {
    type: 'Feature',
    id: entityId,
    entityId,
    label,
    kind: 'place',
    coordinates: [-77.03, 38.9],
    properties: {
      entityId,
      kind: 'place',
      displayName: label,
      precision: 'city',
      stateName: 'District of Columbia',
      eraBuckets: ['1900s'],
      evidenceCount: 2,
      confidenceTier: 'high',
      kindFamily: 'places',
    },
  };
}

describe('ExploreRecordsRail', () => {
  it('renders peek invite and hairline rows with fact strips', async () => {
    const { getByLabelText, getByTestId, getByText } = await render(
      <ExploreRecordsRail
        features={[feature('ent_a', 'Howard Theatre')]}
        onSelect={() => undefined}
      />,
    );
    expect(getByTestId('explore-records-rail')).toBeTruthy();
    expect(getByText(/History, pinned to/)).toBeTruthy();
    expect(getByLabelText(/Nearby, 1 pinned/)).toBeTruthy();
    expect(getByLabelText(/Howard Theatre/)).toBeTruthy();
  });

  it('keeps the dual release count in the header a11y label but not as visible duplicate text', async () => {
    const { getByLabelText, getByText, queryByText } = await render(
      <ExploreRecordsRail
        features={[feature('ent_a', 'Howard Theatre')]}
        scopeLabel="Nearby"
        releaseCount={1365}
        onSelect={() => undefined}
      />,
    );
    // Screen readers still hear the full count on the header…
    expect(getByLabelText('Nearby, 1 nearby, 1,365 in release')).toBeTruthy();
    // …but the visible invite is place-forward (count lives in the floating mast).
    expect(getByText(/History, pinned to/)).toBeTruthy();
    expect(queryByText('1 · 1,365 in release')).toBeNull();
  });

  it('calls onSelect when a row is pressed', async () => {
    const onSelect = jest.fn();
    const { getByLabelText } = await render(
      <ExploreRecordsRail features={[feature('ent_a', 'Howard Theatre')]} onSelect={onSelect} />,
    );
    fireEvent.press(getByLabelText(/Howard Theatre/));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ entityId: 'ent_a' }));
  });

  it('shows empty state when no features match', async () => {
    const { getByTestId, getByText } = await render(
      <ExploreRecordsRail features={[]} onSelect={() => undefined} />,
    );
    expect(getByTestId('explore-records-empty')).toBeTruthy();
    expect(getByText('No places nearby')).toBeTruthy();
  });

  it('marks the selected row with a non-color checkmark, not the copper rule alone', async () => {
    const { getByLabelText, queryByTestId } = await render(
      <ExploreRecordsRail
        features={[feature('ent_a', 'Howard Theatre')]}
        selectedId="ent_a"
        onSelect={() => undefined}
      />,
    );
    // A shape/presence cue survives even if the reader cannot distinguish the copper rule by hue.
    // The mark is decorative (accessibilityElementsHidden), so it must be looked up explicitly
    // including hidden elements — the row's own accessibilityState/Label carry the a11y signal.
    expect(
      queryByTestId('explore-record-selected-mark', { includeHiddenElements: true }),
    ).toBeTruthy();
    const row = getByLabelText(/Howard Theatre/);
    expect(row.props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(row.props.accessibilityLabel).toMatch(/Selected\. 1 of 1$/);
  });

  it('marks the list container and says where each row sits, since neither screen reader does', async () => {
    const { getByTestId, getByLabelText } = await render(
      <ExploreRecordsRail
        features={[feature('ent_a', 'Howard Theatre'), feature('ent_b', 'Lincoln Theatre')]}
        onSelect={() => undefined}
      />,
    );
    expect(getByTestId('explore-records-rail').props.accessibilityRole).toBe('list');
    expect(getByLabelText(/Howard Theatre/).props.accessibilityLabel).toMatch(/1 of 2$/);
    expect(getByLabelText(/Lincoln Theatre/).props.accessibilityLabel).toMatch(/2 of 2$/);
  });

  it('does not show the selection checkmark on an unselected row', async () => {
    const { getByLabelText, queryByTestId } = await render(
      <ExploreRecordsRail
        features={[feature('ent_a', 'Howard Theatre')]}
        onSelect={() => undefined}
      />,
    );
    expect(
      queryByTestId('explore-record-selected-mark', { includeHiddenElements: true }),
    ).toBeNull();
    const row = getByLabelText(/Howard Theatre/);
    expect(row.props.accessibilityState).toEqual(expect.objectContaining({ selected: false }));
  });

  it('shows the live place count and pull-up invite alongside Full map and wires both controls', async () => {
    const onExpandSheet = jest.fn();
    const onExpandMap = jest.fn();
    const { getByLabelText, getByTestId, getByText } = await render(
      <ExploreRecordsRail
        features={[feature('ent_a', 'Howard Theatre'), feature('ent_b', 'Lincoln Theatre')]}
        onSelect={() => undefined}
        onExpandSheet={onExpandSheet}
        onExpandMap={onExpandMap}
      />,
    );

    expect(getByText(/History, pinned to/)).toBeTruthy();
    expect(getByText(/2 places of Black American history/)).toBeTruthy();
    expect(getByTestId('explore-map-expand')).toBeTruthy();

    await fireEvent.press(getByLabelText('Pull up for places'));
    expect(onExpandSheet).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('explore-map-expand'));
    expect(onExpandMap).toHaveBeenCalledTimes(1);
  });

  it('shows Nearby with mileage pills for sited records and Also on the record in [Place] with no mileage for city/county', async () => {
    const sited = feature('ent_site', 'Hayti Heritage Center');
    const city = feature('ent_city', 'Durham Civic Record');
    const { getByText, getByTestId, getAllByTestId, getByLabelText } = await render(
      <ExploreRecordsRail
        features={[sited, city]}
        spatialAnchor={{
          lat: 35.994,
          lng: -78.8986,
          label: 'Durham, NC',
          kind: 'device',
          city: 'Durham',
          statePostalCode: 'NC',
        }}
        distanceByEntityId={new Map([['ent_site', '0.4 mi']])}
        distanceA11yByEntityId={new Map([['ent_site', '0.4 miles away']])}
        alsoInPlaceStartIndex={1}
        alsoInPlaceHeading="Also on the record in Durham, NC"
        onSelect={() => undefined}
      />,
    );

    expect(getByText('Nearby · Durham, NC')).toBeTruthy();
    expect(getByTestId('explore-also-in-place-header')).toBeTruthy();
    expect(getByText('Also on the record in Durham, NC')).toBeTruthy();
    // Only the sited record gets a distance pill.
    const pills = getAllByTestId('explore-record-distance', { includeHiddenElements: true });
    expect(pills).toHaveLength(1);
    expect(pills[0]).toHaveTextContent('0.4 mi');
    expect(getByLabelText(/Hayti Heritage Center/).props.accessibilityLabel).toContain(
      '0.4 miles away',
    );
    expect(getByLabelText(/Durham Civic Record/).props.accessibilityLabel).not.toContain('miles');
    const pillStyle = StyleSheet.flatten(pills[0]!.props.style);
    expect(pillStyle.borderColor).toBe(themeColors.light.accent);
    expect(pillStyle.backgroundColor).toBe(themeColors.light.surfaceRaised);
  });

  it('frames row kind emblems in a 34x34 warm tinted tile and shows quiet inline evidence without bars', async () => {
    const { getAllByTestId, getByText, queryByLabelText } = await render(
      <ExploreRecordsRail
        features={[feature('ent_a', 'Howard Theatre'), feature('ent_b', 'Lincoln Theatre')]}
        selectedId="ent_a"
        onSelect={() => undefined}
      />,
    );
    const tiles = getAllByTestId('explore-record-kind-tile', { includeHiddenElements: true });
    expect(tiles).toHaveLength(2);
    const selectedStyle = StyleSheet.flatten(tiles[0]!.props.style);
    const unselectedStyle = StyleSheet.flatten(tiles[1]!.props.style);
    expect(selectedStyle.width).toBe(34);
    expect(selectedStyle.height).toBe(34);
    expect(selectedStyle.borderColor).toBe(themeColors.light.accent);
    expect(selectedStyle.borderWidth).toBe(1);
    expect(selectedStyle.backgroundColor).toBe(themeColors.light.surfaceRaised);
    expect(unselectedStyle.borderColor).toBe(themeColors.light.border);
    expect(unselectedStyle.borderWidth).toBe(1);
    expect(unselectedStyle.backgroundColor).toBe(themeColors.light.surfaceRaised);

    const evidenceLines = getAllByTestId('explore-record-evidence-line', {
      includeHiddenElements: true,
    });
    expect(evidenceLines).toHaveLength(2);
    expect(evidenceLines[0]).toHaveTextContent(/Well evidenced · 2 sources/);
    expect(getByText('Howard Theatre')).toBeTruthy();
    expect(queryByLabelText(/^Evidence:/)).toBeNull();
  });
});

describe('ExploreRecordsRail — row titles at accessibility text sizes', () => {
  afterEach(resetTestWindowSize);

  it('keeps one line at ordinary text sizes', async () => {
    setTestWindowSize({ width: 402, height: 874, fontScale: 1 });
    const { getByText } = await render(
      <ExploreRecordsRail
        features={[feature('ent_a', '100 Block North Greenwood Avenue')]}
        onSelect={() => undefined}
      />,
    );
    expect(getByText('100 Block North Greenwood Avenue').props.numberOfLines).toBe(1);
  });

  it('lets the title wrap once one line stops holding a recognizable name', async () => {
    // iOS accessibility-extra-extra-extra-large. At this size a title in the 300-400pt side
    // rail had room for about four characters, so "100 Block North Greenwood Avenue", "10th
    // U.S. Cavalry" and "1967 Detroit riot" all rendered as four characters and an ellipsis.
    setTestWindowSize({ width: 834, height: 1194, fontScale: 3.1 });
    const { getByText } = await render(
      <ExploreRecordsRail
        features={[feature('ent_a', '100 Block North Greenwood Avenue')]}
        onSelect={() => undefined}
      />,
    );
    expect(getByText('100 Block North Greenwood Avenue').props.numberOfLines).toBe(3);
  });

  it('still composes the whole name into the row label, at every size', async () => {
    setTestWindowSize({ width: 402, height: 874, fontScale: 3.1 });
    const { getByLabelText } = await render(
      <ExploreRecordsRail
        features={[feature('ent_a', '100 Block North Greenwood Avenue')]}
        onSelect={() => undefined}
      />,
    );
    // The screen reader was never affected by the clamp, which is why this was easy to miss:
    // it is a sighted-large-type bug.
    expect(getByLabelText(/100 Block North Greenwood Avenue/)).toBeTruthy();
  });
});

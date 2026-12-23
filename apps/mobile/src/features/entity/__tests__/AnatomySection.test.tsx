/**
 * The record at a glance (facts) and the record's map exhibit with its maps hand-off.
 */
import * as Haptics from 'expo-haptics';
import * as ReactNative from 'react-native';
import { Linking, StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { space, themeColors } from '@/ui/tokens';
import {
  AnatomySection,
  RecordMapSection,
  anatomyFactLabelColumnWidth,
  anatomyFactRowStyle,
} from '../sections/AnatomySection';
import { normalizeEntity } from '../normalize';
import { fullEntityFixture, minimalEntityFixture } from '../testFixtures';

describe('AnatomySection', () => {
  it('keeps each anatomy fact on one horizontal row', async () => {
    expect(anatomyFactRowStyle.flexWrap).toBe('nowrap');
    expect(anatomyFactRowStyle.flexDirection).toBe('row');
    expect(anatomyFactLabelColumnWidth).toBeGreaterThan(0);

    const entity = normalizeEntity(fullEntityFixture('place'))!;
    const { getByTestId } = await render(<AnatomySection entity={entity} />);
    for (const key of ['kind', 'where', 'era', 'evidence'] as const) {
      expect(getByTestId(`entity-anatomy-fact-${key}`)).toBeTruthy();
      expect(getByTestId(`entity-anatomy-fact-label-${key}`)).toBeTruthy();
    }
  });

  it('renders four labeled facts, with no section counter', async () => {
    const entity = normalizeEntity(fullEntityFixture('place'))!;
    const { getByTestId, getByText, queryByText } = await render(
      <AnatomySection entity={entity} />,
    );
    expect(getByTestId('entity-anatomy-section')).toBeTruthy();
    expect(getByText('Record at a glance')).toBeTruthy();
    expect(queryByText(/^\d\d\s*·/)).toBeNull();
    expect(getByText('Kind')).toBeTruthy();
    expect(getByText('Where')).toBeTruthy();
    expect(getByText('Era')).toBeTruthy();
    expect(getByText('Evidence')).toBeTruthy();
    expect(getByText('Place')).toBeTruthy();
    expect(getByText('Reconstruction')).toBeTruthy();
    // One citation source across both claims: uncorroborated, so grade B, not A.
    expect(getByText(/Partly evidenced · 2 sources/)).toBeTruthy();
  });

  it('shows Place not pinned when geo is absent', async () => {
    const entity = normalizeEntity(minimalEntityFixture('place'))!;
    const map = await render(<RecordMapSection entity={entity} />);
    expect(map.getByTestId('record-place-empty')).toBeTruthy();
    expect(map.getByText('Place not pinned')).toBeTruthy();
    const facts = await render(<AnatomySection entity={entity} />);
    expect(facts.getByText('Undated')).toBeTruthy();
  });

  it('renders long where values without line clamp', async () => {
    const base = normalizeEntity(fullEntityFixture('place'))!;
    const entity = {
      ...base,
      jurisdictionLabel:
        'Carroll County, Tennessee (community-level; exact site pending geo review)',
    };
    const { getByText } = await render(<AnatomySection entity={entity} />);
    expect(
      getByText('Carroll County, Tennessee (community-level; exact site pending geo review)'),
    ).toBeTruthy();
  });

  it('offers Open in maps and View on national map when geo exists', async () => {
    const onBackToMap = jest.fn();
    const entity = normalizeEntity(fullEntityFixture('place'))!;
    const { getAllByLabelText, getByLabelText } = await render(
      <RecordMapSection entity={entity} onBackToMap={onBackToMap} />,
    );
    expect(getAllByLabelText(/Open Historic Dunbar neighborhood in Maps/).length).toBeGreaterThan(
      0,
    );
    fireEvent.press(getByLabelText(/View Full Fixture Record \(place\) on the national map/));
    expect(onBackToMap).toHaveBeenCalledTimes(1);
  });

  it('frames the map as an exhibit on ink, labeled with its stored precision', async () => {
    const entity = normalizeEntity(fullEntityFixture('place'))!;
    const { getByTestId } = await render(<RecordMapSection entity={entity} />);
    expect(getByTestId('exhibit-label').props.children).toMatch(/^Map · \w+ precision$/);
  });

  it('pairs the mapped exhibit with the compact precision plate and omits it when unpinned', async () => {
    const pinned = normalizeEntity(fullEntityFixture('place'))!;
    const pinnedRender = await render(<RecordMapSection entity={pinned} />);
    expect(pinnedRender.getByTestId('record-precision-plate')).toBeTruthy();
    expect(
      pinnedRender.getByText('The ring identifies an area. Its center does not locate a building.'),
    ).toBeTruthy();

    const unpinned = normalizeEntity(minimalEntityFixture('place'))!;
    const unpinnedRender = await render(<RecordMapSection entity={unpinned} />);
    expect(unpinnedRender.queryByTestId('record-precision-plate')).toBeNull();
  });

  it('offers Walking directions on sited records and opens walking URI with light haptic', async () => {
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(true as never);
    const entity = normalizeEntity(fullEntityFixture('place'))!; // neighborhood precision
    const { getByTestId } = await render(<RecordMapSection entity={entity} />);

    const walkButton = getByTestId('entity-walk-directions-button');
    expect(walkButton).toBeTruthy();

    await fireEvent.press(walkButton);
    expect(Haptics.impactAsync).toHaveBeenCalledWith(Haptics.ImpactFeedbackStyle.Light);
    expect(openUrlSpy).toHaveBeenCalledWith(
      'https://maps.apple.com/?daddr=33.749,-84.388&dirflg=w',
    );
    openUrlSpy.mockRestore();
  });

  it('never offers Walking directions on city-centroid or unpinned records (P-03)', async () => {
    const cityEntity = normalizeEntity({
      ...fullEntityFixture('place'),
      locationPrecision: 'city',
    })!;
    const cityRender = await render(<RecordMapSection entity={cityEntity} />);
    expect(cityRender.queryByTestId('entity-walk-directions-button')).toBeNull();

    const unpinnedEntity = normalizeEntity(minimalEntityFixture('place'))!;
    const unpinnedRender = await render(<RecordMapSection entity={unpinnedEntity} />);
    expect(unpinnedRender.queryByTestId('entity-walk-directions-button')).toBeNull();
  });

  it('places map attribution in the top-right corner of the plate so bottom-left stays clear', async () => {
    const entity = normalizeEntity(fullEntityFixture('place'))!;
    const { getByTestId } = await render(<RecordMapSection entity={entity} />);
    const attributionStyle = StyleSheet.flatten(getByTestId('map-attribution').props.style);
    expect(attributionStyle.top).toBe(space['1']);
    expect(attributionStyle.right).toBe(space['1']);
    expect(attributionStyle.bottom).toBe('auto');
    expect(attributionStyle.left).toBe('auto');
  });

  it('styles the precision plate cleanly for dark mode without a light cream image box', async () => {
    const schemeSpy = jest.spyOn(ReactNative, 'useColorScheme').mockReturnValue('dark');
    try {
      const entity = normalizeEntity(fullEntityFixture('place'))!;
      const { getByTestId, getByText } = await render(<RecordMapSection entity={entity} />);
      const plate = getByTestId('record-precision-plate');
      const plateStyle = StyleSheet.flatten(plate.props.style);
      expect(plateStyle.backgroundColor).toBe(themeColors.dark.surface);
      expect(plateStyle.borderColor).toBe(themeColors.dark.border);
      expect(
        getByText('The ring identifies an area. Its center does not locate a building.'),
      ).toBeTruthy();
    } finally {
      schemeSpy.mockRestore();
    }
  });
});

describe('AnatomySection evidence', () => {
  it('draws the shared meter beside the grade in words', async () => {
    const entity = normalizeEntity(fullEntityFixture('place'))!;
    const { getByTestId, getByText } = await render(<AnatomySection entity={entity} />);
    expect(
      getByTestId('entity-anatomy-evidence-meter', { includeHiddenElements: true }),
    ).toBeTruthy();
    // The row's own value carries the grade; the meter beside it must not repeat the letter.
    expect(getByText(/^(Well|Partly|Thinly) evidenced · \d+ sources?$|^Not graded$/)).toBeTruthy();
  });
});

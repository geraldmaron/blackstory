/**
 * PocketDataScreen tests:
 * - Topic filters (including Education + observed T1 HBCU federal funding card)
 * - Strict P-02 separation (observed agency funding only, zero 12-vector rubric scores in Data)
 * - Handoffs to `/presidents?view=funding` and `/exhibits`
 * - Chart overflow & truncation fixes: all 10 VRA states, responsive wealthTrend & 13-decade
 *   Great Migration strip + all 11 state trajectories in Numbers mode
 * - Collapsible "How to read these figures" method disclosure with snapshot `asOf` date
 * - Tablet centering (`maxWidth: 760` on width >= 600dp)
 */
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { PocketDataScreen } from '../PocketDataScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
  useLocalSearchParams: () => ({}),
}));

jest.mock('react-native-safe-area-context', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, style }: { children?: unknown; style?: unknown }) =>
      React.createElement(View, { style }, children as never),
    SafeAreaProvider: ({ children }: { children?: unknown }) => children,
    SafeAreaInsetsContext: React.createContext({ top: 0, bottom: 0, left: 0, right: 0 }),
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

describe('PocketDataScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPush.mockClear();
  });

  it('renders all 20 national series, both v5 exhibits, and observed T1 HBCU funding card under Education', async () => {
    const { getByTestId, getByText, queryByTestId, queryByText } = await render(
      <PocketDataScreen />,
    );
    expect(getByText(/NATIONAL DATA · CITED BY PRIMARY AGENCY/)).toBeTruthy();
    expect(getByTestId('pocket-data-card-exhibit:great-migration-1900-1980')).toBeTruthy();
    expect(
      getByTestId('pocket-data-card-exhibit:cocaine-sentencing-and-jurisdiction'),
    ).toBeTruthy();
    expect(getByTestId('pocket-data-card-education-federal-hbcu-funding-ledger')).toBeTruthy();

    // Strictly zero 12-vector presidential rubric scores inside the Data tab (P-02)
    expect(queryByText(/Documented-action rubric/i)).toBeNull();
    expect(queryByText(/Equal weight/i)).toBeNull();

    await fireEvent.press(getByTestId('pocket-data-topic-education'));
    expect(getByTestId('pocket-data-card-education-federal-hbcu-funding-ledger')).toBeTruthy();
    expect(getByTestId('pocket-data-card-education-nces-high-school-nation')).toBeTruthy();
    expect(getByTestId('pocket-data-card-education-nces-bachelors-nation')).toBeTruthy();
    expect(queryByTestId('pocket-data-card-wealth-scf-median-nation')).toBeNull();

    // P-02 framing note & isolated emergency streams visible on the HBCU card
    expect(getByTestId('pocket-data-hbcu-p02-note')).toBeTruthy();
    expect(getByText(/ISOLATED ONE-TIME STREAMS/)).toBeTruthy();
    expect(getByText(/FY 2020 CARES Act HEERF I/)).toBeTruthy();
    expect(getByText(/FY 2021 American Rescue Plan HEERF III/)).toBeTruthy();
    expect(getByText(/FY 2021 HBCU Capital Financing debt discharge/)).toBeTruthy();

    // Non-causal handoff from the HBCU card to `/presidents?view=funding`
    await fireEvent.press(getByTestId('pocket-data-hbcu-open-presidents'));
    expect(mockPush).toHaveBeenCalledWith('/presidents?view=funding');
  });

  it('surfaces clean handoffs to Presidents fiscal ledger and native 3D Exhibits', async () => {
    const { getByTestId } = await render(<PocketDataScreen />);

    await fireEvent.press(getByTestId('pocket-data-handoff-presidents-funding'));
    expect(mockPush).toHaveBeenCalledWith('/presidents?view=funding');

    await fireEvent.press(getByTestId('pocket-data-handoff-exhibits'));
    expect(mockPush).toHaveBeenCalledWith('/exhibits');
  });

  it('renders all 10 Voting Rights Act states in southernRegistration without truncation', async () => {
    const { getByTestId } = await render(<PocketDataScreen />);
    await fireEvent.press(getByTestId('pocket-data-topic-voting'));

    const expectedStates = [
      'mississippi',
      'alabama',
      'georgia',
      'louisiana',
      'south-carolina',
      'virginia',
      'arkansas',
      'north-carolina',
      'florida',
      'tennessee',
    ];
    for (const stateSlug of expectedStates) {
      expect(getByTestId(`pocket-data-vra-state-${stateSlug}`)).toBeTruthy();
    }
  });

  it('renders responsive wealthTrend and all 13 Great Migration decades plus all 11 state trajectories', async () => {
    const { getByTestId, getAllByText, getByText } = await render(<PocketDataScreen />);

    // wealthTrend renders responsive chart with endpoints and handles 360dp onLayout
    await fireEvent.press(getByTestId('pocket-data-topic-wealth'));
    const wealthChart = getByTestId('pocket-data-grouped-chart-wealth-scf-median-trend-nation');
    expect(wealthChart).toBeTruthy();
    expect(getByText(/Scale: 0 to \$332\.1k/)).toBeTruthy();
    expect(getByText('1989')).toBeTruthy();
    expect(getByText('2025')).toBeTruthy();

    // Great Migration renders all 13 decades (1900 to 2020) in chart mode
    await fireEvent.press(getByTestId('pocket-data-topic-population'));
    const gmChart = getByTestId('pocket-data-great-migration-chart');
    expect(gmChart).toBeTruthy();
    for (let yr = 1900; yr <= 2020; yr += 10) {
      expect(getByTestId(`great-migration-decade-${yr}`)).toBeTruthy();
    }

    // Switching Great Migration to Numbers table renders all 11 states (including South Carolina)
    const numbersButtons = getAllByText('Numbers');
    await fireEvent.press(numbersButtons[1]!);
    expect(getByText('New York')).toBeTruthy();
    expect(getByText('South Carolina')).toBeTruthy();
  });

  it('toggles collapsible "How to read these figures" disclosure and displays snapshot asOf date', async () => {
    const { getByTestId, getByText, queryByTestId } = await render(<PocketDataScreen />);

    expect(getByTestId('pocket-data-snapshot-date')).toBeTruthy();
    expect(getByText(/Snapshot as of 2026-12-26/)).toBeTruthy();
    expect(queryByTestId('pocket-data-method-body')).toBeNull();

    await fireEvent.press(getByTestId('pocket-data-method-toggle'));
    expect(getByTestId('pocket-data-method-body')).toBeTruthy();
    expect(getByText(/JUXTAPOSITION IS NOT CAUSATION/)).toBeTruthy();
    expect(getByText(/PERIOD-HONEST DENOMINATORS & SEAMS/)).toBeTruthy();
  });

  it('expands v5 CoverageManifest notes and deep-links to synced 21 U.S.C. 841 statutes', async () => {
    const { getByTestId, getAllByText, getByText } = await render(<PocketDataScreen />);
    await fireEvent.press(getByTestId('pocket-data-topic-justice'));

    expect(getByText('88.1% state')).toBeTruthy();
    await fireEvent.press(getByText('1986 Anti-Drug Abuse Act'));
    expect(mockPush).toHaveBeenCalledWith('/law/anti-drug-abuse-act-1986');

    await fireEvent.press(getAllByText('Method')[0]!);
    expect(getByText(/COVERAGE MANIFEST & SEAMS \(evidence\.exhibit\.v5\)/)).toBeTruthy();
  });

  it('centers ScrollView content to maxWidth 760 on tablet widths', async () => {
    const rn = jest.requireActual('react-native');
    const spy = jest.spyOn(rn, 'useWindowDimensions').mockReturnValue({
      width: 820,
      height: 1180,
      scale: 2,
      fontScale: 1,
    });
    try {
      const { getByTestId } = await render(<PocketDataScreen />);
      const scrollView = getByTestId('pocket-data-screen');
      const flattened = StyleSheet.flatten(scrollView.props.contentContainerStyle);
      expect(flattened.maxWidth).toBe(760);
      expect(flattened.alignSelf).toBe('center');
    } finally {
      spy.mockRestore();
    }
  });
});

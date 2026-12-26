/**
 * PocketDataScreen tests: topic filters (including Education), v5 relational evidence exhibits,
 * Numbers table toggle, CoverageManifest method drawer, and deep links to synced `/law` statutes.
 */
import { fireEvent, render } from '@testing-library/react-native';

import { PocketDataScreen } from '../PocketDataScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

jest.mock('react-native-safe-area-context', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    SafeAreaView: ({ children, style }: { children?: unknown; style?: unknown }) =>
      React.createElement(View, { style }, children as never),
    SafeAreaProvider: ({ children }: { children?: unknown }) => children,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

describe('PocketDataScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPush.mockClear();
  });

  it('renders all 20 national series plus both v5 relational exhibits and filters by Education', async () => {
    const { getByTestId, getByText, queryByTestId } = await render(<PocketDataScreen />);
    expect(getByText(/20 SERIES · 2 V5 EXHIBITS/)).toBeTruthy();
    expect(getByTestId('pocket-data-card-exhibit:great-migration-1900-1980')).toBeTruthy();
    expect(
      getByTestId('pocket-data-card-exhibit:cocaine-sentencing-and-jurisdiction'),
    ).toBeTruthy();

    await fireEvent.press(getByTestId('pocket-data-topic-education'));
    expect(getByTestId('pocket-data-card-education-nces-high-school-nation')).toBeTruthy();
    expect(getByTestId('pocket-data-card-education-nces-bachelors-nation')).toBeTruthy();
    expect(queryByTestId('pocket-data-card-wealth-scf-median-nation')).toBeNull();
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
});

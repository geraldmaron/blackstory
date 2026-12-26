import { fireEvent, render } from '@testing-library/react-native';

import { HandbookScreen } from './HandbookScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: (...args: unknown[]) => mockPush(...args) },
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(async () => true),
}));

jest.mock('@/features/explore', () => ({
  useExploreMapSource: () => ({
    source: { type: 'FeatureCollection', features: [] },
    loadState: { kind: 'ready' },
    usingDemo: false,
    retry: jest.fn(),
  }),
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

describe('HandbookScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('renders swipeable Did you know deck with receipts, exercises, and discussion briefs', async () => {
    const { getAllByTestId, getByTestId, queryByTestId } = await render(<HandbookScreen />);

    expect(getAllByTestId('handbook-fact-card').length).toBeGreaterThan(0);
    expect(getAllByTestId('handbook-fact-receipt').length).toBeGreaterThan(0);
    expect(getByTestId('handbook-exercises-section')).toBeTruthy();
    expect(getByTestId('handbook-briefs-section')).toBeTruthy();

    // Timeline check reveals year and receipt upon selection (zero score/streak chrome)
    expect(queryByTestId('handbook-timeline-reveal')).toBeNull();
    await fireEvent.press(getByTestId('handbook-timeline-option-A'));
    expect(getByTestId('handbook-timeline-reveal')).toBeTruthy();

    // Switch to Check the Record mode and reveal the sourced archive receipt
    await fireEvent.press(getByTestId('handbook-mode-record'));
    expect(queryByTestId('handbook-record-reveal')).toBeNull();
    await fireEvent.press(getByTestId('handbook-record-reveal-btn'));
    expect(getByTestId('handbook-record-reveal')).toBeTruthy();
  });
});

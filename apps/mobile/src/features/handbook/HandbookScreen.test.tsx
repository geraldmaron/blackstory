import { StyleSheet } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { cleanup, fireEvent, render } from '@testing-library/react-native';

import {
  createLayoutTestWrapper,
  resetTestWindowSize,
  setTestWindowSize,
} from '@/ui/layout/testing';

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
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    SafeAreaView: ({ children, style }: { children?: unknown; style?: unknown }) =>
      React.createElement(View, { style }, children as never),
    SafeAreaProvider: ({ children }: { children?: unknown }) => children,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

const wrapper = createLayoutTestWrapper();

describe('HandbookScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    (Clipboard.setStringAsync as jest.Mock).mockClear();
  });

  afterEach(() => {
    cleanup();
    resetTestWindowSize();
  });

  it('renders swipeable Did you know deck with receipts, exercises, and discussion briefs', async () => {
    const { getAllByTestId, getByTestId, queryByTestId } = await render(<HandbookScreen />, {
      wrapper,
    });

    expect(getAllByTestId('handbook-fact-card').length).toBeGreaterThan(0);
    expect(getAllByTestId('handbook-fact-receipt').length).toBeGreaterThan(0);
    expect(getByTestId('handbook-exercises-section')).toBeTruthy();
    expect(getByTestId('handbook-briefs-section')).toBeTruthy();

    // Defaults to Ask & check (record) mode; switch to Timeline to verify date check reveal
    await fireEvent.press(getByTestId('handbook-mode-timeline'));
    expect(queryByTestId('handbook-timeline-reveal')).toBeNull();
    await fireEvent.press(getByTestId('handbook-timeline-option-A'));
    expect(getByTestId('handbook-timeline-reveal')).toBeTruthy();

    // Switch to Check the Record mode, filter by topic, reveal verdict + limits, and copy receipt
    await fireEvent.press(getByTestId('handbook-mode-record'));
    expect(getByTestId('handbook-topic-rail')).toBeTruthy();
    await fireEvent.press(getByTestId('handbook-topic-education'));

    expect(queryByTestId('handbook-record-reveal')).toBeNull();
    expect(getByTestId('handbook-record-stance')).toBeTruthy();
    await fireEvent.press(getByTestId('handbook-record-reveal-btn'));
    expect(getByTestId('handbook-record-reveal')).toBeTruthy();
    expect(getByTestId('handbook-record-verdict-lane')).toBeTruthy();
    expect(getByTestId('handbook-record-limits')).toBeTruthy();

    await fireEvent.press(getByTestId('handbook-record-copy-btn'));
    expect(Clipboard.setStringAsync).toHaveBeenCalledTimes(1);

    // Open list view and jump straight to a specific claim's revealed receipt
    await fireEvent.press(getByTestId('handbook-record-view-toggle'));
    expect(getByTestId('handbook-record-browse-list')).toBeTruthy();
    await fireEvent.press(getByTestId('handbook-browse-item-rc-hbcu-degree-share'));
    expect(getByTestId('handbook-record-reveal')).toBeTruthy();
  });

  it('filters Discussion Briefs by topic, toggles vertical list view, and opens brief modal with seam note', async () => {
    const { getByTestId } = await render(<HandbookScreen />, { wrapper });
    expect(getByTestId('handbook-briefs-topic-rail')).toBeTruthy();

    await fireEvent.press(getByTestId('handbook-brief-topic-health'));
    await fireEvent.press(getByTestId('handbook-briefs-view-toggle'));
    expect(getByTestId('handbook-briefs-browse-list')).toBeTruthy();

    await fireEvent.press(getByTestId('handbook-brief-list-brief-maternal-health'));
    expect(getByTestId('handbook-brief-seams')).toBeTruthy();
  });

  it('exposes quiet Reference quick links to HBCUs, Law, and Banned books', async () => {
    const { getByTestId } = await render(<HandbookScreen />, { wrapper });

    expect(getByTestId('handbook-reference-strip')).toBeTruthy();
    expect(getByTestId('handbook-fact-filter-rail')).toBeTruthy();

    await fireEvent.press(getByTestId('handbook-fact-filter-hbcu'));
    await fireEvent.press(getByTestId('handbook-reference-hbcus'));
    expect(mockPush).toHaveBeenCalledWith('/hbcus');

    await fireEvent.press(getByTestId('handbook-reference-law'));
    expect(mockPush).toHaveBeenCalledWith('/law');

    await fireEvent.press(getByTestId('handbook-reference-books'));
    expect(mockPush).toHaveBeenCalledWith('/books');
  });

  it('centers handbook content at maxWidth 760 on tablet viewports', async () => {
    setTestWindowSize({ width: 1024, height: 1366 });
    const { getByTestId } = await render(<HandbookScreen />, { wrapper });

    const scrollStyle = StyleSheet.flatten(
      getByTestId('handbook-scroll').props.contentContainerStyle,
    );
    expect(scrollStyle.maxWidth).toBe(760);
    expect(scrollStyle.alignSelf).toBe('center');
  });
});

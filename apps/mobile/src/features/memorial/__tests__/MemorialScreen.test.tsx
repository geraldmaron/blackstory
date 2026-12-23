/**
 * Tests for Memorial screen: P-01 compliance, virtualized list, debounced search, and routing.
 */
import { Platform, StyleSheet } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

import { memorialKeyboardAvoidingBehavior, MemorialScreen } from '../MemorialScreen';
import { MEMORIAL_ACTIONS, MEMORIAL_LIST } from '../memorial-copy';
import { openExternalMaps } from '@/features/entity/maps-handoff';
import { themeColors } from '@/ui/tokens';
import * as reduceMotionModule from '@/ui/useReduceMotion';

const mockPush = jest.fn();

jest.mock('@expo/vector-icons', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    Ionicons: ({ name }: { name: string }) =>
      React.createElement(View, { testID: `ionicon-${name}` }),
  };
});

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
  },
}));

jest.mock('@/features/entity/maps-handoff', () => ({
  openExternalMaps: jest.fn(async () => 'opened'),
}));

describe('MemorialScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    jest.mocked(openExternalMaps).mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders names-forward virtualized list without score-like Memorial pulse stats (P-01)', async () => {
    const { getByText, getByLabelText, getByTestId, queryByText } = await render(
      <MemorialScreen />,
    );
    expect(getByText('Memorial')).toBeTruthy();
    expect(getByText(MEMORIAL_LIST.seedNote)).toBeTruthy();
    expect(queryByText('Memorial pulse')).toBeNull();
    expect(queryByText('Map anchors')).toBeNull();
    expect(getByLabelText('Search memorial names')).toBeTruthy();
    // Initial virtualized batch includes index 12 (Addie Mae Collins), not index 1535 (Trayvon Martin).
    expect(getByText('Addie Mae Collins')).toBeTruthy();
    expect(queryByText('Trayvon Martin')).toBeNull();

    const list = getByTestId('memorial-names-list');
    expect(list.props.initialNumToRender).toBe(20);
    expect(list.props.maxToRenderPerBatch).toBe(24);
    expect(list.props.windowSize).toBe(9);
    expect(list.props.keyboardShouldPersistTaps).toBe('handled');
    expect(list.props.keyboardDismissMode).toBe('on-drag');
    expect(list.props.automaticallyAdjustKeyboardInsets).toBe(true);
  });

  it('debounces search filtering and clears immediately when emptied', async () => {
    jest.useFakeTimers();
    const { getByLabelText, getByText, queryByText } = await render(<MemorialScreen />);
    const input = getByLabelText('Search memorial names');

    await fireEvent.changeText(input, 'Trayvon');
    // Before debounce window elapses, list has not filtered yet.
    expect(queryByText('Trayvon Martin')).toBeNull();

    await act(async () => {
      jest.advanceTimersByTime(150);
    });
    expect(getByText('Trayvon Martin')).toBeTruthy();
    expect(queryByText('Addie Mae Collins')).toBeNull();

    // Pressing Clear restores full list immediately without waiting for debounce.
    await fireEvent.press(getByLabelText('Clear search'));
    expect(getByText('Addie Mae Collins')).toBeTruthy();
  });

  it('opens linked entity when a linked name is pressed', async () => {
    jest.useFakeTimers();
    const { getByLabelText, getByText } = await render(<MemorialScreen />);
    await fireEvent.changeText(getByLabelText('Search memorial names'), 'Trayvon');
    await act(async () => {
      jest.advanceTimersByTime(150);
    });
    await fireEvent.press(getByText('Trayvon Martin'));
    expect(mockPush).toHaveBeenCalledWith('/entity/ent_trayvon_martin_001');
  });

  it('offers Maps handoff for mapped names', async () => {
    const { getAllByText } = await render(<MemorialScreen />);
    const mapsButtons = getAllByText(MEMORIAL_ACTIONS.openMaps);
    expect(mapsButtons.length).toBeGreaterThan(0);
    await fireEvent.press(mapsButtons[0]!);
    expect(openExternalMaps).toHaveBeenCalled();
  });

  it('routes Submit directly to /submit with updated accessibility hint', async () => {
    const { getByLabelText } = await render(<MemorialScreen />);
    const submitButton = getByLabelText(MEMORIAL_ACTIONS.submit);
    expect(submitButton.props.accessibilityHint).toBe(MEMORIAL_ACTIONS.submitHint);
    expect(submitButton.props.accessibilityHint).not.toMatch(/Wave 3/i);
    await fireEvent.press(submitButton);
    expect(mockPush).toHaveBeenCalledWith('/submit');
  });

  it('renders the Obsidian Ink Names Wall with Hold still toggle and no duplicated disclaimer', async () => {
    const { getByTestId, getByText, queryByText } = await render(<MemorialScreen />);
    const wall = getByTestId('memorial-names-wall');
    const wallStyle = StyleSheet.flatten(wall.props.style);
    expect(wallStyle.backgroundColor).toBe(themeColors.dark.canvas);
    expect(getByText('MEMORIAL')).toBeTruthy();
    expect(queryByText(/isn’t complete, and it doesn’t claim to be/i)).toBeNull();

    const toggle = getByTestId('memorial-hold-still-toggle');
    expect(toggle.props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(toggle);
    expect(getByTestId('memorial-hold-still-toggle').props.accessibilityState).toMatchObject({
      checked: true,
    });
  });

  it('honors useReduceMotion() on the Names Wall and configures Android KeyboardAvoidingView', async () => {
    expect(memorialKeyboardAvoidingBehavior('android')).toBe('height');
    expect(memorialKeyboardAvoidingBehavior('ios')).toBeUndefined();

    const rmSpy = jest.spyOn(reduceMotionModule, 'useReduceMotion').mockReturnValue(true);
    const originalOS = Platform.OS;
    Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
    try {
      const { getByTestId } = await render(<MemorialScreen />);
      expect(getByTestId('memorial-hold-still-toggle').props.accessibilityState).toMatchObject({
        checked: true,
      });
      expect(getByTestId('memorial-keyboard-avoiding')).toBeTruthy();
    } finally {
      Object.defineProperty(Platform, 'OS', { configurable: true, value: originalOS });
      rmSpy.mockRestore();
    }
  });

  it('distinguishes linked memorial rows (chevron + linked label) from standalone rows', async () => {
    jest.useFakeTimers();
    const { getByLabelText, queryAllByTestId } = await render(<MemorialScreen />);
    // Aiyana Stanley-Jones in the initial batch is a standalone name (no linked record).
    expect(getByLabelText('Aiyana Stanley-Jones. Name on the memorial list.')).toBeTruthy();

    await fireEvent.changeText(getByLabelText('Search memorial names'), 'Aiyana');
    await act(async () => {
      jest.advanceTimersByTime(150);
    });
    expect(
      queryAllByTestId('ionicon-chevron-forward', { includeHiddenElements: true }),
    ).toHaveLength(0);

    await fireEvent.changeText(getByLabelText('Search memorial names'), 'Trayvon');
    await act(async () => {
      jest.advanceTimersByTime(150);
    });
    expect(getByLabelText('Trayvon Martin. Opens linked place record.')).toBeTruthy();
    expect(
      queryAllByTestId('ionicon-chevron-forward', { includeHiddenElements: true }),
    ).toHaveLength(1);
  });
});

/**
 * Tests for the still, zero-gimmick native Memorial screen: virtualized ledger,
 * year/place parity, debounced search, linked archive routing, and zero map pins / gimmicks.
 */
import { StyleSheet } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';

import { memorialKeyboardAvoidingBehavior, MemorialScreen } from '../MemorialScreen';
import {
  MEMORIAL_ACTIONS,
  MEMORIAL_CONTENT_NOTE,
  MEMORIAL_HELD_MESSAGE_LINES,
} from '../memorial-copy';
import { nightStage } from '@/ui/tokens';

const mockPush = jest.fn();

jest.mock('@expo/vector-icons/Ionicons', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  const MockIonicons = ({ name }: { name: string }) =>
    React.createElement(View, { testID: `ionicon-${name}` });
  return {
    __esModule: true,
    default: MockIonicons,
  };
});

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
  },
}));

describe('MemorialScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('renders a still obsidian handwritten ledger with content note, held lines, and zero gimmicks', async () => {
    const { getByText, getByLabelText, getByTestId, queryByText } = await render(
      <MemorialScreen />,
    );
    const root = getByTestId('memorial-ledger-root');
    expect(StyleSheet.flatten(root.props.style).backgroundColor).toBe(nightStage.ink);
    expect(getByText('Memorial')).toBeTruthy();
    expect(getByText(MEMORIAL_HELD_MESSAGE_LINES[0])).toBeTruthy();
    expect(getByText(MEMORIAL_CONTENT_NOTE)).toBeTruthy();
    expect(queryByText('Hold a light')).toBeNull();
    expect(queryByText('Open in Maps')).toBeNull();
    expect(queryByText('Memorial pulse')).toBeNull();
    expect(getByLabelText('Search memorial names')).toBeTruthy();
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

  it('debounces search across name, year, and place and clears immediately when emptied', async () => {
    jest.useFakeTimers();
    const { getByLabelText, getByText, queryByText } = await render(<MemorialScreen />);
    const input = getByLabelText('Search memorial names');

    await fireEvent.changeText(input, 'Trayvon');
    expect(queryByText('Trayvon Martin')).toBeNull();

    await act(async () => {
      jest.advanceTimersByTime(150);
    });
    expect(getByText('Trayvon Martin')).toBeTruthy();
    expect(getByText(/2012 · Sanford, Florida/)).toBeTruthy();
    expect(queryByText('Addie Mae Collins')).toBeNull();

    await fireEvent.press(getByLabelText('Clear search'));
    expect(getByText('Addie Mae Collins')).toBeTruthy();
  });

  it('preserves both Calvin McDowell victims (1891 SC and 1892 Memphis) in search', async () => {
    jest.useFakeTimers();
    const { getByLabelText, getAllByText, getByText } = await render(<MemorialScreen />);
    await fireEvent.changeText(getByLabelText('Search memorial names'), 'Calvin McDowell');
    await act(async () => {
      jest.advanceTimersByTime(150);
    });
    expect(getAllByText('Calvin McDowell')).toHaveLength(2);
    expect(getByText(/1892 · Memphis, Tennessee/)).toBeTruthy();
    expect(getByText(/1891 · Edgefield, South Carolina/)).toBeTruthy();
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

  it('routes Submit directly to /submit and configures Android KeyboardAvoidingView', async () => {
    expect(memorialKeyboardAvoidingBehavior('android')).toBe('height');
    expect(memorialKeyboardAvoidingBehavior('ios')).toBeUndefined();

    const { getByLabelText } = await render(<MemorialScreen />);
    const submitButton = getByLabelText(MEMORIAL_ACTIONS.submit);
    expect(submitButton.props.accessibilityHint).toBe(MEMORIAL_ACTIONS.submitHint);
    await fireEvent.press(submitButton);
    expect(mockPush).toHaveBeenCalledWith('/submit');
  });

  it('distinguishes linked memorial rows (chevron + linked label) from unlinked rows', async () => {
    jest.useFakeTimers();
    const { getByLabelText, queryAllByTestId } = await render(<MemorialScreen />);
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
    expect(
      queryAllByTestId('ionicon-chevron-forward', { includeHiddenElements: true }),
    ).toHaveLength(1);
  });
});

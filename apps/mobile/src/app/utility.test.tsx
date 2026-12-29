/**
 * Unit tests for `/utility` modal sheet: header mark discipline, native Collections,
 * Trust & Policy links, honest web archive subtitle, and tablet maxWidth centering.
 */
import { StyleSheet } from 'react-native';
import { cleanup, fireEvent, render } from '@testing-library/react-native';

import {
  createLayoutTestWrapper,
  resetTestWindowSize,
  setTestWindowSize,
} from '@/ui/layout/testing';

const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockDismiss = jest.fn();
const mockOpenInAppWeb = jest.fn((_url: string) => Promise.resolve());

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: (...args: unknown[]) => mockReplace(...args),
    dismiss: () => mockDismiss(),
  },
}));

jest.mock('@/lib/in-app-browser', () => ({
  openInAppWeb: (url: string) => mockOpenInAppWeb(url),
}));

jest.mock('@/features/saved', () => ({
  useReaderLibrary: () => ({ saved: [], recent: [] }),
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

// eslint-disable-next-line import/first
import UtilitySheetScreen from './utility';

const wrapper = createLayoutTestWrapper();

describe('UtilitySheetScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockPush.mockClear();
    mockReplace.mockClear();
    mockDismiss.mockClear();
    mockOpenInAppWeb.mockClear();
  });

  afterEach(() => {
    cleanup();
    resetTestWindowSize();
    jest.useRealTimers();
  });

  it('uses a compact NavIcon in the header instead of an undersized clamped Logo mark', async () => {
    const { getByTestId, queryByRole } = await render(<UtilitySheetScreen />, { wrapper });
    expect(getByTestId('utility-header-icon')).toBeTruthy();
    // Official Logo renders accessibilityRole="image" accessibilityLabel="BlackStory" clamped to 96dp.
    expect(queryByRole('image', { name: 'BlackStory' })).toBeNull();
  });

  it('exposes native Collections rows for Presidents, Law, Banned books, and Patent Exhibits', async () => {
    const { getByTestId, getByText } = await render(<UtilitySheetScreen />, { wrapper });

    expect(getByTestId('utility-collections-section')).toBeTruthy();
    for (const [id, label, route] of [
      ['presidents', 'Presidents', '/presidents'],
      ['law', 'Law', '/law'],
      ['books', 'Banned books', '/books'],
      ['exhibits', 'Patent Exhibits', '/exhibits'],
    ] as const) {
      expect(getByText(label)).toBeTruthy();
      await fireEvent.press(getByTestId(`utility-row-${id}`));
      jest.advanceTimersByTime(50);
      expect(mockPush).toHaveBeenCalledWith(route);
    }
  });

  it('exposes Trust rows (About, Methodology, Questions, Errata, Support, Submit a lead, Report an error) and Policy rows (Privacy, Terms)', async () => {
    const { getByTestId, getByText } = await render(<UtilitySheetScreen />, { wrapper });

    for (const [id, label, route] of [
      ['about', 'About', '/about'],
      ['methodology', 'Methodology', '/methodology'],
      ['faq', 'Questions', '/faq'],
      ['errata', 'Errata', '/errata'],
      ['support', 'Support', '/support'],
      ['submit', 'Submit a lead', '/submit'],
      ['corrections', 'Report an error', '/corrections/submit'],
      ['privacy', 'Privacy', '/privacy'],
      ['terms', 'Terms of service', '/terms'],
    ] as const) {
      expect(getByText(label)).toBeTruthy();
      await fireEvent.press(getByTestId(`utility-row-${id}`));
      jest.advanceTimersByTime(50);
      expect(mockPush).toHaveBeenCalledWith(route);
    }
    expect(mockDismiss).toHaveBeenCalled();
  });

  it('routes web-only companion pages directly to Lives and Source library without claiming native screens are web-only', async () => {
    const { getByTestId, queryByText } = await render(<UtilitySheetScreen />, { wrapper });

    expect(queryByText(/Banned books, Presidents, Errata/)).toBeNull();

    await fireEvent.press(getByTestId('utility-row-web-lives'));
    expect(mockOpenInAppWeb).toHaveBeenCalledWith('https://blackstory.app/lives');

    await fireEvent.press(getByTestId('utility-row-web-sources'));
    expect(mockOpenInAppWeb).toHaveBeenCalledWith('https://blackstory.app/sources');
  });

  it('separates Settings into its own route and provides a quick return to Home', async () => {
    const { getByTestId, queryByTestId } = await render(<UtilitySheetScreen />, { wrapper });

    expect(queryByTestId('utility-appearance-segmented')).toBeNull();
    expect(queryByTestId('utility-location-segmented')).toBeNull();

    await fireEvent.press(getByTestId('utility-settings-button'));
    jest.advanceTimersByTime(50);
    expect(mockPush).toHaveBeenCalledWith('/settings');

    await fireEvent.press(getByTestId('utility-row-home'));
    jest.advanceTimersByTime(50);
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('centers sheet content at maxWidth 760 on tablet viewports', async () => {
    setTestWindowSize({ width: 1024, height: 1366 });
    const { getByTestId } = await render(<UtilitySheetScreen />, { wrapper });

    const scrollStyle = StyleSheet.flatten(
      getByTestId('utility-scroll').props.contentContainerStyle,
    );
    expect(scrollStyle.maxWidth).toBe(760);
    expect(scrollStyle.alignSelf).toBe('center');
  });
});

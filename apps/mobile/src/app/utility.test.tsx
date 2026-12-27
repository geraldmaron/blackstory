/**
 * Unit tests for `/utility` modal sheet: header mark discipline, Privacy & Terms links,
 * and honest web archive subtitle.
 */
import { fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();
const mockDismiss = jest.fn();
const mockOpenInAppWeb = jest.fn((_url: string) => Promise.resolve());

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    dismiss: () => mockDismiss(),
  },
}));

jest.mock('@/lib/in-app-browser', () => ({
  openInAppWeb: (url: string) => mockOpenInAppWeb(url),
}));

jest.mock('@/features/saved', () => ({
  useReaderLibrary: () => ({ saved: [], recent: [] }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

// eslint-disable-next-line import/first
import UtilitySheetScreen from './utility';

describe('UtilitySheetScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockPush.mockClear();
    mockDismiss.mockClear();
    mockOpenInAppWeb.mockClear();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('uses a compact NavIcon in the header instead of an undersized clamped Logo mark', async () => {
    const { getByTestId, queryByRole } = await render(<UtilitySheetScreen />);
    expect(getByTestId('utility-header-icon')).toBeTruthy();
    // Official Logo renders accessibilityRole="image" accessibilityLabel="BlackStory" clamped to 96dp.
    expect(queryByRole('image', { name: 'BlackStory' })).toBeNull();
  });

  it('exposes direct Privacy and Terms rows under Archive & Trust', async () => {
    const { getByTestId, getByText } = await render(<UtilitySheetScreen />);

    expect(getByText('Privacy')).toBeTruthy();
    expect(getByText('Terms of service')).toBeTruthy();

    await fireEvent.press(getByTestId('utility-row-privacy'));
    jest.advanceTimersByTime(50);
    expect(mockDismiss).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith('/privacy');

    await fireEvent.press(getByTestId('utility-row-terms'));
    jest.advanceTimersByTime(50);
    expect(mockPush).toHaveBeenCalledWith('/terms');
  });

  it('describes Full web archive honestly without claiming native screens are web-only', async () => {
    const { getByTestId, queryByText } = await render(<UtilitySheetScreen />);

    expect(queryByText(/Banned books, Presidents, Errata/)).toBeNull();

    await fireEvent.press(getByTestId('utility-row-web-archive'));
    expect(mockOpenInAppWeb).toHaveBeenCalledWith('https://blackstory.app/archive');
  });
});

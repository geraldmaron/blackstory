/**
 * Unit tests for native `/support` web-handoff, direct email, copy, and reference links.
 */
import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

const mockPush = jest.fn();

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserPresentationStyle: {
    PAGE_SHEET: 'pageSheet',
  },
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(),
}));

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
    replace: jest.fn(),
  },
  useNavigation: () => ({
    canGoBack: () => true,
    setOptions: jest.fn(),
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

// eslint-disable-next-line import/first
import SupportPageScreen from './support';

const mockOpenBrowserAsync = WebBrowser.openBrowserAsync as jest.Mock;
const mockSetStringAsync = Clipboard.setStringAsync as jest.Mock;

describe('SupportPageScreen', () => {
  const originalFetch = global.fetch;
  let mockFetch: jest.Mock;

  beforeEach(() => {
    mockPush.mockClear();
    mockOpenBrowserAsync.mockReset();
    mockOpenBrowserAsync.mockResolvedValue({ type: 'dismiss' });
    mockSetStringAsync.mockReset();
    mockSetStringAsync.mockResolvedValue(true);
    mockFetch = jest.fn();
    global.fetch = mockFetch as unknown as typeof fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('hands off contact form to blackstory.app/support and never calls /support/api', async () => {
    const { getByText, queryByTestId } = await render(<SupportPageScreen />);

    expect(getByText('How to get an answer')).toBeTruthy();
    expect(queryByTestId('support-message-input')).toBeNull();
    expect(queryByTestId('support-send-button')).toBeNull();

    await fireEvent.press(getByText('Open contact form on blackstory.app'));
    expect(mockOpenBrowserAsync).toHaveBeenCalledWith('https://blackstory.app/support', {
      presentationStyle: 'pageSheet',
    });
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it('supports 1-tap Copy email and mailto for gerald@blackstory.app', async () => {
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined);
    const { getByText, getByTestId } = await render(<SupportPageScreen />);

    expect(getByTestId('support-email-card')).toBeTruthy();
    expect(getByText('gerald@blackstory.app')).toBeTruthy();

    await fireEvent.press(getByText('Copy email'));
    expect(mockSetStringAsync).toHaveBeenCalledWith('gerald@blackstory.app');
    expect(getByText('Copied')).toBeTruthy();

    await fireEvent.press(getByText('Email Gerald'));
    expect(openUrlSpy).toHaveBeenCalledWith('mailto:gerald@blackstory.app');
    expect(mockFetch).not.toHaveBeenCalled();

    openUrlSpy.mockRestore();
  });

  it('routes to corrections and all reference pages including Terms', async () => {
    const { getByText, getByTestId } = await render(<SupportPageScreen />);

    expect(getByTestId('support-answers-plate')).toBeTruthy();

    await fireEvent.press(getByText('Report a correction'));
    expect(mockPush).toHaveBeenCalledWith('/corrections/submit');

    for (const [label, route] of [
      ['Methodology', '/methodology'],
      ['Errata', '/errata'],
      ['Questions', '/faq'],
      ['Privacy', '/privacy'],
      ['Terms of service', '/terms'],
      ['About', '/about'],
    ] as const) {
      await fireEvent.press(getByText(label));
      expect(mockPush).toHaveBeenCalledWith(route);
    }

    expect(mockFetch).not.toHaveBeenCalled();
  });
});

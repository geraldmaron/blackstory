/**
 * Smoke tests for native Submit shell.
 */
import * as WebBrowser from 'expo-web-browser';
import { fireEvent, render } from '@testing-library/react-native';

import { SubmitScreen } from '../SubmitScreen';

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
  },
}));

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserPresentationStyle: {
    PAGE_SHEET: 'pageSheet',
  },
}));

const mockOpenBrowserAsync = WebBrowser.openBrowserAsync as jest.Mock;

describe('SubmitScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockOpenBrowserAsync.mockReset();
    mockOpenBrowserAsync.mockResolvedValue({ type: 'dismiss' });
  });

  it('routes to the native corrections screen from both the button and ledger row', async () => {
    const { getByTestId, getByText } = await render(<SubmitScreen />);
    expect(getByTestId('submit-screen-scroll')).toBeTruthy();
    expect(getByText('Submit')).toBeTruthy();
    expect(getByText('Two different lanes')).toBeTruthy();

    await fireEvent.press(getByText('Open corrections form'));
    expect(mockPush).toHaveBeenCalledWith('/corrections/submit');

    await fireEvent.press(getByText('Submit a correction'));
    expect(mockPush).toHaveBeenCalledTimes(2);
    expect(mockPush).toHaveBeenLastCalledWith('/corrections/submit');
    expect(mockOpenBrowserAsync).not.toHaveBeenCalled();
  });

  it('opens the lead intake form in-app as a secondary action', async () => {
    const { getByText } = await render(<SubmitScreen />);
    await fireEvent.press(getByText('Open lead form on web'));
    expect(mockOpenBrowserAsync).toHaveBeenCalledWith('https://blackstory.app/submit', {
      presentationStyle: 'pageSheet',
    });
  });
});

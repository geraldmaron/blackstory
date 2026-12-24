/**
 * Unit tests for in-app web browser hand-off and URL scheme validation.
 */
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import { openInAppWeb, parseSafeHttpsUrl } from './in-app-browser';

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserPresentationStyle: {
    PAGE_SHEET: 'pageSheet',
  },
}));

const mockOpenBrowserAsync = WebBrowser.openBrowserAsync as jest.Mock;

describe('parseSafeHttpsUrl', () => {
  it('accepts valid https URLs and normalizes surrounding whitespace', () => {
    expect(parseSafeHttpsUrl('https://blackstory.app/corrections')).toBe(
      'https://blackstory.app/corrections',
    );
    expect(parseSafeHttpsUrl('  HTTPS://blackstory.app/lives?decade=1920  ')).toBe(
      'https://blackstory.app/lives?decade=1920',
    );
  });

  it('rejects non-https schemes, control characters, and malformed URLs', () => {
    expect(parseSafeHttpsUrl('http://blackstory.app/corrections')).toBeNull();
    expect(parseSafeHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(parseSafeHttpsUrl('data:text/html,<h1>hi</h1>')).toBeNull();
    expect(parseSafeHttpsUrl('file:///etc/passwd')).toBeNull();
    expect(parseSafeHttpsUrl('not a url')).toBeNull();
    expect(parseSafeHttpsUrl('')).toBeNull();
    expect(parseSafeHttpsUrl('   ')).toBeNull();
    expect(parseSafeHttpsUrl('https://')).toBeNull();
    expect(parseSafeHttpsUrl('https://blackstory.app/\nfoo')).toBeNull();
  });
});

describe('openInAppWeb', () => {
  beforeEach(() => {
    mockOpenBrowserAsync.mockReset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('opens a safe https URL in a PAGE_SHEET in-app browser', async () => {
    mockOpenBrowserAsync.mockResolvedValue({ type: 'dismiss' });
    const linkingSpy = jest.spyOn(Linking, 'openURL');

    const result = await openInAppWeb('https://blackstory.app/sources');

    expect(result).toBe('opened');
    expect(mockOpenBrowserAsync).toHaveBeenCalledWith('https://blackstory.app/sources', {
      presentationStyle: 'pageSheet',
    });
    expect(linkingSpy).not.toHaveBeenCalled();
  });

  it('rejects unsafe or malformed URLs without calling WebBrowser or Linking', async () => {
    const linkingSpy = jest.spyOn(Linking, 'openURL');

    for (const unsafe of [
      'http://blackstory.app/sources',
      'javascript:alert(1)',
      'data:text/plain,hello',
      '://broken',
    ]) {
      expect(await openInAppWeb(unsafe)).toBe('rejected');
    }

    expect(mockOpenBrowserAsync).not.toHaveBeenCalled();
    expect(linkingSpy).not.toHaveBeenCalled();
  });

  it('falls back to Linking.openURL when WebBrowser.openBrowserAsync throws', async () => {
    mockOpenBrowserAsync.mockRejectedValue(new Error('in-app browser unavailable'));
    const linkingSpy = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);

    const result = await openInAppWeb('https://blackstory.app/submit');

    expect(result).toBe('opened');
    expect(mockOpenBrowserAsync).toHaveBeenCalledTimes(1);
    expect(linkingSpy).toHaveBeenCalledWith('https://blackstory.app/submit');
  });

  it('returns failed when both WebBrowser and Linking.openURL reject', async () => {
    mockOpenBrowserAsync.mockRejectedValue(new Error('in-app browser unavailable'));
    jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no browser installed'));

    const result = await openInAppWeb('https://blackstory.app/submit');

    expect(result).toBe('failed');
  });
});

/**
 * The phone files no corrections itself: the sheet opens the web form, carrying only the
 * validated record id.
 */
import * as WebBrowser from 'expo-web-browser';
import { fireEvent, render } from '@testing-library/react-native';

let mockParams: Record<string, string> = {};

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
  WebBrowserPresentationStyle: {
    PAGE_SHEET: 'pageSheet',
  },
}));

jest.mock('expo-router', () => ({
  router: { navigate: jest.fn(), canGoBack: () => false, back: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => mockParams,
  useNavigation: () => ({ setOptions: jest.fn() }),
}));

// eslint-disable-next-line import/first
import CorrectionsSubmitSheet from './submit';

const mockOpenBrowserAsync = WebBrowser.openBrowserAsync as jest.Mock;

describe('CorrectionsSubmitSheet', () => {
  beforeEach(() => {
    mockOpenBrowserAsync.mockReset();
    mockOpenBrowserAsync.mockResolvedValue({ type: 'dismiss' });
  });

  it('opens the web corrections form in-app for the record it came from', async () => {
    mockParams = { entityId: 'ent_abc123' };
    const { getByText } = await render(<CorrectionsSubmitSheet />);
    await fireEvent.press(getByText('Open corrections form'));
    expect(mockOpenBrowserAsync).toHaveBeenCalledWith(
      'https://blackstory.app/corrections?target=ent_abc123&targetType=entity',
      { presentationStyle: 'pageSheet' },
    );
  });

  it('opens the bare form in-app when no valid record id is given', async () => {
    mockParams = { entityId: '../../admin' };
    const { getByText } = await render(<CorrectionsSubmitSheet />);
    await fireEvent.press(getByText('Open corrections form'));
    expect(mockOpenBrowserAsync).toHaveBeenLastCalledWith('https://blackstory.app/corrections', {
      presentationStyle: 'pageSheet',
    });
  });

  it('preserves validated targetType when provided', async () => {
    mockParams = { entityId: 'clm_123', targetType: 'claim' } as never;
    const { getByText } = await render(<CorrectionsSubmitSheet />);
    await fireEvent.press(getByText('Open corrections form'));
    expect(mockOpenBrowserAsync).toHaveBeenLastCalledWith(
      'https://blackstory.app/corrections?target=clm_123&targetType=claim',
      { presentationStyle: 'pageSheet' },
    );
  });
});

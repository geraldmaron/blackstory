/**
 * Unit tests for native `/support` action screen.
 */
import { Linking } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import SupportPageScreen from './support';

const mockPush = jest.fn();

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

describe('SupportPageScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
  });

  it('renders primary correction action, direct @blackstory.app contacts, and existing answer routes', async () => {
    const openUrlSpy = jest.spyOn(Linking, 'openURL').mockResolvedValueOnce(undefined);
    const { getByText, getByTestId } = await render(<SupportPageScreen />);

    expect(getByText('How to get an answer')).toBeTruthy();
    expect(getByText('Something in a record is wrong')).toBeTruthy();
    expect(getByText('Reach Gerald directly')).toBeTruthy();
    expect(getByTestId('support-contacts-plate')).toBeTruthy();
    expect(getByTestId('support-answers-plate')).toBeTruthy();

    await fireEvent.press(getByText('Report a correction'));
    expect(mockPush).toHaveBeenCalledWith('/corrections/submit');

    await fireEvent.press(getByText('Email Gerald'));
    expect(openUrlSpy).toHaveBeenCalledWith('mailto:gerald@blackstory.app');

    openUrlSpy.mockResolvedValueOnce(undefined);
    await fireEvent.press(getByText('Corrections & takedowns'));
    expect(openUrlSpy).toHaveBeenCalledWith('mailto:corrections@blackstory.app');

    openUrlSpy.mockResolvedValueOnce(undefined);
    await fireEvent.press(getByText('App support & privacy'));
    expect(openUrlSpy).toHaveBeenCalledWith('mailto:support@blackstory.app');

    for (const [label, route] of [
      ['Methodology', '/methodology'],
      ['Errata', '/errata'],
      ['Questions', '/faq'],
      ['Privacy', '/privacy'],
      ['About', '/about'],
    ] as const) {
      await fireEvent.press(getByText(label));
      expect(mockPush).toHaveBeenCalledWith(route);
    }

    openUrlSpy.mockRestore();
  });
});

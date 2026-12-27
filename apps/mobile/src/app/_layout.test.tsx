import { fireEvent, render } from '@testing-library/react-native';

import { reportError } from '@/observability';

import { ErrorBoundary } from './_layout';

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => true),
  hideAsync: jest.fn(async () => true),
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

jest.mock('@/observability', () => ({
  reportError: jest.fn(),
}));

describe('Root ErrorBoundary', () => {
  beforeEach(() => {
    (reportError as jest.Mock).mockClear();
  });

  it('renders plain-language recovery UI with no em dashes and calls retry on press', async () => {
    const error = new Error('render boom');
    const retry = jest.fn(async () => {});

    const { getByTestId, getByText } = await render(<ErrorBoundary error={error} retry={retry} />);

    expect(getByTestId('root-error-boundary')).toBeTruthy();
    expect(getByText('Something went wrong')).toBeTruthy();
    expect(
      getByText(
        'BlackStory hit an unexpected problem on this screen. Your saved records are still on this device.',
      ),
    ).toBeTruthy();
    expect(reportError).toHaveBeenCalledWith(error, {
      fatal: true,
      context: { boundary: 'root' },
    });

    await fireEvent.press(getByTestId('root-error-boundary-retry'));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});

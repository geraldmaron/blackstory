/**
 * Root Home tab (`/`): first launch routes to `/opening`, returning launches render HomeScreen,
 * and an unreadable marker fails open to HomeScreen so the opening never gates the app.
 */
import { render, waitFor } from '@testing-library/react-native';

const mockHasSeenOpening = jest.fn<Promise<boolean>, []>();

jest.mock('expo-router', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    Redirect: ({ href }: { href: string }) =>
      React.createElement(View, { testID: 'redirect', href }),
  };
});

jest.mock('@/features/opening', () => ({
  hasSeenOpening: () => mockHasSeenOpening(),
}));

jest.mock('@/features/home', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    HomeScreen: () => React.createElement(View, { testID: 'home-screen' }),
  };
});

// eslint-disable-next-line import/first
import HomeTabRoute from './index';

describe('HomeTabRoute', () => {
  beforeEach(() => {
    mockHasSeenOpening.mockReset();
  });

  it('redirects first launch to /opening when hasSeenOpening resolves false', async () => {
    mockHasSeenOpening.mockResolvedValueOnce(false);
    const { getByTestId, queryByTestId } = await render(<HomeTabRoute />);

    await waitFor(() => expect(getByTestId('redirect')).toBeTruthy());
    expect(getByTestId('redirect').props.href).toBe('/opening');
    expect(queryByTestId('home-screen')).toBeNull();
  });

  it('renders HomeScreen on returning launches when hasSeenOpening resolves true', async () => {
    mockHasSeenOpening.mockResolvedValueOnce(true);
    const { getByTestId, queryByTestId } = await render(<HomeTabRoute />);

    await waitFor(() => expect(getByTestId('home-screen')).toBeTruthy());
    expect(queryByTestId('redirect')).toBeNull();
  });

  it('fails open to HomeScreen if hasSeenOpening rejects', async () => {
    mockHasSeenOpening.mockRejectedValueOnce(new Error('storage unavailable'));
    const { getByTestId, queryByTestId } = await render(<HomeTabRoute />);

    await waitFor(() => expect(getByTestId('home-screen')).toBeTruthy());
    expect(queryByTestId('redirect')).toBeNull();
  });
});

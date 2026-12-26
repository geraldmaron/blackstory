/**
 * Root Nearby tab (`/`): first launch routes to `/opening`, returning launches render the live
 * 3D Night Stage ExploreView directly, and an unreadable marker fails open so the opening never
 * gates the app.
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
    useLocalSearchParams: () => ({}),
    useIsFocused: () => true,
    router: { push: jest.fn(), setParams: jest.fn() },
  };
});

jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));

jest.mock('@/features/opening', () => ({
  hasSeenOpening: () => mockHasSeenOpening(),
}));

jest.mock('@/features/explore', () => ({
  useExploreMapSource: () => ({
    source: { type: 'FeatureCollection', features: [] },
    loadState: { kind: 'ready' },
    usingDemo: false,
    retry: jest.fn(),
  }),
}));

jest.mock('@/features/explore/PocketExploreScreen', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const React = require('react');
  const { View } = require('react-native');
  return {
    PocketExploreScreen: () => React.createElement(View, { testID: 'nearby-explore-view' }),
  };
});

// eslint-disable-next-line import/first
import NearbyTabRoute from './index';

describe('NearbyTabRoute', () => {
  beforeEach(() => {
    mockHasSeenOpening.mockReset();
  });

  it('redirects first launch to /opening when hasSeenOpening resolves false', async () => {
    mockHasSeenOpening.mockResolvedValueOnce(false);
    const { getByTestId, queryByTestId } = await render(<NearbyTabRoute />);

    await waitFor(() => expect(getByTestId('redirect')).toBeTruthy());
    expect(getByTestId('redirect').props.href).toBe('/opening');
    expect(queryByTestId('nearby-explore-view')).toBeNull();
  });

  it('renders the living Night Stage map on returning launches when hasSeenOpening resolves true', async () => {
    mockHasSeenOpening.mockResolvedValueOnce(true);
    const { getByTestId, queryByTestId } = await render(<NearbyTabRoute />);

    await waitFor(() => expect(getByTestId('nearby-explore-view')).toBeTruthy());
    expect(queryByTestId('redirect')).toBeNull();
  });

  it('fails open to Nearby if hasSeenOpening rejects', async () => {
    mockHasSeenOpening.mockRejectedValueOnce(new Error('storage unavailable'));
    const { getByTestId, queryByTestId } = await render(<NearbyTabRoute />);

    await waitFor(() => expect(getByTestId('nearby-explore-view')).toBeTruthy());
    expect(queryByTestId('redirect')).toBeNull();
  });
});

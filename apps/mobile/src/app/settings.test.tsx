import { cleanup, fireEvent, render } from '@testing-library/react-native';

import { createLayoutTestWrapper } from '@/ui/layout/testing';

const mockPush = jest.fn();
const mockSetAutoLocate = jest.fn((_enabled: boolean) => Promise.resolve());
const mockClearLocation = jest.fn(() => Promise.resolve());

jest.mock('expo-router', () => ({
  router: {
    push: (...args: unknown[]) => mockPush(...args),
  },
}));

jest.mock('@/lib/spatial', () => ({
  clearSavedLocationData: () => mockClearLocation(),
  hydrateAutoLocatePreference: () => Promise.resolve(),
  setAutoLocateEnabled: (enabled: boolean) => mockSetAutoLocate(enabled),
  useSpatialState: () => ({
    autoLocateEnabled: false,
    anchor: null,
    status: 'idle',
    radiusId: '25mi',
  }),
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual('react-native-safe-area-context');
  return {
    ...actual,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

// eslint-disable-next-line import/first
import SettingsScreen from './settings';

const wrapper = createLayoutTestWrapper();

describe('SettingsScreen', () => {
  beforeEach(() => {
    mockPush.mockClear();
    mockSetAutoLocate.mockClear();
    mockClearLocation.mockClear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders Appearance, Text size, and Location controls and handles clearing location', async () => {
    const { getByTestId } = await render(<SettingsScreen />, { wrapper });

    expect(getByTestId('settings-appearance-segmented')).toBeTruthy();
    expect(getByTestId('settings-text-scale-increase')).toBeTruthy();
    expect(getByTestId('settings-location-segmented')).toBeTruthy();

    await fireEvent.press(getByTestId('settings-clear-location-button'));
    expect(mockClearLocation).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('settings-row-privacy'));
    expect(mockPush).toHaveBeenCalledWith('/privacy');
  });
});

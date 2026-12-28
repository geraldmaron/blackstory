/**
 * Unit and integration tests for persisted in-app theme preference (`system` | `light` | `dark`).
 * Dark Night Stage is the house default when unspecified.
 */
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { Pressable, Text } from 'react-native';

import { CACHE_SCHEMA_VERSION, clearCache, createMemoryStore, runMigrations } from '@/data';
import { __resetAppRuntimeForTests, type AppRuntime } from '@/runtime/create-app-runtime';

import {
  ThemePreferenceProvider,
  useThemeName,
  useThemePreference,
  type ThemePreference,
} from '../index';
import {
  parseThemePreference,
  resolveThemePreference,
  THEME_PREFERENCE_KEY,
} from '../theme-preference';

function ThemeProbe() {
  const { preference, setPreference, resolvedTheme } = useThemePreference();
  const themeName = useThemeName();
  return (
    <>
      <Text testID="preference">{preference}</Text>
      <Text testID="resolved">{resolvedTheme}</Text>
      <Text testID="theme-name">{themeName}</Text>
      {(['system', 'light', 'dark'] as const).map((option: ThemePreference) => (
        <Pressable key={option} testID={`set-${option}`} onPress={() => setPreference(option)}>
          <Text>{option}</Text>
        </Pressable>
      ))}
    </>
  );
}

function makeFakeRuntime(initial?: string): {
  runtime: AppRuntime;
  getUserState: jest.Mock<Promise<string | undefined>, [string]>;
  setUserState: jest.Mock<Promise<void>, [string, string]>;
} {
  const userState = new Map<string, string>();
  if (initial !== undefined) {
    userState.set(THEME_PREFERENCE_KEY, initial);
  }
  const getUserState = jest.fn(async (key: string) => userState.get(key));
  const setUserState = jest.fn(async (key: string, value: string) => {
    userState.set(key, value);
  });
  const runtime = {
    store: {
      getUserState,
      setUserState,
      getMeta: jest.fn(async () => undefined),
      setMeta: jest.fn(async () => {}),
    },
  } as unknown as AppRuntime;
  return { runtime, getUserState, setUserState };
}

describe('parseThemePreference & resolveThemePreference', () => {
  it('parses valid values and defaults unknown values to dark (Night Stage default)', () => {
    expect(parseThemePreference('system')).toBe('system');
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('sepia')).toBe('dark');
    expect(parseThemePreference(undefined)).toBe('dark');
    expect(parseThemePreference(null)).toBe('dark');
  });

  it('prefers explicit light/dark over the OS scheme and falls back to dark-first for system', () => {
    expect(resolveThemePreference('light', 'dark')).toBe('light');
    expect(resolveThemePreference('dark', 'light')).toBe('dark');
    expect(resolveThemePreference('system', 'dark')).toBe('dark');
    expect(resolveThemePreference('system', 'light')).toBe('light');
    expect(resolveThemePreference('system', null)).toBe('dark');
    expect(resolveThemePreference('system', undefined)).toBe('dark');
  });
});

describe('ThemePreferenceProvider', () => {
  afterEach(() => {
    __resetAppRuntimeForTests(null);
    jest.restoreAllMocks();
  });

  it('hydrates a persisted preference from app runtime user_state', async () => {
    const { runtime, getUserState } = makeFakeRuntime('light');
    __resetAppRuntimeForTests(Promise.resolve(runtime));

    const { getByTestId } = await render(
      <ThemePreferenceProvider>
        <ThemeProbe />
      </ThemePreferenceProvider>,
    );

    await waitFor(() => {
      expect(getByTestId('preference').props.children).toBe('light');
      expect(getByTestId('resolved').props.children).toBe('light');
      expect(getByTestId('theme-name').props.children).toBe('light');
    });
    expect(getUserState).toHaveBeenCalledWith(THEME_PREFERENCE_KEY);
  });

  it('updates useThemeName and persists changes via store.setUserState', async () => {
    const { runtime, setUserState } = makeFakeRuntime();
    __resetAppRuntimeForTests(Promise.resolve(runtime));

    const { getByTestId } = await render(
      <ThemePreferenceProvider>
        <ThemeProbe />
      </ThemePreferenceProvider>,
    );

    expect(getByTestId('preference').props.children).toBe('dark');

    await fireEvent.press(getByTestId('set-light'));
    expect(getByTestId('preference').props.children).toBe('light');
    expect(getByTestId('resolved').props.children).toBe('light');
    expect(getByTestId('theme-name').props.children).toBe('light');
    await waitFor(() => {
      expect(setUserState).toHaveBeenCalledWith(THEME_PREFERENCE_KEY, 'light');
    });

    await fireEvent.press(getByTestId('set-dark'));
    expect(getByTestId('preference').props.children).toBe('dark');
    expect(getByTestId('resolved').props.children).toBe('dark');
    expect(getByTestId('theme-name').props.children).toBe('dark');
    await waitFor(() => {
      expect(setUserState).toHaveBeenCalledWith(THEME_PREFERENCE_KEY, 'dark');
    });

    await fireEvent.press(getByTestId('set-system'));
    expect(getByTestId('preference').props.children).toBe('system');
    await waitFor(() => {
      expect(setUserState).toHaveBeenCalledWith(THEME_PREFERENCE_KEY, 'system');
    });
  });

  it('migrates legacy cache_meta theme preference and preserves it across schema bumps and clearCache()', async () => {
    const store = createMemoryStore();
    await runMigrations(store, CACHE_SCHEMA_VERSION);
    await store.setMeta(THEME_PREFERENCE_KEY, 'light');

    const first = await render(
      <ThemePreferenceProvider store={store}>
        <ThemeProbe />
      </ThemePreferenceProvider>,
    );

    await waitFor(() => {
      expect(first.getByTestId('preference').props.children).toBe('light');
    });
    expect(await store.getUserState(THEME_PREFERENCE_KEY)).toBe('light');
    first.unmount();

    await runMigrations(store, CACHE_SCHEMA_VERSION + 1);
    await clearCache(store);

    const second = await render(
      <ThemePreferenceProvider store={store}>
        <ThemeProbe />
      </ThemePreferenceProvider>,
    );

    await waitFor(() => {
      expect(second.getByTestId('preference').props.children).toBe('light');
    });
  });

  it('defaults cleanly to dark and still switches in memory when runtime is unavailable', async () => {
    const failed = Promise.reject(new Error('runtime unavailable'));
    void failed.catch(() => {});
    __resetAppRuntimeForTests(failed);

    const { getByTestId } = await render(
      <ThemePreferenceProvider>
        <ThemeProbe />
      </ThemePreferenceProvider>,
    );

    expect(getByTestId('preference').props.children).toBe('dark');
    await fireEvent.press(getByTestId('set-light'));
    expect(getByTestId('preference').props.children).toBe('light');
    expect(getByTestId('resolved').props.children).toBe('light');
    expect(getByTestId('theme-name').props.children).toBe('light');
  });

  it('falls back safely outside ThemePreferenceProvider', async () => {
    const { getByTestId } = await render(<ThemeProbe />);
    expect(getByTestId('preference').props.children).toBe('dark');
    expect(getByTestId('resolved').props.children).toBe('dark');
    expect(getByTestId('theme-name').props.children).toBe('dark');
  });
});

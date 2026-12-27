/**
 * Composition-root smoke tests (repo-8b5h).
 */
import React from 'react';
import { Pressable, Text } from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient } from '@tanstack/react-query';

import { READER_SAVED_KEY, useReaderLibrary } from '@/features/saved';
import { useThemeName, useThemePreference } from '@/ui/tokens';
import { AppProviders, useAppRuntime } from './AppProviders';
import { __resetAppRuntimeForTests, type AppRuntime } from './create-app-runtime';

function Probe() {
  const runtime = useAppRuntime();
  return <Text testID="stamp">{runtime ? 'ready' : 'missing'}</Text>;
}

function ThemeProbe() {
  const { preference, setPreference } = useThemePreference();
  const themeName = useThemeName();
  return (
    <>
      <Text testID="theme-pref">{preference}</Text>
      <Text testID="theme-active">{themeName}</Text>
      <Pressable testID="theme-dark" onPress={() => setPreference('dark')} />
    </>
  );
}

function LibraryProbe() {
  const { isSaved, toggleSaved } = useReaderLibrary();
  return (
    <>
      <Text testID="lib-saved">{isSaved('entity', 'e1') ? 'yes' : 'no'}</Text>
      <Pressable
        testID="lib-toggle"
        onPress={() =>
          toggleSaved({
            id: 'e1',
            kind: 'entity',
            title: 'Bethel AME Church',
            route: '/entity/e1',
          })
        }
      />
    </>
  );
}

function makeFakeRuntime(): AppRuntime {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    store: {
      getMeta: async () => undefined,
      setMeta: async () => {},
      getUserState: async () => undefined,
      setUserState: async () => {},
      deleteUserState: async () => {},
      delete: async () => {},
      // minimal stubs — not exercised by this smoke
    } as unknown as AppRuntime['store'],
    queryClient,
    persister: {
      persistClient: async () => {},
      restoreClient: async () => undefined,
      removeClient: async () => {},
    },
    transport: {
      readJson: async () => ({ kind: 'ok', status: 200, data: {} }),
    } as unknown as AppRuntime['transport'],
    releaseCache: {
      getActiveStamp: async () => 'rel',
      applyReleaseStamp: async () => 0,
      read: async () => undefined,
      write: async () => {},
    } as unknown as AppRuntime['releaseCache'],
    bootstrapSync: { sync: async () => ({ status: 'unchanged', stamp: 'rel' }) },
    connectivity: {
      getState: () => 'online',
      isOnline: () => true,
      subscribe: () => () => {},
    },
    run: async (fn) => fn(new AbortController().signal),
    lastBootstrapSync: null,
  };
}

describe('AppProviders', () => {
  afterEach(() => {
    __resetAppRuntimeForTests(null);
  });

  it('provides the injected runtime to children', async () => {
    const runtime = makeFakeRuntime();
    render(
      <AppProviders runtime={runtime}>
        <Probe />
      </AppProviders>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('stamp').props.children).toBe('ready');
    });
  });

  it('logs and still mounts children when async init fails', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const failed = Promise.reject(new Error('sqlite open failed'));
    // Prevent Jest unhandled-rejection noise; AppProviders still awaits the same rejection.
    void failed.catch(() => {});
    __resetAppRuntimeForTests(failed);

    render(
      <AppProviders>
        <Text testID="shell">shell</Text>
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('shell')).toBeTruthy();
    });
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('AppProviders init failed'),
      expect.anything(),
    );
    warn.mockRestore();
  });

  it('suppresses dev-setup console.warn calls when __DEV__ is false', async () => {
    const g = globalThis as unknown as { __DEV__: boolean };
    const prevDev = g.__DEV__;
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const failed = Promise.reject(new Error('sqlite open failed'));
    void failed.catch(() => {});
    __resetAppRuntimeForTests(failed);

    try {
      g.__DEV__ = false;
      render(
        <AppProviders>
          <Text testID="shell-prod">shell</Text>
        </AppProviders>,
      );

      await waitFor(() => {
        expect(screen.getByTestId('shell-prod')).toBeTruthy();
      });
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(warn).not.toHaveBeenCalled();
    } finally {
      g.__DEV__ = prevDev;
      warn.mockRestore();
    }
  });

  it('shares ThemePreferenceProvider state across children and persists to runtime user_state', async () => {
    const setUserState = jest.fn(async () => {});
    const base = makeFakeRuntime();
    const runtime: AppRuntime = {
      ...base,
      store: {
        ...base.store,
        setUserState,
      },
    };

    await render(
      <AppProviders runtime={runtime}>
        <ThemeProbe />
      </AppProviders>,
    );

    expect(screen.getByTestId('theme-pref').props.children).toBe('dark');
    await fireEvent.press(screen.getByTestId('theme-dark'));
    expect(screen.getByTestId('theme-pref').props.children).toBe('dark');
    expect(screen.getByTestId('theme-active').props.children).toBe('dark');
    await waitFor(() => {
      expect(setUserState).toHaveBeenCalledWith('ui.theme_preference_v1', 'dark');
    });
  });

  it('shares ReaderLibraryProvider state across children and persists to runtime user_state', async () => {
    const setUserState = jest.fn(async () => {});
    const base = makeFakeRuntime();
    const runtime: AppRuntime = {
      ...base,
      store: {
        ...base.store,
        setUserState,
      },
    };

    await render(
      <AppProviders runtime={runtime}>
        <LibraryProbe />
      </AppProviders>,
    );

    expect(screen.getByTestId('lib-saved').props.children).toBe('no');
    await fireEvent.press(screen.getByTestId('lib-toggle'));
    expect(screen.getByTestId('lib-saved').props.children).toBe('yes');
    await waitFor(() => {
      expect(setUserState).toHaveBeenCalledWith(
        READER_SAVED_KEY,
        expect.stringContaining('"Bethel AME Church"'),
      );
    });
  });
});

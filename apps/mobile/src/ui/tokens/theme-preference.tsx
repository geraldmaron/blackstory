/**
 * Persisted in-app theme preference (`system` | `light` | `dark`).
 *
 * Reads and writes `ui.theme_preference_v1` in the persistent `user_state` table via
 * `getAppRuntime()` (with automatic one-time fallback migration from legacy `cache_meta`),
 * so cache rebuilds and `clearCache()` never reset the reader's theme choice. Degrades cleanly
 * when the runtime is unavailable (such as isolated unit tests or degraded boots).
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme, type ColorSchemeName } from 'react-native';

import {
  readUserStateWithLegacyFallback,
  writeUserState,
  type UserStateCapableStore,
} from '@/data';
import { getAppRuntime } from '@/runtime/create-app-runtime';

import type { ThemeName } from './generated/colors.generated';

export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_PREFERENCE_KEY = 'ui.theme_preference_v1';

export type ThemePreferenceStore = UserStateCapableStore;

export interface ThemePreferenceContextValue {
  readonly preference: ThemePreference;
  readonly setPreference: (next: ThemePreference) => void;
  readonly resolvedTheme: ThemeName;
}

export interface ThemePreferenceProviderProps {
  readonly children: ReactNode;
  /** Optional store injection for tests and injected-runtime composition roots. */
  readonly store?: ThemePreferenceStore;
}

/** Validates stored preference values, falling back to `'dark'` (Night Stage default). */
export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'dark';
}

/**
 * Resolves theme from an OS color scheme value. Dark-first (Night Stage) when
 * unspecified, honoring explicit OS `light` when the user chooses `'system'`.
 */
export function resolveThemeName(scheme: ColorSchemeName | null | undefined): ThemeName {
  if (scheme === 'light') return 'light';
  return 'dark';
}

/** Resolves an effective light/dark theme name from the user's preference and OS color scheme. */
export function resolveThemePreference(
  preference: ThemePreference,
  scheme: ColorSchemeName | null | undefined,
): ThemeName {
  if (preference === 'light' || preference === 'dark') return preference;
  return resolveThemeName(scheme);
}

const ThemePreferenceContext = createContext<ThemePreferenceContextValue | null>(null);

const noopSetPreference: (next: ThemePreference) => void = () => {};

/** Internal hook used by `useThemeName` to read provider state without throwing outside it. */
export function useThemePreferenceContext(): ThemePreferenceContextValue | null {
  return useContext(ThemePreferenceContext);
}

export function ThemePreferenceProvider({ children, store }: ThemePreferenceProviderProps) {
  const [preference, setPreferenceState] = useState<ThemePreference>('dark');
  const systemScheme = useColorScheme();
  // Prevents a late-resolving cold-start read from overwriting an explicit user selection.
  const userSelectedRef = useRef(false);

  useEffect(() => {
    let canceled = false;
    const read = store
      ? readUserStateWithLegacyFallback(store, THEME_PREFERENCE_KEY)
      : getAppRuntime().then(({ store: runtimeStore }) =>
          readUserStateWithLegacyFallback(runtimeStore, THEME_PREFERENCE_KEY),
        );

    void read
      .then((raw) => {
        if (canceled || userSelectedRef.current) return;
        const parsed = parseThemePreference(raw);
        if (parsed !== 'dark') {
          setPreferenceState(parsed);
        }
      })
      .catch(() => {
        // Runtime or SQLite may be unavailable in tests or degraded boots; stay on 'dark'.
      });

    return () => {
      canceled = true;
    };
  }, [store]);

  const setPreference = useCallback(
    (next: ThemePreference) => {
      userSelectedRef.current = true;
      setPreferenceState(next);
      const write = store
        ? writeUserState(store, THEME_PREFERENCE_KEY, next)
        : getAppRuntime().then(({ store: runtimeStore }) =>
            writeUserState(runtimeStore, THEME_PREFERENCE_KEY, next),
          );
      void write.catch(() => {
        // Persistence is best-effort; keep the in-memory preference for this session.
      });
    },
    [store],
  );

  const resolvedTheme = resolveThemePreference(preference, systemScheme);

  const value = useMemo<ThemePreferenceContextValue>(
    () => ({
      preference,
      setPreference,
      resolvedTheme,
    }),
    [preference, setPreference, resolvedTheme],
  );

  return (
    <ThemePreferenceContext.Provider value={value}>{children}</ThemePreferenceContext.Provider>
  );
}

/**
 * Reads and updates the active in-app theme preference. Outside `ThemePreferenceProvider`,
 * falls back cleanly to `'system'` and the OS color scheme.
 */
export function useThemePreference(): ThemePreferenceContextValue {
  const ctx = useContext(ThemePreferenceContext);
  if (ctx) return ctx;
  return {
    preference: 'dark',
    setPreference: noopSetPreference,
    resolvedTheme: 'dark',
  };
}

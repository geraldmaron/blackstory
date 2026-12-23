/**
 * Persisted in-app theme preference (`system` | `light` | `dark`).
 *
 * Reads and writes `ui.theme_preference_v1` in the app's local SQLite metadata store via
 * `getAppRuntime()` (same pattern as `opening-seen.ts`). Degrades cleanly to `'system'`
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

import { getAppRuntime } from '@/runtime/create-app-runtime';

import type { ThemeName } from './generated/colors.generated';

export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_PREFERENCE_KEY = 'ui.theme_preference_v1';

export interface ThemePreferenceStore {
  getMeta(key: string): Promise<string | undefined>;
  setMeta(key: string, value: string): Promise<void>;
}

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

/** Validates stored preference values, falling back to `'system'` for anything unrecognized. */
export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') return raw;
  return 'system';
}

/**
 * Resolves theme from an OS color scheme value. Matches web bootstrap:
 * explicit `light` / `dark` when set; Archive Paper (light) when null or
 * unspecified — no v5 dark-cockpit default outside the map plate
 * (`docs/decisions-carryover.md`, "Map stack": the fixed dark register is
 * scoped to the map plate).
 */
export function resolveThemeName(scheme: ColorSchemeName | null | undefined): ThemeName {
  if (scheme === 'dark') return 'dark';
  return 'light';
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
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const systemScheme = useColorScheme();
  // Prevents a late-resolving cold-start read from overwriting an explicit user selection.
  const userSelectedRef = useRef(false);

  useEffect(() => {
    let canceled = false;
    const read = store
      ? store.getMeta(THEME_PREFERENCE_KEY)
      : getAppRuntime().then(({ store: runtimeStore }) =>
          runtimeStore.getMeta(THEME_PREFERENCE_KEY),
        );

    void read
      .then((raw) => {
        if (canceled || userSelectedRef.current) return;
        const parsed = parseThemePreference(raw);
        if (parsed !== 'system') {
          setPreferenceState(parsed);
        }
      })
      .catch(() => {
        // Runtime or SQLite may be unavailable in tests or degraded boots; stay on 'system'.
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
        ? store.setMeta(THEME_PREFERENCE_KEY, next)
        : getAppRuntime().then(({ store: runtimeStore }) =>
            runtimeStore.setMeta(THEME_PREFERENCE_KEY, next),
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
  const systemScheme = useColorScheme();
  if (ctx) return ctx;
  return {
    preference: 'system',
    setPreference: noopSetPreference,
    resolvedTheme: resolveThemeName(systemScheme),
  };
}

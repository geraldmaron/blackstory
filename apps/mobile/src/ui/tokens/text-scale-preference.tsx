/**
 * Persisted in-app text-scale preference (`0.85x` to `1.5x`, default `1.0x`).
 *
 * Compounds cleanly with iOS/Android Dynamic Type (`allowFontScaling` stays true on `<Text>`)
 * and responds to hardware keyboard zoom commands (`⌘+` / `⌘=` / `⌘-` / `⌘0` on iPadOS and
 * macOS "Designed for iPad" via `plugins/with-text-scale-shortcuts.js`, plus `⌘`/`Ctrl` +
 * `+`/`=`/`-`/`0` on web). Persisted in `user_state` (`ui.text_scale_v1`) so cache clears
 * never reset the reader's chosen text size.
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
import { DeviceEventEmitter, Platform } from 'react-native';

import {
  readUserStateWithLegacyFallback,
  writeUserState,
  type UserStateCapableStore,
} from '@/data';
import { getAppRuntime } from '@/runtime/create-app-runtime';

export const TEXT_SCALE_STEPS = [0.85, 0.92, 1.0, 1.1, 1.2, 1.35, 1.5] as const;
export type TextScaleStep = (typeof TEXT_SCALE_STEPS)[number];

export const DEFAULT_TEXT_SCALE: TextScaleStep = 1.0;
export const TEXT_SCALE_PREFERENCE_KEY = 'ui.text_scale_v1';
export const TEXT_SCALE_COMMAND_EVENT = 'blackstory:textScaleCommand';

export type TextScaleCommandAction = 'increase' | 'decrease' | 'reset';

export interface TextScaleContextValue {
  readonly scale: TextScaleStep;
  readonly percentLabel: string;
  readonly canDecrease: boolean;
  readonly canIncrease: boolean;
  readonly setScale: (next: TextScaleStep) => void;
  readonly stepUp: () => void;
  readonly stepDown: () => void;
  readonly reset: () => void;
}

export interface TextScaleProviderProps {
  readonly children: ReactNode;
  /** Optional store injection for tests and injected-runtime composition roots. */
  readonly store?: UserStateCapableStore;
}

/** Snaps any stored numeric value to the nearest supported step, falling back to `1.0`. */
export function parseTextScale(raw: string | null | undefined): TextScaleStep {
  if (!raw) return DEFAULT_TEXT_SCALE;
  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed)) return DEFAULT_TEXT_SCALE;
  let closest: TextScaleStep = DEFAULT_TEXT_SCALE;
  let bestDiff = Number.POSITIVE_INFINITY;
  for (const step of TEXT_SCALE_STEPS) {
    const diff = Math.abs(step - parsed);
    if (diff < bestDiff) {
      bestDiff = diff;
      closest = step;
    }
  }
  return closest;
}

export function nextTextScaleStep(current: TextScaleStep, delta: -1 | 1): TextScaleStep {
  const index = TEXT_SCALE_STEPS.indexOf(current);
  const safeIndex = index === -1 ? TEXT_SCALE_STEPS.indexOf(DEFAULT_TEXT_SCALE) : index;
  const target = Math.max(0, Math.min(TEXT_SCALE_STEPS.length - 1, safeIndex + delta));
  return TEXT_SCALE_STEPS[target];
}

export function formatTextScalePercent(scale: TextScaleStep): string {
  return `${Math.round(scale * 100)}%`;
}

const TextScaleContext = createContext<TextScaleContextValue | null>(null);

const DEFAULT_CONTEXT: TextScaleContextValue = {
  scale: DEFAULT_TEXT_SCALE,
  percentLabel: formatTextScalePercent(DEFAULT_TEXT_SCALE),
  canDecrease: true,
  canIncrease: true,
  setScale: () => {},
  stepUp: () => {},
  stepDown: () => {},
  reset: () => {},
};

/** Safe read-only hook for `<Text>`: returns `1.0` when rendered outside `TextScaleProvider`. */
export function useTextScaleValue(): TextScaleStep {
  const ctx = useContext(TextScaleContext);
  return ctx ? ctx.scale : DEFAULT_TEXT_SCALE;
}

/** Full text-scale controls for Appearance / Settings and keyboard-shortcut consumers. */
export function useTextScale(): TextScaleContextValue {
  const ctx = useContext(TextScaleContext);
  return ctx ?? DEFAULT_CONTEXT;
}

export function TextScaleProvider({ children, store }: TextScaleProviderProps) {
  const [scale, setScaleState] = useState<TextScaleStep>(DEFAULT_TEXT_SCALE);
  const userSelectedRef = useRef(false);

  useEffect(() => {
    let canceled = false;
    const read = store
      ? readUserStateWithLegacyFallback(store, TEXT_SCALE_PREFERENCE_KEY)
      : getAppRuntime().then(({ store: runtimeStore }) =>
          readUserStateWithLegacyFallback(runtimeStore, TEXT_SCALE_PREFERENCE_KEY),
        );

    void read
      .then((raw) => {
        if (canceled || userSelectedRef.current) return;
        const parsed = parseTextScale(raw);
        if (parsed !== DEFAULT_TEXT_SCALE) {
          setScaleState(parsed);
        }
      })
      .catch(() => {
        // Runtime or SQLite may be unavailable in tests or degraded boots; stay at 1.0.
      });

    return () => {
      canceled = true;
    };
  }, [store]);

  const persistScale = useCallback(
    (next: TextScaleStep) => {
      const write = store
        ? writeUserState(store, TEXT_SCALE_PREFERENCE_KEY, String(next))
        : getAppRuntime().then(({ store: runtimeStore }) =>
            writeUserState(runtimeStore, TEXT_SCALE_PREFERENCE_KEY, String(next)),
          );
      void write.catch(() => {
        // Non-fatal; in-memory state still updates immediately.
      });
    },
    [store],
  );

  const setScale = useCallback(
    (next: TextScaleStep) => {
      userSelectedRef.current = true;
      setScaleState(next);
      persistScale(next);
    },
    [persistScale],
  );

  const stepUp = useCallback(() => {
    userSelectedRef.current = true;
    setScaleState((prev) => {
      const next = nextTextScaleStep(prev, 1);
      if (next !== prev) persistScale(next);
      return next;
    });
  }, [persistScale]);

  const stepDown = useCallback(() => {
    userSelectedRef.current = true;
    setScaleState((prev) => {
      const next = nextTextScaleStep(prev, -1);
      if (next !== prev) persistScale(next);
      return next;
    });
  }, [persistScale]);

  const reset = useCallback(() => {
    setScale(DEFAULT_TEXT_SCALE);
  }, [setScale]);

  // Native iOS / iPadOS / macOS ("Designed for iPad") hardware-keyboard shortcuts via
  // plugins/with-text-scale-shortcuts.js (`⌘+`, `⌘=`, `⌘-`, `⌘0`).
  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener(
      TEXT_SCALE_COMMAND_EVENT,
      (payload?: { action?: TextScaleCommandAction }) => {
        if (payload?.action === 'increase') stepUp();
        else if (payload?.action === 'decrease') stepDown();
        else if (payload?.action === 'reset') reset();
      },
    );
    return () => subscription.remove();
  }, [stepUp, stepDown, reset]);

  // Web keyboard shortcuts (`⌘`/`Ctrl` + `+`/`=`/`-`/`0`).
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        stepUp();
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault();
        stepDown();
      } else if (event.key === '0') {
        event.preventDefault();
        reset();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepUp, stepDown, reset]);

  const value = useMemo<TextScaleContextValue>(
    () => ({
      scale,
      percentLabel: formatTextScalePercent(scale),
      canDecrease: scale > TEXT_SCALE_STEPS[0],
      canIncrease: scale < TEXT_SCALE_STEPS[TEXT_SCALE_STEPS.length - 1],
      setScale,
      stepUp,
      stepDown,
      reset,
    }),
    [scale, setScale, stepUp, stepDown, reset],
  );

  return <TextScaleContext.Provider value={value}>{children}</TextScaleContext.Provider>;
}

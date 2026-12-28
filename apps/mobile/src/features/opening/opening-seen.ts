/**
 * First-party local onboarding flags kept in persistent `user_state` (with one-time fallback
 * from legacy `cache_meta`): no account, no tracking, nothing sent off-device, and never
 * wiped by cache schema rebuilds or `clearCache()`.
 */
import { readUserStateWithLegacyFallback, writeUserState } from '@/data';
import { getAppRuntime } from '@/runtime';

export const OPENING_SEEN_KEY = 'opening.seen_v1';
export const WELCOME_DISMISSED_KEY = 'welcome.dismissed_v1';

export async function hasSeenOpening(): Promise<boolean> {
  const { store } = await getAppRuntime();
  return Boolean(await readUserStateWithLegacyFallback(store, OPENING_SEEN_KEY));
}

export async function markOpeningSeen(): Promise<void> {
  const { store } = await getAppRuntime();
  await writeUserState(store, OPENING_SEEN_KEY, '1');
}

export async function hasDismissedWelcome(): Promise<boolean> {
  const { store } = await getAppRuntime();
  return Boolean(await readUserStateWithLegacyFallback(store, WELCOME_DISMISSED_KEY));
}

export async function markWelcomeDismissed(): Promise<void> {
  const { store } = await getAppRuntime();
  await writeUserState(store, WELCOME_DISMISSED_KEY, '1');
}

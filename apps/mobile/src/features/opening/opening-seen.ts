/**
 * First-party local onboarding flags kept in SQLite cache metadata: no account, no tracking,
 * nothing sent off-device.
 */
import { getAppRuntime } from '@/runtime';

export const OPENING_SEEN_KEY = 'opening.seen_v1';
export const WELCOME_DISMISSED_KEY = 'welcome.dismissed_v1';

export async function hasSeenOpening(): Promise<boolean> {
  const { store } = await getAppRuntime();
  return Boolean(await store.getMeta(OPENING_SEEN_KEY));
}

export async function markOpeningSeen(): Promise<void> {
  const { store } = await getAppRuntime();
  await store.setMeta(OPENING_SEEN_KEY, '1');
}

export async function hasDismissedWelcome(): Promise<boolean> {
  const { store } = await getAppRuntime();
  return Boolean(await store.getMeta(WELCOME_DISMISSED_KEY));
}

export async function markWelcomeDismissed(): Promise<void> {
  const { store } = await getAppRuntime();
  await store.setMeta(WELCOME_DISMISSED_KEY, '1');
}

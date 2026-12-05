import { createSingleFlight } from './live-catalog-cache';

const ACTIVE_RELEASE_POINTER_TTL_MS = 30_000;
const EXPIRED_REFRESH_ERROR = '[public-data] active release refresh exceeded freshness window';

/**
 * One authoritative public pointer read per runtime on a cold or expired memo. Freshness is
 * measured from the start of the read, not its completion; a missing or failed refresh never
 * serves the previous pointer. No shared/Next cache or admin/publisher caller uses this memo.
 */
export function createActiveReleasePointerMemo<T>(
  load: () => Promise<T | undefined>,
  now: () => number = Date.now,
) {
  const singleFlight = createSingleFlight();
  let memo: { value: T; expiresAtMs: number } | undefined;
  let flightDeadline: number | undefined;

  function getActiveRelease(): Promise<T | undefined> {
    const startedAt = now();
    if (memo && memo.expiresAtMs > startedAt) return Promise.resolve(memo.value);
    memo = undefined;
    // An overlong query must neither attract more waiters nor start a parallel refresh.
    if (flightDeadline !== undefined && flightDeadline <= startedAt) {
      return Promise.reject(new Error(EXPIRED_REFRESH_ERROR));
    }
    return singleFlight('active-release-pointer', async () => {
      const expiresAtMs = startedAt + ACTIVE_RELEASE_POINTER_TTL_MS;
      flightDeadline = expiresAtMs;
      try {
        const value = await load();
        if (expiresAtMs <= now()) {
          throw new Error(EXPIRED_REFRESH_ERROR);
        }
        if (value !== undefined) memo = { value, expiresAtMs };
        return value;
      } finally {
        flightDeadline = undefined;
      }
    });
  }
  // Optional record enhancements must not start or wait on a refresh.
  return Object.assign(getActiveRelease, {
    peek: (): T | undefined => (memo && memo.expiresAtMs > now() ? memo.value : undefined),
  });
}

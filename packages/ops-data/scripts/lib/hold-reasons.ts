/**
 * Why a record is not published. Every hold names who acts next, so "held" is never a resting
 * place: AI retries `kept_live:` and `retry:`, and only the closed `human:` list waits for a person.
 */
export const HUMAN_HOLD_CODES = [
  /** A private or living person, a residence, a minor or a named victim's family. */
  'privacy',
  /** Merging, renaming, hiding or removing a record. */
  'identity',
  /** Wrongdoing by a named person that sources dispute. */
  'wrongdoing',
  /** A contradiction in live text that primary, secondary and tertiary review did not settle. */
  'unresolved-contradiction',
] as const;

export const HOLD_RETRY_DAYS = 180;

const PATTERN = new RegExp(
  `^(?:human:(?:${HUMAN_HOLD_CODES.join('|')})|kept_live|retry): \\S`,
  'u',
);

export function assertHoldReason(reason: string | null | undefined): void {
  if (!PATTERN.test(reason ?? ''))
    throw new Error(
      `a hold needs a reason starting with "kept_live: ", "retry: " or ` +
        `${HUMAN_HOLD_CODES.map((code) => `"human:${code}: "`).join(', ')}; got "${reason ?? ''}"`,
    );
}

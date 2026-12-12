/**
 * Two small things the header and the night pages share without a React tree between them: the
 * "where you are" readout the stage writes and the header prints, and a press of "Near me" that
 * has to survive the navigation to `/near`. Both live in memory only. Nothing here is written to
 * the address, to storage or to a log, so a reader's position never leaves the page.
 */
export type Readout = { readonly name: string; readonly coords: string };

let readout: Readout = { name: 'United States', coords: '' };
const listeners = new Set<() => void>();

export const nightReadout = {
  get: (): Readout => readout,
  set(next: Readout): void {
    if (next.name === readout.name && next.coords === readout.coords) return;
    readout = next;
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

/** What a press asked Nearby to open on: the reader's own position, or a named place. */
export type NearRequest =
  | { readonly kind: 'locate' }
  | {
      readonly kind: 'place';
      readonly name: string;
      readonly c: readonly [number, number];
      /** What the list is ordered from, when it is not the middle of a town. */
      readonly note?: string;
      /** The id of the record the request came from, left out of its own list. */
      readonly from?: string;
    };

let pending: { readonly request: NearRequest; readonly at: number } | null = null;
/** A held request outlives only the navigation its press started, never a later visit. */
const HOLD_MS = 4000;
let handler: ((request: NearRequest) => void) | null = null;

/** Handled at once when Nearby is on screen; otherwise held for the navigation that follows. */
export function askNear(request: NearRequest): void {
  if (handler) handler(request);
  else pending = { request, at: Date.now() };
}

/** True while a press is waiting for Nearby to mount. */
export const nearRequestHeld = (): boolean => !!pending && Date.now() - pending.at < HOLD_MS;

/**
 * Nearby's subscription. A request made just before it mounted is delivered once; a reload or a
 * direct visit to `/near` has none.
 */
export function onNearRequest(next: (request: NearRequest) => void): () => void {
  handler = next;
  const held = pending;
  pending = null;
  if (held && Date.now() - held.at < HOLD_MS) next(held.request);
  return () => {
    if (handler === next) handler = null;
  };
}

/**
 * The bar's search, as a real search: the one free-text search on the site, on every route.
 *
 * Off Explore this slot used to be an anchor to /records: it looked exactly like Explore's
 * search field, in the same place, at the same size, and typing into it was impossible because
 * it was a link. On twelve of the thirteen rooms the only way to search was to navigate away
 * first. This makes it a live combobox instead, so a reader types where the search box is and
 * sees matching records under the cursor.
 *
 * The results come from the same `/search/api` endpoint the search room uses, so the ranking a
 * reader sees here is the ranking they get on the results page, and the guardrails and rate
 * limits are the endpoint's rather than a second implementation's.
 *
 * When the route carries `?q` the field is prefilled with it, so the field always shows what the
 * page below it was searched for.
 *
 * It owns `⌘K` and `/`, and that is not a convenience. The palette's own opener
 * lives inside `CommandPalette`, which only Explore mounts, so on the other twelve rooms the
 * shortcut the bar advertises did nothing at all — including on the root error boundary, where a
 * thrown segment leaves search as the only way out of the page. The handler below is deliberately
 * a shell-level listener rather than something a room opts into, because the room is exactly what
 * is not rendering when it matters most.
 */
'use client';

import React, { useCallback, useEffect, useSyncExternalStore } from 'react';
import { isTypingTarget, matchesPaletteOpen } from '../../lib/keyboard/bindings';
import {
  getPaletteSeed,
  getServerPaletteSeed,
  subscribeToPaletteSeed,
} from '../../lib/shell/palette-seed';
import { fetchWithRequestIntegrity } from '../../lib/request-integrity/client';
import { TypeaheadCombobox, type TypeaheadSuggestion } from '../typeahead/TypeaheadCombobox';
import { instrumentRecordHref } from '../../lib/place/place-slug';

void React;

/** The input's id, and the handle the shortcut handler focuses it by. */
export const BAR_SEARCH_INPUT_ID = 'bar-search';

/**
 * Suggestions, not the results page: eight rows fit the list, and the facet counts the endpoint
 * computes for the full results page were most of every response (about 46KB of 54KB).
 */
const SUGGESTION_PAGE_SIZE = 8;

export type CommandBarSearchProps = {
  /** Reads as a promise the surface can keep: the count is only shown where it is known. */
  readonly placeholder: string;
  /** The route's `?q`, when it carries one. */
  readonly query?: string | undefined;
};

type SearchApiResult = {
  readonly id?: unknown;
  readonly displayName?: unknown;
  readonly kind?: unknown;
  readonly jurisdictionState?: unknown;
  readonly matchedText?: unknown;
  /**
   * Set server-side only for a law/case result the legal catalog could resolve by exact title
   * match. Absent — never `undefined` explicitly — for everything else, including
   * a law/case result that DIDN'T resolve: those still fall through to `recordHrefFrom` below,
   * which sends them to `/law` exactly as before this field existed.
   */
  readonly href?: unknown;
};

/**
 * The search index keys records as `releaseId:entityId`, and the entity route is keyed by the
 * entity id alone. Standable kinds open Place; people and statutes go to those rooms.
 */
/** What a suggestion is and where: "place · Virginia". Two Bethel AME churches differ by state. */
export function secondaryFor(result: SearchApiResult): string | undefined {
  const parts = [result.kind, result.jurisdictionState].filter(
    (part): part is string => typeof part === 'string' && part.length > 0,
  );
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

function recordHrefFrom(id: string, kind: string | undefined, displayName: string): string {
  const entityId = id.includes(':') ? id.slice(id.lastIndexOf(':') + 1) : id;
  return instrumentRecordHref({
    id: entityId,
    displayName,
    kind: kind ?? 'place',
  });
}

export function CommandBarSearch({ placeholder, query }: CommandBarSearchProps) {
  const seed = useSyncExternalStore(subscribeToPaletteSeed, getPaletteSeed, getServerPaletteSeed);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // Escape on an empty field puts the search back to rest; with a query it only closes the list.
      if (event.key === 'Escape') {
        const field = event.target;
        if (field instanceof HTMLInputElement && field.id === BAR_SEARCH_INPUT_ID && !field.value) {
          field.blur();
        }
        return;
      }
      if (!matchesPaletteOpen(event)) return;
      // `/` is a character before it is a shortcut. Yielding to whatever the reader is already
      // typing into is what keeps this from firing inside the correction form's own fields.
      if (isTypingTarget(event.target)) return;
      const input = document.getElementById(BAR_SEARCH_INPUT_ID);
      if (!(input instanceof HTMLInputElement)) return;
      // Without preventDefault a bare `/` lands in the field it just focused, and the reader's
      // first real keystroke arrives after a slash they did not type.
      event.preventDefault();
      input.focus();
      // Select rather than clear: on the 404 the field already holds the seeded path, and a
      // reader who wants to replace it types over the selection while one who wants to edit it
      // presses an arrow key. Clearing would throw away the only guess the surface has.
      input.select();
    }

    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const suggestRemote = useCallback(
    async (query: string, signal: AbortSignal): Promise<readonly TypeaheadSuggestion[]> => {
      const response = await fetchWithRequestIntegrity(
        `/search/api?q=${encodeURIComponent(query)}&pageSize=${SUGGESTION_PAGE_SIZE}&facets=0`,
        { headers: { accept: 'application/json' }, signal },
      );
      if (!response.ok) {
        // Thrown, not swallowed. Returning `[]` here is what made a 429 read as an empty archive:
        // the endpoint's anonymous quota is a per-minute window, so the reader most likely to be
        // told "no matches" was the one searching hardest.
        throw new Error(`search_unavailable_${response.status}`);
      }
      const payload: unknown = await response.json();
      const results =
        typeof payload === 'object' &&
        payload !== null &&
        Array.isArray((payload as { results?: unknown }).results)
          ? (payload as { results: readonly SearchApiResult[] }).results
          : [];

      return results.flatMap((result) => {
        if (typeof result.id !== 'string' || typeof result.displayName !== 'string') {
          return [];
        }
        const secondary = secondaryFor(result);
        return [
          {
            id: result.id,
            primary: result.displayName,
            ...(secondary ? { secondary } : {}),
            href:
              typeof result.href === 'string'
                ? result.href
                : recordHrefFrom(
                    result.id,
                    typeof result.kind === 'string' ? result.kind : undefined,
                    result.displayName,
                  ),
          },
        ];
      });
    },
    [],
  );

  return (
    /* A real GET form, because Enter has to mean something. The field advertises
       `enterKeyHint="search"` and, unwrapped, a reader who typed a phrase and pressed Enter got
       nothing at all — on the twelve rooms where this is the only search, that was the whole
       search. Submitting lands on `/records`, which owns the full result list, its facets and
       pagination, and reads `q` from the URL.

       The combobox only calls `preventDefault` on Enter when a suggestion is highlighted, so
       arrow-then-Enter still opens that record and plain Enter falls through to this submit. */
    <form
      action="/archive"
      method="get"
      role="search"
      aria-label="Site"
      className="ds-bar__search-form"
      data-ground="paper"
    >
      <TypeaheadCombobox
        /* The seed arrives from a client effect on the 404, after this component has already
           mounted holding an empty field, and `defaultValue` is read once. Keying on the seed and
           the query remounts the combobox so the new default takes, which is also what clears it
           when the reader navigates off the 404 or to a route without `?q`. */
        key={`${seed}|${query ?? ''}`}
        defaultValue={seed || query || ''}
        id={BAR_SEARCH_INPUT_ID}
        name="q"
        label="Search records, places and eras"
        hideLabel
        placeholder={placeholder}
        className="ds-bar__search"
        inputClassName="ds-bar__search-input"
        listLabel="Matching records"
        listClassName="ds-bar__search-list"
        minChars={2}
        suggestRemote={suggestRemote}
      />
    </form>
  );
}

/**
 * Places to offer while a reader types in a place field, from what the archive already holds: the
 * states, and every town a record is placed in. A state is offered whether or not it has records
 * (its count says so); a town only when a record names it. Nothing here leaves the browser.
 */
import { US_STATES } from '@repo/domain/map/geography';
import type { Light } from './lights';

export type PlaceSuggestion =
  | {
      readonly kind: 'state';
      readonly name: string;
      readonly code: string;
      readonly bbox: readonly [number, number, number, number];
    }
  | {
      readonly kind: 'town';
      /** "Durham, North Carolina", as the records spell it. */
      readonly name: string;
      readonly c: readonly [number, number];
      readonly n: number;
    };

const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const STATE_BY_CODE = new Map(US_STATES.map((state) => [state.postalCode, state.name]));

/** One spelling per town: "Durham, NC" and "Durham, North Carolina" are the same place. */
export function spelled(place: string): string {
  const parts = place.split(',').map((part) => part.trim());
  const last = parts.at(-1)!;
  const state = STATE_BY_CODE.get(last.toUpperCase());
  if (state && parts.length > 1) parts[parts.length - 1] = state;
  const name = parts.filter(Boolean).join(', ');
  // The records say both; a reader typing either means the city.
  return name === 'New York, New York' ? 'New York City, New York' : name;
}

/** Every place a reader can be offered, with its record count, built once per set of lights. */
export function placeIndex(lights: readonly Light[]): readonly PlaceSuggestion[] {
  const towns = new Map<string, { n: number; lng: number; lat: number }>();
  for (const light of lights) {
    const place = spelled(light.place);
    if (!place) continue;
    const town = towns.get(place) ?? { n: 0, lng: 0, lat: 0 };
    town.n += 1;
    town.lng += light.c[0];
    town.lat += light.c[1];
    towns.set(place, town);
  }
  // A state is offered without a count: the lights carry a place's name, not the state field
  // the Archive filters on, so a count from them would disagree with the list it opens.
  const states: PlaceSuggestion[] = US_STATES.map((state) => ({
    kind: 'state',
    name: state.name,
    code: state.postalCode,
    bbox: state.bbox,
  }));
  const stateNames = new Set(US_STATES.map((state) => state.name));
  const places: PlaceSuggestion[] = [...towns]
    // A record placed only to its state is that state, already offered.
    .filter(([name]) => !stateNames.has(name))
    .map(([name, t]) => ({ kind: 'town', name, c: [t.lng / t.n, t.lat / t.n], n: t.n }));
  return [...states, ...places];
}

/**
 * What to offer for `typed`, best first: a state named exactly (or by its postal code), then
 * states and towns whose name or any word of it starts with what was typed, more records first.
 */
export function suggestPlaces(
  typed: string,
  index: readonly PlaceSuggestion[],
  limit = 6,
): readonly PlaceSuggestion[] {
  const want = fold(typed);
  if (want.length < 2) return [];
  const scored: { place: PlaceSuggestion; score: number }[] = [];
  for (const place of index) {
    const name = fold(place.name);
    const head = fold(place.name.split(',')[0]!);
    let score = -1;
    if (place.kind === 'state' && (name === want || fold(place.code) === want)) score = 4;
    else if (head === want) score = 3;
    else if (name.startsWith(want) || head.startsWith(want)) score = 2;
    else if (` ${name}`.includes(` ${want}`)) score = 1;
    if (score < 0) continue;
    // A town a reader can go to needs a record in it; a state is offered even when empty.
    if (place.kind === 'town' && place.n === 0) continue;
    scored.push({ place, score });
  }
  return scored
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(b.place.kind === 'state') - Number(a.place.kind === 'state') ||
        (b.place.kind === 'town' ? b.place.n : 0) - (a.place.kind === 'town' ? a.place.n : 0) ||
        a.place.name.localeCompare(b.place.name),
    )
    .slice(0, limit)
    .map((entry) => entry.place);
}

/** A typed text that names one offered place outright: Enter goes there without a lookup. */
export function exactPlace(
  typed: string,
  suggestions: readonly PlaceSuggestion[],
): PlaceSuggestion | undefined {
  const want = fold(typed);
  // Best first, so "New York" is the state and "Durham" the town with the most records.
  return suggestions.find(
    (place) =>
      fold(place.name) === want ||
      fold(place.name.split(',')[0]!) === want ||
      (place.kind === 'state' && fold(place.code) === want),
  );
}

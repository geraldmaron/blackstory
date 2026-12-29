/**
 * Curated memorial name roll for the /memorial edition across web and mobile.
 *
 * Sourced from `memorial-name-archive.json` (built from
 * docs/research/police-violence-memorial-names.json and
 * docs/research/racial-terror-memorial-names.json — see
 * docs/research/memorial-names-wall.sources.json) plus the 10 verified legacy
 * supplemental entries not yet folded into the research JSONs.
 *
 * Every distinct person is keyed by composite identity (`name + year + place`)
 * so victims sharing a name across decades (e.g., Calvin McDowell in 1891 SC
 * and Calvin McDowell in 1892 Memphis, TN) are never silently collapsed, and
 * enslaved/post-emancipation victims recorded with a single name are preserved
 * with their documented year and place. Raw CSV/parenthetical strings are split
 * into clean human display names plus quiet archival alternate-spelling notes.
 */
import {
  MEMORIAL_NAMES as MEMORIAL_ARCHIVE_ENTRIES,
  MEMORIAL_NAMES_REQUIRED,
  isMemorialNamePlateEligible,
  type MemorialNameEntry,
} from './memorial-name-archive';

export { MEMORIAL_NAMES_REQUIRED, isMemorialNamePlateEligible };
export type { MemorialNameEntry };

/**
 * Curated calm handwriting font stack synchronized identically with native mobile
 * (`apps/mobile/src/ui/fonts.ts` — Caveat, Patrick Hand, Shadows Into Light).
 * One person always renders in the same quiet human hand on web and iOS/Android.
 */
export const MEMORIAL_HANDWRITING_FONT_VARS = [
  'var(--ds-font-hand-caveat)',
  'var(--ds-font-hand-patrick)',
  'var(--ds-font-hand-shadows)',
] as const;

/** Deterministic FNV-1a index shared identically between web and mobile. */
export function memorialHandIndex(
  name: string,
  poolSize: number = MEMORIAL_HANDWRITING_FONT_VARS.length,
): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < name.length; i += 1) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) % Math.max(1, poolSize);
}

export function memorialHandFontVar(name: string): string {
  return MEMORIAL_HANDWRITING_FONT_VARS[memorialHandIndex(name)]!;
}

export type MemorialDisplayEntry = {
  /** Composite identity key (`normalizedName|year|place`) preserving same-name victims. */
  readonly id: string;
  /** Clean human display name for inscription. */
  readonly name: string;
  readonly year?: number;
  readonly place?: string;
  /** Quiet archival alternate-spelling note when the source roll recorded variants. */
  readonly alternateNote?: string;
};

type CleanSplit = readonly { readonly name: string; readonly alternateNote?: string }[];

/**
 * Clean display formatting for the 11 raw CSV / parenthetical strings in the source roll,
 * preserving alternate spellings honestly as metadata rather than leaking parser syntax
 * into handwritten names.
 */
const RAW_NAME_CLEANUPS: Readonly<Record<string, CleanSplit>> = Object.freeze({
  'George(AKA Joe Coe) Smith': [{ name: 'George Smith', alternateNote: 'also known as Joe Coe' }],
  'Curtis And Burley, Garfield Brown': [{ name: 'Curtis, Burley, and Garfield Brown' }],
  'David,his Wife Andfour Children Walker': [{ name: 'David Walker, his wife, and four children' }],
  'Semore, Bodius (other Spellings: Semore, Rodius; Leamon, Rodium)': [
    { name: 'Bodius Semore', alternateNote: 'also recorded as Rodius Semore, Rodium Leamon' },
  ],
  'Miles(or Relius) Phifer': [
    { name: 'Miles Phifer', alternateNote: 'also recorded as Relius Phifer' },
  ],
  'Cupid(also Found As Cubrit Dixon) Dickson': [
    { name: 'Cupid Dickson', alternateNote: 'also recorded as Cubrit Dixon' },
  ],
  'Early, Thomas (aka Thomas Early, Jim Earlie)': [
    { name: 'Thomas Early', alternateNote: 'also recorded as Jim Earlie' },
  ],
  'John (or Harry Harrison) Harrison': [
    { name: 'John Harrison', alternateNote: 'also recorded as Harry Harrison' },
  ],
  'Johnny (or H. Varney) Cornish': [
    { name: 'Johnny Cornish', alternateNote: 'also recorded as H. Varney Cornish' },
  ],
  'Wright, Charles; Young, Albert And An Unidentified Black Man': [
    { name: 'Charles Wright' },
    { name: 'Albert Young' },
    { name: 'Unidentified Black Man' },
  ],
  'Reuben(also Found As Rubin Stacy) Stacey': [
    { name: 'Reuben Stacey', alternateNote: 'also recorded as Rubin Stacy' },
  ],
});

/**
 * Verified legacy supplemental entries curated before the shared archive JSON existed
 * (Depayne Middleton-Doctor is already in `memorial-name-archive.json` and removed here
 * to prevent duplication).
 */
const LEGACY_SUPPLEMENTAL_ENTRIES: readonly {
  readonly name: string;
  readonly year: number;
  readonly place: string;
}[] = Object.freeze([
  { name: 'Andrew Goodman', year: 1964, place: 'Neshoba County, Mississippi' },
  { name: 'Andrew Joseph III', year: 2014, place: 'Tampa, Florida' },
  { name: 'Antwon Rose II', year: 2018, place: 'East Pittsburgh, Pennsylvania' },
  { name: 'Jordan Davis', year: 2012, place: 'Jacksonville, Florida' },
  { name: 'Keith Scott', year: 2016, place: 'Charlotte, North Carolina' },
  { name: 'Michael Schwerner', year: 1964, place: 'Neshoba County, Mississippi' },
  { name: 'Renisha McBride', year: 2013, place: 'Dearborn Heights, Michigan' },
  { name: 'Rodney King', year: 1991, place: 'Los Angeles, California' },
  { name: 'Sharonda Coleman-Singleton', year: 2015, place: 'Charleston, South Carolina' },
  { name: 'Viola Liuzzo', year: 1965, place: 'Lowndes County, Alabama' },
]);

/**
 * Known cross-list duplicate variants in the raw research JSONs merged into one canonical
 * person entry while keeping the shorter recorded name as an archival alternate note.
 */
const CANONICAL_ENTRY_MERGES: Readonly<
  Record<string, { readonly canonicalName: string; readonly alternateNote: string }>
> = Object.freeze({
  'delano middleton|1968|orangeburg, south carolina': {
    canonicalName: 'Delano Herman Middleton',
    alternateNote: 'also recorded as Delano Middleton',
  },
});

function normalizeKeyPart(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function makeEntryId(name: string, year?: number, place?: string): string {
  return `${normalizeKeyPart(name)}|${year ?? ''}|${normalizeKeyPart(place ?? '')}`;
}

function buildMemorialEntries(): readonly MemorialDisplayEntry[] {
  const seenIds = new Set<string>();
  const indexById = new Map<string, number>();
  const out: MemorialDisplayEntry[] = [];

  const pushEntry = (rawName: string, year?: number, place?: string, alternateNote?: string) => {
    const cleanName = rawName.trim();
    if (!cleanName) return;
    const cleanPlace = place?.trim() || undefined;
    const rawId = makeEntryId(cleanName, year, cleanPlace);
    const merge = CANONICAL_ENTRY_MERGES[rawId];
    const resolvedName = merge ? merge.canonicalName : cleanName;
    const resolvedNote = merge
      ? [alternateNote, merge.alternateNote].filter(Boolean).join('; ')
      : alternateNote;
    const id = makeEntryId(resolvedName, year, cleanPlace);
    const existingIndex = indexById.get(id);
    if (existingIndex !== undefined) {
      if (resolvedNote && !out[existingIndex]!.alternateNote) {
        out[existingIndex] = { ...out[existingIndex]!, alternateNote: resolvedNote };
      }
      return;
    }
    if (seenIds.has(id)) return;
    seenIds.add(id);
    indexById.set(id, out.length);
    out.push({
      id,
      name: resolvedName,
      ...(year !== undefined ? { year } : {}),
      ...(cleanPlace ? { place: cleanPlace } : {}),
      ...(resolvedNote ? { alternateNote: resolvedNote } : {}),
    });
  };

  for (const entry of MEMORIAL_ARCHIVE_ENTRIES) {
    const cleaned = RAW_NAME_CLEANUPS[entry.name];
    if (cleaned) {
      for (const part of cleaned) {
        pushEntry(part.name, entry.year, entry.place, part.alternateNote);
      }
    } else {
      pushEntry(entry.name, entry.year, entry.place);
    }
  }

  for (const supp of LEGACY_SUPPLEMENTAL_ENTRIES) {
    // Only add if not already represented by name+year in archive
    const alreadyPresent = out.some(
      (existing) =>
        normalizeKeyPart(existing.name) === normalizeKeyPart(supp.name) &&
        existing.year === supp.year,
    );
    if (!alreadyPresent) {
      pushEntry(supp.name, supp.year, supp.place);
    }
  }

  return Object.freeze(out);
}

/** Complete, deduplicated-by-person memorial roll (preserving same-name and single-name victims). */
export const MEMORIAL_ENTRIES: readonly MemorialDisplayEntry[] = buildMemorialEntries();

/** Alphabetical list of every documented memorial entry (sorted by name, then year, then place). */
export function memorialEntriesAlphabetical(): readonly MemorialDisplayEntry[] {
  return [...MEMORIAL_ENTRIES].sort(
    (a, b) =>
      a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) ||
      (a.year ?? 0) - (b.year ?? 0) ||
      (a.place ?? '').localeCompare(b.place ?? '', 'en', { sensitivity: 'base' }),
  );
}

/**
 * Index letter for a name: its first actual letter, ignoring leading punctuation
 * and stripping diacritics so `"General" Lee` files under G rather than under a
 * quote mark, and an accented initial files with its base letter.
 */
export function memorialNameInitial(name: string): string {
  const letter = /\p{L}/u.exec(name)?.[0];
  if (letter === undefined) {
    return '#';
  }
  return letter.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase();
}

export type MemorialEntryGroup = {
  readonly letter: string;
  readonly entries: readonly MemorialDisplayEntry[];
};

/** The complete alphabetical roll grouped by index letter (`A` through `Z`, `#` last if any). */
export function memorialEntriesByInitial(): readonly MemorialEntryGroup[] {
  const groups = new Map<string, MemorialDisplayEntry[]>();
  for (const entry of MEMORIAL_ENTRIES) {
    const letter = memorialNameInitial(entry.name);
    const bucket = groups.get(letter);
    if (bucket) {
      bucket.push(entry);
    } else {
      groups.set(letter, [entry]);
    }
  }
  return [...groups.entries()]
    .map(([letter, entries]) => ({
      letter,
      entries: entries.sort(
        (a, b) =>
          a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) ||
          (a.year ?? 0) - (b.year ?? 0) ||
          (a.place ?? '').localeCompare(b.place ?? '', 'en', { sensitivity: 'base' }),
      ),
    }))
    .sort((a, b) =>
      a.letter === '#' ? 1 : b.letter === '#' ? -1 : a.letter.localeCompare(b.letter, 'en'),
    );
}

/* ---- Legacy string-list exports retained for backwards compatibility ---- */

export const MEMORIAL_NAMES: readonly string[] = Object.freeze([
  ...new Set(MEMORIAL_ENTRIES.map((entry) => entry.name)),
]);

export function memorialNamesAlphabetical(): readonly string[] {
  return [...MEMORIAL_NAMES].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
}

export type MemorialNameGroup = {
  readonly letter: string;
  readonly names: readonly string[];
};

export function memorialNamesByInitial(): readonly MemorialNameGroup[] {
  return memorialEntriesByInitial().map((group) => ({
    letter: group.letter,
    names: [...new Set(group.entries.map((entry) => entry.name))],
  }));
}

const nameYearByKey: ReadonlyMap<string, number> = (() => {
  const map = new Map<string, number>();
  for (const entry of MEMORIAL_ENTRIES) {
    const key = normalizeKeyPart(entry.name);
    if (entry.year !== undefined && !map.has(key)) {
      map.set(key, entry.year);
    }
  }
  return map;
})();

export function memorialNameYear(name: string): number | undefined {
  return nameYearByKey.get(normalizeKeyPart(name));
}

const namePlaceByKey: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>();
  for (const entry of MEMORIAL_ENTRIES) {
    const key = normalizeKeyPart(entry.name);
    if (entry.place && !map.has(key)) {
      map.set(key, entry.place);
    }
  }
  return map;
})();

export function memorialNamePlace(name: string): string | undefined {
  return namePlaceByKey.get(normalizeKeyPart(name));
}

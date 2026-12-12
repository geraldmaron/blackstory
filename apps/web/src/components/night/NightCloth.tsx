import React, { type ReactNode } from 'react';

import { BUCKET_STARTS, bucketOf } from './night-math';

// The test runner compiles JSX to React.createElement.
void React;

/**
 * A record's cloth: one strip that says what kind of record it is and when it stands in time.
 * The strip is the site's timeline laid flat, one block for each of its decades (half-centuries
 * before 1800). Every block carries the motif of the record's kind, and the blocks for the
 * record's own decades are dyed bright; the rest are left dim. A record with no date on it has
 * none dyed. Geometry only: night.css dyes the threads and leaves a quiet record's undyed. The
 * same facts are in words beside it, so it is hidden from assistive technology.
 */
export const CLOTH_MOTIFS = ['plain', 'eye', 'vee', 'check', 'teeth', 'bars', 'warp'] as const;
export type ClothMotif = (typeof CLOTH_MOTIFS)[number];

/** The set: one motif for each family of record kinds. A kind not named here is plain. */
const MOTIF_BY_KIND: Readonly<Record<string, ClothMotif>> = {
  place: 'eye',
  state: 'eye',
  person: 'vee',
  organization: 'check',
  institution: 'check',
  school: 'check',
  event: 'teeth',
  movement: 'teeth',
  law: 'bars',
  case: 'bars',
  book: 'warp',
  invention: 'warp',
};
export const clothMotif = (kind: string): ClothMotif => MOTIF_BY_KIND[kind] ?? 'plain';

const WIDE = 48;
const TALL = 24;
const SEAM = 2;
/** Dyed blocks take the three warm threads in turn (night.css). */
const DYES = ['a', 'b', 'c'] as const;

const box = (x: number, y: number, w: number, h: number): string => `M${x} ${y}h${w}v${h}h${-w}z`;

function block(motif: ClothMotif, x: number, thread: string, lit: boolean): ReactNode {
  const dim = lit ? undefined : 0.3;
  const mid = x + WIDE / 2;
  let d = '';
  let drawn = false;
  let ground: ReactNode = null;
  if (motif === 'bars') {
    for (let y = 2; y < TALL; y += 8) d += box(x, y, WIDE, 4);
  } else if (motif === 'check') {
    for (let row = 0; row < 4; row += 1)
      for (let i = row % 2; i < WIDE / 6; i += 2) d += box(x + i * 6, row * 6, 6, 6);
  } else if (motif === 'warp') {
    for (let i = x; i + 3 <= x + WIDE; i += 6) d += box(i, 0, 3, TALL);
  } else if (motif === 'teeth') {
    ground = <path className={thread} d={box(x, 0, WIDE, TALL)} opacity={0.35} />;
    for (let i = x; i < x + WIDE; i += 8) d += `M${i} ${TALL}l4 ${-TALL}l4 ${TALL}z`;
  } else if (motif === 'eye') {
    ground = <path className={thread} d={`M${mid} 7l8 5l-8 5l-8 -5z`} />;
    d = `M${mid} 2L${x + WIDE - 2} ${TALL / 2}L${mid} ${TALL - 2}L${x + 2} ${TALL / 2}z`;
    drawn = true;
  } else if (motif === 'vee') {
    for (let y = 3; y < 18; y += 6) d += `M${x + 1} ${y}L${mid} ${y + 6}L${x + WIDE - 1} ${y}`;
    drawn = true;
  } else {
    d = box(x, 0, WIDE, TALL);
  }
  return (
    <g key={x} opacity={dim}>
      {ground}
      <path className={drawn ? `${thread} line` : thread} d={d} />
    </g>
  );
}

export function NightCloth({
  kind,
  years,
  size = 20,
  className,
}: {
  readonly kind: string;
  /** The first and last year on the record. Left out, or zero, when the record carries no date. */
  readonly years?: readonly [first: number, last: number] | undefined;
  /** The strip's thickness in pixels. */
  readonly size?: number;
  readonly className?: string;
}) {
  const motif = clothMotif(kind);
  const from = years && years[0] > 0 ? bucketOf(years[0]) : -1;
  const to = years && years[0] > 0 ? bucketOf(Math.max(years[0], years[1])) : -1;
  return (
    <svg
      className={`ds-night-cloth${className ? ` ${className}` : ''}`}
      aria-hidden="true"
      focusable="false"
      width="100%"
      height={size}
      viewBox={`0 0 ${BUCKET_STARTS.length * (WIDE + SEAM) - SEAM} ${TALL}`}
      preserveAspectRatio="none"
      data-motif={motif}
    >
      {BUCKET_STARTS.map((_, i) => {
        const lit = i >= from && i <= to;
        return block(motif, i * (WIDE + SEAM), lit ? DYES[i % 3]! : 'a', lit);
      })}
    </svg>
  );
}

/** One block of a kind's motif, as the mark beside that record's name in a list. */
export function KindMark({ kind }: { readonly kind: string }) {
  return (
    <svg
      className="ds-night-cloth ds-night-mark"
      aria-hidden="true"
      focusable="false"
      width={32}
      height={16}
      viewBox={`0 0 ${WIDE} ${TALL}`}
      data-motif={clothMotif(kind)}
    >
      {block(clothMotif(kind), 0, 'b', true)}
    </svg>
  );
}

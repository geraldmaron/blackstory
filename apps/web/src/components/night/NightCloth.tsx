import React, { type ReactNode } from 'react';

// The test runner compiles JSX to React.createElement.
void React;

/**
 * A strip of pieced cloth, drawn from a seed, so a record always wears the same one and no two
 * records wear alike. Geometry only: night.css dyes the four threads and leaves a quiet record's
 * undyed. Decoration, so it is hidden from assistive technology and never sits under text.
 */
const TALL = 24;
const WIDTHS = [12, 18, 24, 30, 42, 54] as const;
/** ember, sand, light, indigo (night.css). */
const THREADS = ['a', 'b', 'c', 'd'] as const;
/** The lead thread of a block: the warm three more often than the dark one. */
const LEADS = ['a', 'a', 'a', 'b', 'b', 'b', 'c', 'c', 'd'] as const;
/** Plain color carries the strip, so it comes up most often. */
const KINDS = [
  'plain',
  'plain',
  'plain',
  'bars',
  'bars',
  'check',
  'check',
  'teeth',
  'teeth',
  'eye',
  'eye',
  'vee',
  'vee',
  'warp',
] as const;

/** FNV-1a into mulberry32: the same string always gives the same run of numbers. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const box = (x: number, y: number, w: number, h: number): string => `M${x} ${y}h${w}v${h}h${-w}z`;

/**
 * One repeat of the strip, at least `length` long in its own units (24 to its thickness): blocks
 * of unlike widths, no two of a kind side by side, a seam between.
 */
export function clothTile(
  seed: string,
  length = 1440,
): { readonly width: number; readonly shapes: ReactNode[] } {
  const next = seeded(seed);
  const pick = <T,>(from: readonly T[]): T => from[Math.floor(next() * from.length)]!;
  const shapes: ReactNode[] = [];
  let x = 0;
  let last = '';
  while (x < length) {
    const w = pick(WIDTHS);
    let kind: string = pick(KINDS);
    if (kind === last || (w < 24 && (kind === 'eye' || kind === 'vee'))) kind = 'plain';
    last = kind;
    const a = pick(LEADS);
    const b = THREADS[(THREADS.indexOf(a) + 1 + Math.floor(next() * 3)) % 4]!;
    const mid = x + w / 2;
    let d = '';
    let drawn = false;
    if (kind === 'bars') {
      for (let y = 2; y < TALL; y += 8) d += box(x, y, w, 4);
    } else if (kind === 'check') {
      for (let row = 0; row < 4; row += 1)
        for (let i = row % 2; i < w / 6; i += 2) d += box(x + i * 6, row * 6, 6, 6);
    } else if (kind === 'warp') {
      for (let i = x; i + 3 <= x + w; i += 6) d += box(i, 0, 3, TALL);
    } else if (kind === 'teeth') {
      shapes.push(<path key={`${x}g`} className={b} d={box(x, 0, w, TALL)} opacity={0.5} />);
      for (let i = x; i < x + w; i += 6) d += `M${i} ${TALL}l3 ${-TALL}l3 ${TALL}z`;
    } else if (kind === 'eye') {
      shapes.push(<path key={`${x}c`} className={b} d={`M${mid} 7l6 5l-6 5l-6 -5z`} />);
      d = `M${mid} 2L${x + w - 2} ${TALL / 2}L${mid} ${TALL - 2}L${x + 2} ${TALL / 2}z`;
      drawn = true;
    } else if (kind === 'vee') {
      for (let y = 3; y < 18; y += 6) d += `M${x + 1} ${y}L${mid} ${y + 6}L${x + w - 1} ${y}`;
      drawn = true;
    } else {
      d = box(x, 0, w, TALL);
    }
    shapes.push(<path key={x} className={drawn ? `${a} line` : a} d={d} />);
    x += w + 2;
  }
  return { width: x, shapes };
}

export function NightCloth({
  seed,
  size = 20,
  length,
  upright = false,
  className,
}: {
  readonly seed: string;
  /** The strip's thickness in pixels. */
  readonly size?: number;
  /** How much of the strip to draw before it repeats, in pixels. A short swatch needs little. */
  readonly length?: number;
  /** Runs down the page instead of across it. */
  readonly upright?: boolean;
  readonly className?: string;
}) {
  const { width, shapes } = clothTile(seed, length ? (length * TALL) / size : undefined);
  const id = `cloth-${seed.replace(/[^a-z0-9]+/gi, '').slice(0, 40)}-${size}${upright ? 'u' : ''}`;
  return (
    <svg
      className={`ds-night-cloth${className ? ` ${className}` : ''}`}
      aria-hidden="true"
      focusable="false"
      width={upright ? size : '100%'}
      height={upright ? '100%' : size}
    >
      <pattern
        id={id}
        width={width}
        height={TALL}
        patternUnits="userSpaceOnUse"
        patternTransform={`${upright ? 'rotate(90) ' : ''}scale(${size / TALL})`}
      >
        {shapes}
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

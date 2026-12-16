/**
 * The memorial wall's field: pure timing, depth and hit-testing rules, kept out of the canvas
 * component so the dignity rules they encode are testable without a browser.
 *
 * Three rules this file exists to hold:
 * - A name never vanishes. Between its moments it rests at a faint trace, the way a carved name
 *   stays on a wall in poor light. It surfaces, is held fully legible long enough to read, and
 *   rests again.
 * - Depth, not spectacle. Far names are small and faint; near names are larger and brighter. The
 *   whole wall drifts upward together, slowly enough to read a name as it passes. Every layer moves
 *   at one speed so the packed layout never slides names over each other. Nothing pulses, shakes
 *   or flashes.
 * - Reduced motion gets a composed still wall, not a frame frozen mid-fade.
 */

import approach from './memorial-approach.json';

export type MemorialWallLayer = {
  readonly id: 'far' | 'mid' | 'near';
  /** Opacity a name rests at between its moments. Never zero. */
  readonly trace: number;
  /**
   * Opacity at the height of its moment. Every layer's peak keeps ink on the canvas at or above
   * 4.5:1 in both themes (light needs about 0.57, dark about 0.48), so each name is fully legible
   * while held; depth comes from size, how often a layer surfaces, and the resting trace.
   */
  readonly peak: number;
  /** Font size range in CSS px at desktop width; scaled down on narrow screens. */
  readonly fontSizeRange: readonly [number, number];
  /** Share of this layer's names surfaced at any one moment, on average. */
  readonly surfacedShare: number;
  /** How many names this layer asks the packer to place at desktop width. */
  readonly capacity: number;
};

export const MEMORIAL_WALL_LAYERS: readonly MemorialWallLayer[] = [
  {
    id: 'far',
    trace: 0.095,
    peak: 0.62,
    fontSizeRange: [12, 18],
    surfacedShare: 0.07,
    capacity: 120,
  },
  {
    id: 'mid',
    trace: 0.13,
    peak: 0.78,
    fontSizeRange: [17, 25],
    surfacedShare: 0.08,
    capacity: 48,
  },
  {
    id: 'near',
    trace: 0.16,
    peak: 0.95,
    fontSizeRange: [25, 36],
    surfacedShare: 0.09,
    capacity: 20,
  },
];

/** Upward drift of the whole wall, in CSS px per second. */
export const MEMORIAL_WALL_DRIFT_PX_PER_S = 3;

/** Seconds a name takes to surface, is held at full legibility, and takes to rest again. */
export const MEMORIAL_NAME_RISE_S = 2.6;
export const MEMORIAL_NAME_HOLD_MIN_S = 4.5;
export const MEMORIAL_NAME_HOLD_SPREAD_S = 3;
export const MEMORIAL_NAME_FALL_S = 3.2;

/** The one name brought forward at a time: fade in, hold, fade out, in ms. */
export const MEMORIAL_PRESENCE_IN_MS = 1800;
export const MEMORIAL_PRESENCE_HOLD_MS = 6000;
export const MEMORIAL_PRESENCE_OUT_MS = 1800;

export type MemorialWallSlot = {
  readonly layer: number;
  /** Seconds this name is held at full legibility. */
  readonly hold: number;
  /** Seconds in one full cycle (surface, hold, rest, rest...). */
  readonly period: number;
  /** Offset into the cycle, in seconds, so names do not surface together. */
  readonly phase: number;
};

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * 0 at rest, 1 while held, eased between. `u` is seconds into the slot's cycle.
 */
export function surfaceEnvelope(u: number, hold: number): number {
  if (u < 0) return 0;
  if (u < MEMORIAL_NAME_RISE_S) return smooth(u / MEMORIAL_NAME_RISE_S);
  const held = MEMORIAL_NAME_RISE_S + hold;
  if (u < held) return 1;
  if (u < held + MEMORIAL_NAME_FALL_S) return 1 - smooth((u - held) / MEMORIAL_NAME_FALL_S);
  return 0;
}

/** Builds a slot from two uniform random draws in [0, 1). */
export function memorialWallSlot(layerIndex: number, r1: number, r2: number): MemorialWallSlot {
  const layer = MEMORIAL_WALL_LAYERS[layerIndex]!;
  const hold = MEMORIAL_NAME_HOLD_MIN_S + r1 * MEMORIAL_NAME_HOLD_SPREAD_S;
  const active = MEMORIAL_NAME_RISE_S + hold + MEMORIAL_NAME_FALL_S;
  const period = active / layer.surfacedShare;
  return { layer: layerIndex, hold, period, phase: r2 * period };
}

/** Opacity of a slot `seconds` after the wall began, before any attention or intro is applied. */
export function memorialNameAlpha(slot: MemorialWallSlot, seconds: number): number {
  const layer = MEMORIAL_WALL_LAYERS[slot.layer]!;
  const u = (((seconds + slot.phase) % slot.period) + slot.period) % slot.period;
  return layer.trace + (layer.peak - layer.trace) * surfaceEnvelope(u, slot.hold);
}

/**
 * Still-wall opacity for reduced motion: every name visible at least at its trace, and a stable
 * share held fully legible, so the wall is composed rather than caught mid-fade.
 */
export function memorialNameStillAlpha(slot: MemorialWallSlot, r: number): number {
  const layer = MEMORIAL_WALL_LAYERS[slot.layer]!;
  if (r < layer.surfacedShare * 1.25) return layer.peak;
  return layer.trace + (layer.peak - layer.trace) * 0.22;
}

/**
 * How much the wall answers a resting pointer at distance `d` (px): 1 under the hand, easing to 0
 * at `radius`.
 */
export function attentionFalloff(d: number, radius: number): number {
  if (radius <= 0) return 0;
  return 1 - smooth(d / radius);
}

/** Wraps a drifting y into [-margin, span - margin). */
export function wrapDrift(y0: number, travelled: number, span: number, margin: number): number {
  if (span <= 0) return y0;
  const y = (((y0 + margin - travelled) % span) + span) % span;
  return y - margin;
}

export type MemorialWallHitTarget = {
  readonly x: number;
  readonly y: number;
  readonly halfWidth: number;
  readonly halfHeight: number;
  readonly layer: number;
  readonly alpha: number;
};

/**
 * Which name a press at (x, y) means, as an index into `targets`, or -1. Among names whose box
 * holds the point, the nearer layer wins, then the more visible, then the closer center.
 */
export function hitTestMemorialWall(
  targets: readonly MemorialWallHitTarget[],
  x: number,
  y: number,
  slop = 6,
): number {
  let best = -1;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < targets.length; i += 1) {
    const t = targets[i]!;
    const dx = Math.abs(x - t.x);
    const dy = Math.abs(y - t.y);
    if (dx > t.halfWidth + slop || dy > t.halfHeight + slop) continue;
    const score = t.layer * 10 + t.alpha * 5 - Math.hypot(dx, dy) / 100;
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

// Perspective samples from docs/ui/prototypes/atlas.py, in far-to-near order.
// Portrait screens use the 35mm portrait camera rig; landscape uses 50mm.
// Limit separation on wide screens to the space between packed names.
export function memorialScales(depth: number, width: number, height: number) {
  const table = width < 700 || height > width ? approach.portraitScale : approach.scale;
  const frame = Math.max(0, Math.min(1, depth)) * (table.length - 1);
  const i = Math.min(Math.floor(frame), table.length - 2);
  const travel = Math.min(1, 800 / Math.max(width, height));
  return table[i]!.map((start, layer) => {
    const end = table[i + 1]![layer]!;
    return 1 + (start + (end - start) * (frame - i) - 1) * travel;
  });
}

// Optical depth-of-field weights from docs/ui/prototypes/atlas.py, in far-to-near order.
// Shifts focus gently from the mid plane toward the near plane as the reader steps closer.
export function memorialFocusWeights(depth: number) {
  const table = approach.focus;
  const frame = Math.max(0, Math.min(1, depth)) * (table.length - 1);
  const i = Math.min(Math.floor(frame), table.length - 2);
  const frac = frame - i;
  return table[i]!.map((start, layer) => {
    const end = table[i + 1]![layer]!;
    return start + (end - start) * frac;
  });
}

type WallBox = { x: number; y: number; halfWidth: number; halfHeight: number };

/**
 * Fade each whole signature toward the featured text. Measure from its nearest
 * edge so long surnames cannot reach the lettering. The wider falloff is oval,
 * letting handwriting return sooner at the corners and around short names.
 */
export function memorialClearance(box: WallBox, focus: WallBox, clearance = 0) {
  const x = Math.max(0, Math.abs(box.x - focus.x) - box.halfWidth);
  const y = Math.max(0, Math.abs(box.y - focus.y) - box.halfHeight);
  const gap = Math.max(x - focus.halfWidth, y - focus.halfHeight);
  if (gap <= 0) return 0;

  const radius = Math.hypot(
    x / (focus.halfWidth + 104 + clearance),
    y / (focus.halfHeight + 88 + clearance),
  );
  return smooth((radius - 0.48) / 0.52) * smooth(gap / 36);
}

/** Choose already packed, fully visible handwriting near the projected positions.
 * The roll rotates per visit. No person is assigned a preferred position. */
export function memorialOpening(
  items: readonly { x: number; y0: number; halfW: number; halfH: number; size: number }[],
  width: number,
  height: number,
) {
  const chosen = new Set<number>();
  const anchors = width < 700 || height > width ? approach.portraitOpening : approach.opening;
  for (const [u, v] of anchors) {
    let best = -1;
    let score = Infinity;
    items.forEach(({ x, y0, halfW, halfH, size }, index) => {
      if (
        chosen.has(index) ||
        x - halfW < 6 ||
        x + halfW > width - 6 ||
        y0 - halfH < 42 ||
        y0 + halfH > height - 90 ||
        Math.abs(y0 - height * 0.42) < 90 + halfH
      )
        return;
      const distance = Math.hypot(x / width - u!, y0 / height - v!);
      const cost = distance + Math.max(0, (width < 700 ? 18 : 25) - size) * 0.018;
      if (cost < score) {
        score = cost;
        best = index;
      }
    });
    if (best >= 0) chosen.add(best);
  }
  return chosen;
}

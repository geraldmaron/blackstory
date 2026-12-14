/**
 * The night stage's arithmetic, kept pure so it can be tested without a map: the timeline's
 * buckets, distance, the scroll-to-camera path and where the horizon falls on the screen.
 */
import approach from './durham-approach.json';

const RAD = Math.PI / 180;
const MILES = 3958.8;

export const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number): number => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** The timeline: four half centuries from 1600, then a bar for each decade to the 2020s. */
export const BUCKET_STARTS: readonly number[] = [1600, 1650, 1700, 1750].concat(
  Array.from({ length: 23 }, (_, i) => 1800 + i * 10),
);
export function bucketOf(year: number): number {
  if (year < 1800) return Math.max(0, Math.floor((year - 1600) / 50));
  return Math.min(BUCKET_STARTS.length - 1, 4 + Math.floor((year - 1800) / 10));
}
/** "from 1700 to 1749" or "in the 1890s": the words for one bar. */
export function bucketWords(bucket: number): string {
  const start = BUCKET_STARTS[bucket] ?? 1600;
  return start < 1800 ? `from ${start} to ${start + 49}` : `in the ${start}s`;
}
/** The year the scrub shows at `u` along the time scene: 1600 to 1800 quickly, then by decade. */
export function yearAt(u: number): number {
  return Math.round(u < 0.15 ? 1600 + (u / 0.15) * 200 : 1800 + ((u - 0.15) / 0.85) * 225);
}
/** How many of the ascending `years` are at or before `year`. */
export function countBy(years: readonly number[], year: number): number {
  let lo = 0;
  let hi = years.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((years[mid] ?? Infinity) <= year) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export type LngLat = readonly [lng: number, lat: number];
export function miles(a: LngLat, b: LngLat): number {
  const dLat = (b[1] - a[1]) * RAD;
  const dLng = (b[0] - a[0]) * RAD;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * RAD) * Math.cos(b[1] * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * MILES * Math.asin(Math.sqrt(h));
}
export function milesLabel(d: number): string {
  if (d < 0.1) return 'under 0.1 mi';
  return d < 10 ? `${d.toFixed(1)} mi` : `${Math.round(d)} mi`;
}
/** A flat circle on the ground, `meters` across its radius, as a polygon. */
export function disc(c: LngLat, meters: number, properties: Record<string, unknown>, steps = 40) {
  const ring = Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * 2 * Math.PI;
    return [
      c[0] + (meters / 111320 / Math.cos(c[1] * RAD)) * Math.cos(a),
      c[1] + (meters / 110540) * Math.sin(a),
    ];
  });
  return {
    type: 'Feature' as const,
    properties,
    geometry: { type: 'Polygon' as const, coordinates: [ring] },
  };
}

/** [lng, lat, zoom, pitch, bearing]. */
export type Camera = [number, number, number, number, number];
export type Stop<T> = readonly [y: number, value: T];

/** The two stops `y` lies between and how far along it is. Before the first stop: the first. */
export function along<T>(stops: readonly Stop<T>[], y: number): readonly [T, T, number] {
  let i = 0;
  while (i < stops.length - 2 && y > (stops[i + 1]?.[0] ?? Infinity)) i += 1;
  const [ya, a] = stops[i]!;
  const [yb, b] = stops[i + 1]!;
  return [a, b, clamp((y - ya) / (yb - ya || 1))];
}

/** Relative zoom, pitch and bearing from the Blender camera in docs/ui/prototypes/atlas.py.
 * Sample only the country-to-Durham leg. The live place supplies the landing coordinates. */
function approachPose(t: number) {
  const frame = t * (approach.length - 1);
  const i = Math.min(Math.floor(frame), approach.length - 2);
  const mix = (axis: number) => {
    const start = approach[i]![axis]!;
    return start + (approach[i + 1]![axis]! - start) * (frame - i);
  };
  return { zoom: mix(0), pitch: mix(1), bearing: mix(2) };
}

export const durhamLanding = approachPose(1);

/**
 * The camera at scroll position `y`. On a dive the target reaches the center long before the
 * zoom finishes, so the ground does not slide sideways under the reader. `cut` (reduced motion,
 * "Hold still") steps from one stop to the next at the halfway point.
 */
export function cameraAt(
  stops: readonly Stop<Camera>[],
  y: number,
  cut: boolean,
  approachFrom?: Camera,
): Camera {
  const [a, b, t] = along(stops, y);
  if (cut) return [...(t < 0.5 ? a : b)];
  const pose = a === approachFrom ? approachPose(t) : null;
  const e = pose?.zoom ?? t * t * (3 - 2 * t);
  const dz = b[2] - a[2];
  const f = dz > 0.5 ? 1 - (1 - e) * 2 ** (-dz * e) : dz < -0.5 ? e * 2 ** (dz * (1 - e)) : e;
  return [
    a[0] + (b[0] - a[0]) * f,
    a[1] + (b[1] - a[1]) * f,
    a[2] + dz * e,
    pose?.pitch ?? a[3] + (b[3] - a[3]) * e,
    pose?.bearing ?? a[4] + (b[4] - a[4]) * e,
  ];
}

/** Zoom at which the lower 48 fit `share` of a window `width` px wide. */
export const countryZoom = (width: number, share: number): number =>
  Math.log2((share * width) / 82.5);

/**
 * Where MapLibre draws the horizon, in px from the top of a window `height` tall, for a camera
 * at `pitch` with vertical padding. Measured against two screenshots of the prototype.
 */
export function horizonY(height: number, pitch: number, padTop: number, padBottom: number): number {
  return height / 2 + (padTop - padBottom) / 2 - Math.tan((90 - pitch) * RAD) * 1.5 * height * 0.85;
}

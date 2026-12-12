/** Steps for a state's shade, dim ember to paper; 0 is no cited challenge. */
const TILE_STEPS = 4;

/** Square root, so the states behind one outlier still read apart from each other. */
export function tileStep(count: number, max: number): number {
  return count <= 0 || max <= 0 ? 0 : Math.ceil(Math.sqrt(count / max) * TILE_STEPS);
}

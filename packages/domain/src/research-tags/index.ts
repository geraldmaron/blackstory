/**
 * Internal operational tagging and enrichment tiering for research waves.
 *
 * Strictly separate from reader-facing `TOPIC_REGISTRY` (`../taxonomy/topics.ts`). Operational
 * tags live in `research.entity_enrichment.notes.tags` and are never projected into
 * `published.release_entities`.
 */

export const OPERATIONAL_TAG_RUBRIC_VERSION = 'v3' as const;

export const TIER_TAGS = [
  'tier:T0-stub',
  'tier:T1-thin',
  'tier:T2-corroborated',
  'tier:T3-reference',
] as const;
export type TierTag = (typeof TIER_TAGS)[number];

export const GAP_TAGS = [
  'gap:single-source',
  'gap:bridge-only',
  'gap:no-context',
  'gap:ai-prose',
  'gap:bad-topics',
  'gap:bad-name',
  'gap:no-image',
  'gap:no-related',
  'gap:missing-era',
  'gap:missing-impact',
  'gap:unsearched-cases',
] as const;
export type GapTag = (typeof GAP_TAGS)[number];

export const STATE_TAGS = [
  'state:queued',
  'state:in-wave',
  'state:skip-stable',
  'state:exhausted',
  'state:held-living',
  'state:held-selfpub',
  'state:held-identity',
  'state:needs-opus',
] as const;
export type StateTag = (typeof STATE_TAGS)[number];

export const PRIORITY_TAGS = [
  'priority:flagship',
  'priority:story-anchor',
  'priority:standard',
  'priority:long-tail',
] as const;
export type PriorityTag = (typeof PRIORITY_TAGS)[number];

export type WaveTag = `wave:${string}`;
export type RubricTag = `rubric:v${number}`;

export type OperationalTag = TierTag | GapTag | StateTag | PriorityTag | WaveTag | RubricTag;

const STATIC_TAGS: ReadonlySet<string> = new Set([
  ...TIER_TAGS,
  ...GAP_TAGS,
  ...STATE_TAGS,
  ...PRIORITY_TAGS,
]);

const WAVE_TAG_PATTERN = /^wave:\d{4}-\d{2}-[a-z0-9-]+$/u;
const RUBRIC_TAG_PATTERN = /^rubric:v\d+$/u;

export function isValidOperationalTag(tag: string): tag is OperationalTag {
  return STATIC_TAGS.has(tag) || WAVE_TAG_PATTERN.test(tag) || RUBRIC_TAG_PATTERN.test(tag);
}

export function isTierTag(tag: string): tag is TierTag {
  return (TIER_TAGS as readonly string[]).includes(tag);
}

export function isGapTag(tag: string): tag is GapTag {
  return (GAP_TAGS as readonly string[]).includes(tag);
}

export function isStateTag(tag: string): tag is StateTag {
  return (STATE_TAGS as readonly string[]).includes(tag);
}

export function isPriorityTag(tag: string): tag is PriorityTag {
  return (PRIORITY_TAGS as readonly string[]).includes(tag);
}

const HOLD_OR_ESCALATION_STATES: ReadonlySet<string> = new Set([
  'state:held-living',
  'state:held-selfpub',
  'state:held-identity',
  'state:needs-opus',
]);

/**
 * Replaces deterministically derived tags (`tier:*`, `gap:*`, `rubric:*`) with fresh outputs
 * while preserving workflow state, priority, and wave history. Promotes clean T2/T3 records to
 * `state:skip-stable` unless an explicit hold or escalation state is active.
 */
export function mergeOperationalTags(
  existing: readonly string[],
  derived: {
    readonly tier: TierTag;
    readonly gaps: readonly GapTag[];
    readonly rubricVersion?: string;
    readonly waveTag?: WaveTag;
  },
): OperationalTag[] {
  const preserved: OperationalTag[] = [];
  let hasHoldOrEscalation = false;
  let hasExhausted = false;

  for (const tag of existing) {
    if (!isValidOperationalTag(tag)) continue;
    if (isTierTag(tag) || isGapTag(tag) || RUBRIC_TAG_PATTERN.test(tag)) continue;
    if (tag === 'state:skip-stable' || tag === 'state:queued' || tag === 'state:in-wave') {
      continue;
    }
    if (HOLD_OR_ESCALATION_STATES.has(tag)) hasHoldOrEscalation = true;
    if (tag === 'state:exhausted') hasExhausted = true;
    preserved.push(tag);
  }

  const rubric = `rubric:${derived.rubricVersion ?? OPERATIONAL_TAG_RUBRIC_VERSION}` as RubricTag;
  const isStable = derived.tier === 'tier:T2-corroborated' || derived.tier === 'tier:T3-reference';

  const result = new Set<OperationalTag>([derived.tier, rubric, ...derived.gaps, ...preserved]);

  if (derived.waveTag && isValidOperationalTag(derived.waveTag)) {
    result.add(derived.waveTag);
  }

  if (!hasHoldOrEscalation) {
    if (isStable) {
      result.delete('state:exhausted');
      result.add('state:skip-stable');
    } else if (!hasExhausted) {
      result.add('state:queued');
    }
  }

  return [...result].sort();
}

export type WaveSkipDecision = {
  readonly skip: boolean;
  readonly reason:
    | 'stable_tier'
    | 'exhausted_cooldown'
    | 'held_living'
    | 'held_selfpub'
    | 'held_identity'
    | 'needs_opus'
    | 'rubric_outdated'
    | 'eligible';
};

/**
 * Decides whether a record should be skipped on a routine enrichment wave.
 * Holds and escalations always skip routine waves (they route to dedicated lanes).
 * Stable tiers (T2/T3) skip unless graded under an older rubric version.
 */
export function shouldSkipEnrichmentWave(
  tags: readonly string[],
  options?: {
    readonly currentRubricVersion?: string;
    readonly exhaustedCooldownExpired?: boolean;
  },
): WaveSkipDecision {
  const tagSet = new Set(tags);
  if (tagSet.has('state:held-living')) return { skip: true, reason: 'held_living' };
  if (tagSet.has('state:held-selfpub')) return { skip: true, reason: 'held_selfpub' };
  if (tagSet.has('state:held-identity')) return { skip: true, reason: 'held_identity' };
  if (tagSet.has('state:needs-opus')) return { skip: true, reason: 'needs_opus' };

  const currentRubric = `rubric:${options?.currentRubricVersion ?? OPERATIONAL_TAG_RUBRIC_VERSION}`;
  const hasCurrentRubric = tagSet.has(currentRubric);

  if (
    tagSet.has('state:skip-stable') ||
    tagSet.has('tier:T2-corroborated') ||
    tagSet.has('tier:T3-reference')
  ) {
    if (!hasCurrentRubric) return { skip: false, reason: 'rubric_outdated' };
    return { skip: true, reason: 'stable_tier' };
  }

  if (tagSet.has('state:exhausted') && options?.exhaustedCooldownExpired !== true) {
    return { skip: true, reason: 'exhausted_cooldown' };
  }

  return { skip: false, reason: 'eligible' };
}

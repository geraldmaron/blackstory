/**
 * Pocket Handbook data model & archive-backed generators.
 *
 * Strictly honors PROTECTED-EXPERIENCES.md (P-01, P-02, P-04) and
 * docs/methodology/juxtaposition-not-causation.md:
 * - Never includes harm-adjacent, massacre, plantation, or living-person records in swipeable
 *   trivia or timeline checks, even when `/v1/map` omits `mapTone` or leaves person status unknown.
 * - Never uses gamification (no XP, scores, streaks, or unlocks).
 * - Uses a four-lane evidence model (`confirmed`, `nuanced`, `contradicted`, `unverified_myth`)
 *   paired with explicit "what this does not prove" limits and primary agency/statute receipts.
 * - Zero em dashes in user-facing copy (brand.md / AGENTS.md rule 6).
 */
import {
  BASELINE_FACTS,
  FACT_DECK_FILTERS,
  FACT_DOMAIN_ROTATION,
  classifyHandbookFactDomain,
  matchesFactDeckFilter,
  type FactDeckDomain,
  type FactDeckFilter,
  type HandbookFact,
  type HandbookFactIcon,
  ARGUMENT_STANCE_META,
  DISCUSSION_BRIEFS,
  PLACE_CHECKS,
  RECORD_CHECKS,
  RECORD_CHECK_TOPICS,
  VERDICT_LANE_META,
  type ArgumentStance,
  type ArgumentStanceMeta,
  type DiscussionBrief,
  type HandbookCheckIcon,
  type PlaceCheckItem,
  type RecordCheckItem,
  type RecordCheckTopic,
  type RecordCheckTopicFilter,
  type VerdictLane,
  type VerdictLaneMeta,
} from '@repo/domain/handbook-facts';
import type { MapFeatureCollection, MapPointFeature } from '@/features/map';
import { resolveMapTone } from '@/features/map/kind-encoding';
import type { NavIconName } from '@/ui';

export {
  BASELINE_FACTS,
  FACT_DECK_FILTERS,
  FACT_DOMAIN_ROTATION,
  classifyHandbookFactDomain,
  matchesFactDeckFilter,
  type FactDeckDomain,
  ARGUMENT_STANCE_META,
  DISCUSSION_BRIEFS,
  PLACE_CHECKS,
  RECORD_CHECKS,
  RECORD_CHECK_TOPICS,
  VERDICT_LANE_META,
  type ArgumentStance,
  type ArgumentStanceMeta,
  type DiscussionBrief,
  type HandbookCheckIcon,
  type PlaceCheckItem,
  type RecordCheckItem,
  type RecordCheckTopic,
  type RecordCheckTopicFilter,
  type VerdictLane,
  type VerdictLaneMeta,
  type FactDeckFilter,
  type HandbookFact,
  type HandbookFactIcon,
};

export type TimelineCheckItem = {
  readonly id: string;
  readonly prompt: string;
  readonly optionA: {
    readonly title: string;
    readonly subtitle: string;
    readonly year: number;
    readonly yearLabel?: string;
    readonly icon: NavIconName;
  };
  readonly optionB: {
    readonly title: string;
    readonly subtitle: string;
    readonly year: number;
    readonly yearLabel?: string;
    readonly icon: NavIconName;
  };
  readonly earlierOption: 'A' | 'B';
  readonly explanation: string;
  readonly source: string;
};

export const TIMELINE_CHECKS: readonly TimelineCheckItem[] = [
  {
    id: 'tl-stjoseph-mfbank',
    prompt: 'Which milestone entered the record first?',
    optionA: {
      title: "St. Joseph's AME Church built in Hayti",
      subtitle: 'Durham, NC · Brick sanctuary',
      year: 1891,
      icon: 'institution',
    },
    optionB: {
      title: 'Mechanics and Farmers Bank chartered',
      subtitle: 'Durham, NC · Parrish Street',
      year: 1907,
      icon: 'organization',
    },
    earlierOption: 'A',
    explanation:
      "St. Joseph's AME Church organized in 1869 and completed its brick sanctuary in 1891, sixteen years before Mechanics and Farmers Bank was chartered in 1907.",
    source: 'National Register of Historic Places / NC General Assembly Charter',
  },
  {
    id: 'tl-jones-browne',
    prompt: 'Which happened first?',
    optionA: {
      title: 'Portable air cooling unit patented',
      subtitle: 'Frederick M. Jones & Joseph A. Numero',
      year: 1942,
      icon: 'invention',
    },
    optionB: {
      title: 'Marjorie Lee Browne earns math PhD',
      subtitle: 'University of Michigan',
      year: 1949,
      icon: 'school',
    },
    earlierOption: 'A',
    explanation:
      'U.S. Patent 2,303,857 for the under-truck refrigeration unit was granted in 1942, seven years before Browne completed her mathematics dissertation in 1949 (degree conferred Feb. 1950).',
    source: 'USPTO US2303857A / University of Michigan Archives',
  },
  {
    id: 'tl-revels-nccu',
    prompt: 'Which came first on the record?',
    optionA: {
      title: 'Hiram Revels seated in the U.S. Senate',
      subtitle: 'Natchez, Mississippi',
      year: 1870,
      icon: 'law',
    },
    optionB: {
      title: 'North Carolina Central University founded',
      subtitle: 'Durham, North Carolina',
      year: 1910,
      icon: 'school',
    },
    earlierOption: 'A',
    explanation:
      'Mississippi elected Hiram Revels to the U.S. Senate in 1870 during Reconstruction, forty years before James E. Shepard founded what is now North Carolina Central University in 1910.',
    source: 'U.S. Senate Historical Office / NCCU Archives',
  },
  {
    id: 'tl-true-reformers-negro-league',
    prompt: 'Which milestone entered the record first?',
    optionA: {
      title: 'True Reformers Bank opens in Richmond',
      subtitle: 'Jackson Ward, Richmond, VA',
      year: 1889,
      icon: 'wealth',
    },
    optionB: {
      title: 'Negro National League founded at Paseo YMCA',
      subtitle: 'Kansas City, MO',
      year: 1920,
      icon: 'organization',
    },
    earlierOption: 'A',
    explanation:
      'True Reformers Bank opened on April 3, 1889 as the first bank chartered and run by African Americans, thirty-one years before Rube Foster and seven team owners organized the Negro National League on February 13, 1920.',
    source: 'Federal Reserve History / Negro Leagues Baseball Museum',
  },
  {
    id: 'tl-north-star-coleman',
    prompt: 'Which happened first?',
    optionA: {
      title: 'Frederick Douglass launches The North Star',
      subtitle: 'Rochester, New York',
      year: 1847,
      icon: 'publication',
    },
    optionB: {
      title: 'Bessie Coleman earns international pilot license',
      subtitle: 'Trained in France',
      year: 1921,
      icon: 'person',
    },
    earlierOption: 'A',
    explanation:
      'Frederick Douglass launched The North Star on December 3, 1847, seventy-four years before Bessie Coleman became the first Black woman to earn a pilot’s license on June 15, 1921.',
    source: 'Library of Congress / Smithsonian National Air and Space Museum',
  },
  {
    id: 'tl-drew-apollo16',
    prompt: 'Which STEM milestone came first?',
    optionA: {
      title: 'Charles R. Drew completes blood banking thesis',
      subtitle: 'Columbia University',
      year: 1940,
      icon: 'health',
    },
    optionB: {
      title: 'George R. Carruthers far-UV camera operates on Moon',
      subtitle: 'Apollo 16 · Naval Research Lab',
      year: 1972,
      icon: 'invention',
    },
    earlierOption: 'A',
    explanation:
      'Dr. Charles R. Drew completed his landmark Columbia thesis on blood plasma banking in 1940, thirty-two years before Apollo 16 astronauts operated Dr. George R. Carruthers’s far-ultraviolet camera on the Moon in 1972.',
    source: 'National Library of Medicine / NASA Technical Reports',
  },
];

const SENSITIVE_TONES = new Set([
  'sensitive',
  'quiet',
  'harm',
  'memorial',
  'violence',
  'massacre',
  'plantation',
]);

const HARM_TOPIC_TAGS = new Set([
  'massacre',
  'race-massacre',
  'lynching',
  'enslavement',
  'sundown-towns',
  'racial-violence',
  'plantation',
  'memorial',
  'atrocity',
  'police-violence',
  'mob-violence',
  'racial-terror',
  'hate-crime',
  'convict-leasing',
  'cemetery',
  'burial-ground',
]);

const HARM_TEXT_RE =
  /\b(massacre|lynch(?:ed|ing)?|pogrom|atrocity|race\s+riots?|murders?|assassinat(?:ed|ion)|slaughter|enslaved|plantation|klan|shot\s+(?:by|him|her|them|to\s+death|at\s+close\s+range|dead|in\s+the)|(?:was|were)\s+shot|killed|killing|bombing|execution|beaten|beat\s+and\s+fire-hosed|cemetery|burial\s+ground)\b/i;

const TIMELINE_SAFE_KINDS = new Set([
  'invention',
  'school',
  'institution',
  'organization',
  'publication',
  'law',
]);

const FACT_KIND_ROTATION = [
  'invention',
  'publication',
  'school',
  'institution',
  'organization',
  'law',
  'case',
  'event',
  'movement',
  'place',
  'person',
] as const;

const MAX_LIVE_ARCHIVE_FACTS = 140;

/**
 * Defense-in-depth P-01 / P-04 safety gate for Handbook swipeable trivia and timeline exercises.
 * Never admits harm-adjacent, massacre, plantation, or potentially living-person records even
 * when `/v1/map` omits `mapTone` or marks a person's status as `unknown`.
 */
export function isHandbookSafeFeature(
  feature: MapPointFeature,
  options: { readonly allowPerson?: boolean } = {},
): boolean {
  const props = feature.properties;
  if (!props.entityId || props.confidenceTier !== 'high') return false;

  if (props.mapTone && SENSITIVE_TONES.has(props.mapTone.toLowerCase())) return false;

  const derivedTone = resolveMapTone({
    ...(Array.isArray(props.topicTags) ? { topicTags: props.topicTags } : {}),
    displayName: props.displayName,
  });
  if (derivedTone === 'massacre' || derivedTone === 'plantation') return false;

  if (props.status && /living|protected/i.test(props.status)) return false;

  if (props.kind === 'person') {
    if (!options.allowPerson) return false;
    if (!props.status || !/^(deceased|presumed_deceased)$/i.test(props.status)) return false;
  }

  if (Array.isArray(props.topicTags)) {
    for (const tag of props.topicTags) {
      if (HARM_TOPIC_TAGS.has(tag.toLowerCase())) return false;
    }
  }

  const combinedText = `${props.displayName ?? ''} ${props.oneLineStory ?? ''}`;
  if (HARM_TEXT_RE.test(combinedText)) return false;

  return true;
}

/**
 * Pulls additional safe, well-evidenced "Did you know" cards from the live `/v1/map` release,
 * balanced round-robin across all 10 knowledge domains and non-harm kinds (P-01 / P-04).
 */
export function buildArchiveFacts(source?: MapFeatureCollection): readonly HandbookFact[] {
  if (!source || source.features.length === 0) return BASELINE_FACTS;

  const seenIds = new Set(BASELINE_FACTS.map((f) => f.entityId).filter(Boolean));
  const domainKindBuckets = new Map<FactDeckDomain, Map<string, HandbookFact[]>>();

  for (const feature of source.features) {
    const props = feature.properties;
    if (!props.entityId || seenIds.has(props.entityId)) continue;
    if (!isHandbookSafeFeature(feature, { allowPerson: true })) continue;
    const summary = props.oneLineStory?.trim();
    if (!summary || summary.length < 48) continue;

    const era = props.eraBuckets?.[0] ?? 'Documented';
    const place = props.stateName ?? props.statePostalCode ?? 'United States';
    const kind = props.kind || 'place';
    const cleanSummary = summary.replace(/\s*—\s*/g, ', ');
    const domain = classifyHandbookFactDomain({
      kind,
      topicTags: props.topicTags,
      headline: props.displayName,
      body: cleanSummary,
    });

    const icon: HandbookFactIcon =
      domain === 'sports'
        ? 'person'
        : domain === 'business'
          ? 'wealth'
          : domain === 'arts'
            ? 'story'
            : kind === 'person'
              ? 'person'
              : kind === 'invention'
                ? 'invention'
                : kind === 'law'
                  ? 'law'
                  : kind === 'case'
                    ? 'case'
                    : kind === 'school'
                      ? 'school'
                      : kind === 'institution'
                        ? 'institution'
                        : kind === 'publication'
                          ? 'publication'
                          : kind === 'organization'
                            ? 'organization'
                            : kind === 'event'
                              ? 'event'
                              : kind === 'movement'
                                ? 'movement'
                                : 'place';

    const fact: HandbookFact = {
      id: `live-${props.entityId}`,
      domain,
      kicker: `${kind.toUpperCase()} · ${place.toUpperCase()} · ${era.toUpperCase()}`,
      kind,
      icon,
      headline: props.displayName,
      body: cleanSummary,
      source:
        typeof props.evidenceCount === 'number' && props.evidenceCount > 0
          ? `High confidence · ${props.evidenceCount} verified ${props.evidenceCount === 1 ? 'source' : 'sources'}`
          : 'High confidence · Verified archive record',
      entityId: props.entityId,
      shareText: `${props.displayName} (${era}, ${place}): ${cleanSummary} Source: BlackStory Archive.`,
    };
    seenIds.add(props.entityId);
    let kindMap = domainKindBuckets.get(domain);
    if (!kindMap) {
      kindMap = new Map<string, HandbookFact[]>();
      domainKindBuckets.set(domain, kindMap);
    }
    const list = kindMap.get(kind) ?? [];
    list.push(fact);
    kindMap.set(kind, list);
  }

  const domainQueues = new Map<FactDeckDomain, HandbookFact[]>();
  for (const domain of FACT_DOMAIN_ROTATION) {
    const kindMap = domainKindBuckets.get(domain);
    if (!kindMap) continue;
    const flattened: HandbookFact[] = [];
    const kindOrder = [
      ...FACT_KIND_ROTATION,
      ...[...kindMap.keys()].filter((k) => !(FACT_KIND_ROTATION as readonly string[]).includes(k)),
    ];
    let added = true;
    while (added) {
      added = false;
      for (const kind of kindOrder) {
        const list = kindMap.get(kind);
        if (list && list.length > 0) {
          flattened.push(list.shift()!);
          added = true;
        }
      }
    }
    domainQueues.set(domain, flattened);
  }

  const liveFacts: HandbookFact[] = [];
  let addedInPass = true;
  while (liveFacts.length < MAX_LIVE_ARCHIVE_FACTS && addedInPass) {
    addedInPass = false;
    for (const domain of FACT_DOMAIN_ROTATION) {
      if (liveFacts.length >= MAX_LIVE_ARCHIVE_FACTS) break;
      const queue = domainQueues.get(domain);
      if (queue && queue.length > 0) {
        liveFacts.push(queue.shift()!);
        addedInPass = true;
      }
    }
  }

  return [...BASELINE_FACTS, ...liveFacts];
}

function parseDecadeYear(bucket: string | undefined): number | null {
  if (!bucket) return null;
  const match = /^(\d{4})s?$/.exec(bucket.trim());
  return match ? Number(match[1]) : null;
}

/**
 * Generates additional safe "Which came first?" pairs directly from live `/v1/map` records,
 * strictly limited to non-harm institutional, creative, and legal milestones separated by >= 20 years.
 */
export function buildLiveTimelineChecks(
  source?: MapFeatureCollection,
): readonly TimelineCheckItem[] {
  if (!source || source.features.length === 0) return TIMELINE_CHECKS;

  const eligible: {
    id: string;
    name: string;
    place: string;
    year: number;
    kind: string;
    summary: string;
  }[] = [];

  for (const f of source.features) {
    const p = f.properties;
    if (!TIMELINE_SAFE_KINDS.has(p.kind)) continue;
    if (!isHandbookSafeFeature(f, { allowPerson: false })) continue;
    const decadeYears = (p.eraBuckets ?? [])
      .map(parseDecadeYear)
      .filter((y): y is number => y !== null)
      .sort((x, y) => x - y);
    const year = decadeYears[0] ?? null;
    const summary = p.oneLineStory?.trim();
    if (!year || !summary || summary.length < 36) continue;
    eligible.push({
      id: p.entityId,
      name: p.displayName,
      place: p.stateName ?? p.statePostalCode ?? 'United States',
      year,
      kind: p.kind,
      summary: summary.replace(/\s*—\s*/g, ', '),
    });
    if (eligible.length >= 40) break;
  }

  const generated: TimelineCheckItem[] = [];
  for (let i = 0; i + 1 < eligible.length && generated.length < 6; i += 2) {
    const a = eligible[i]!;
    const b = eligible[i + 1]!;
    if (Math.abs(a.year - b.year) < 20) continue;
    const earlier = a.year < b.year ? 'A' : 'B';
    const first = earlier === 'A' ? a : b;
    const second = earlier === 'A' ? b : a;
    const iconFor = (k: string): NavIconName =>
      k === 'invention'
        ? 'invention'
        : k === 'school'
          ? 'school'
          : k === 'law'
            ? 'law'
            : k === 'publication'
              ? 'publication'
              : k === 'institution'
                ? 'institution'
                : 'organization';
    generated.push({
      id: `live-tl-${a.id}-${b.id}`,
      prompt: 'Which era came first in the archive?',
      optionA: {
        title: a.name,
        subtitle: a.place,
        year: a.year,
        yearLabel: `${a.year}s`,
        icon: iconFor(a.kind),
      },
      optionB: {
        title: b.name,
        subtitle: b.place,
        year: b.year,
        yearLabel: `${b.year}s`,
        icon: iconFor(b.kind),
      },
      earlierOption: earlier,
      explanation: `${first.name} (${first.year}s) predates ${second.name} (${second.year}s). ${first.summary}`,
      source: 'BlackStory Active Release · High-confidence archive records',
    });
  }

  return [...TIMELINE_CHECKS, ...generated];
}

/**
 * Theme-impact packet contract: the public answer unit for a canonical
 * theme-impact question (Q1–Q9). Composes observation/derived/artifact refs with
 * provenance, method stance, and gap labels. Juxtaposition is the default;
 * gated causal language requires claim ids. Does not ingest or publish data.
 */
import type { ThemeImpactThemeId } from './theme-impact-questions.js';
import { assertNoSecondarySourceObservationLaundering } from './coverage-manifest.js';
import type { StatisticalGeographyType } from './types.js';

export const THEME_IMPACT_PACKET_KIND = 'theme.impact.packet.v1' as const;

/**
 * Public methodology citations for theme-impact content. Redlining-themed packets should link
 * both docs when the packet's public "methodology"/"sources" surface renders — see
 * docs/methodology/juxtaposition-not-causation.md (default juxtaposition, causal-claim gate) and
 * docs/methodology/scholarship-principles.md (§6 names the boundary-discontinuity-grade
 * citations, e.g. Aaronson/Hartley/Mazumder, Faber, NCRC, required for any gated causal claim in
 * a redlining narrative). Additive reference only — does not change packet shape or the publish
 * gate below (the recorded change owns structural changes to that gate).
 */
export const THEME_IMPACT_METHODOLOGY_DOC_PATHS = Object.freeze([
  'docs/methodology/juxtaposition-not-causation.md',
  'docs/methodology/scholarship-principles.md',
] as const);

export const THEME_IMPACT_METHOD_STANCES = ['juxtaposition', 'gated_causal_claim'] as const;
export type ThemeImpactMethodStance = (typeof THEME_IMPACT_METHOD_STANCES)[number];

export const THEME_IMPACT_PACKET_STATUSES = ['draft', 'review', 'published'] as const;
export type ThemeImpactPacketStatus = (typeof THEME_IMPACT_PACKET_STATUSES)[number];

export const THEME_IMPACT_GAP_STATES = ['insufficient_evidence', 'modeled'] as const;
export type ThemeImpactGapState = (typeof THEME_IMPACT_GAP_STATES)[number];

/**
 * Multi-decade evidence-spine checklist. A published theme-impact
 * packet must account for every item — either with real evidence in the packet,
 * or with an explicit gap_state entry naming why the spine is missing. Silent
 * absence (an item just not mentioned) is never acceptable for a published packet.
 */
export const THEME_IMPACT_MULTI_DECADE_CHECKLIST_ITEMS = [
  /** At least one primary observation/derived/artifact anchoring the theme. */
  'primary_layer',
  /** Historical-geography -> modern-tract (or county) crosswalk backing the geography. */
  'crosswalk_layer',
  /** Outcomes measured across more than one era/decade, not a single snapshot. */
  'longitudinal_outcomes',
  /** Named person/organization/institution entities bound to the packet. */
  'named_actors',
  /** Dated artifacts/events forming a timeline, not a single undated fact. */
  'event_timeline',
  /** Explicit causal-confidence stance (juxtaposition vs. gated_causal_claim + claim ids). */
  'causal_confidence_metadata',
] as const;
export type ThemeImpactMultiDecadeChecklistItem =
  (typeof THEME_IMPACT_MULTI_DECADE_CHECKLIST_ITEMS)[number];

/** A checklist item is either backed by real packet content, or named as a gap. */
export type ThemeImpactChecklistEntry =
  | { readonly present: true }
  | {
      readonly present: false;
      readonly gapState: ThemeImpactGapState;
      /** Human-readable reason the spine is missing (e.g. "no NHGIS API key registered"). */
      readonly note: string;
    };

export type ThemeImpactMultiDecadeChecklist = Readonly<
  Record<ThemeImpactMultiDecadeChecklistItem, ThemeImpactChecklistEntry>
>;

export const THEME_IMPACT_BINDING_PURPOSES = ['map_panel', 'story', 'research'] as const;
export type ThemeImpactBindingPurpose = (typeof THEME_IMPACT_BINDING_PURPOSES)[number];

/** Provenance quartet + human-readable citation required on public numbers. */
export type ThemeImpactProvenanceQuartet = {
  readonly source: string;
  readonly sourceUrl: string;
  readonly retrievedAt: string;
  readonly contentHash: string;
  readonly humanCitation: string;
};

export type ThemeImpactPacketGeography = {
  readonly geographyType: StatisticalGeographyType | 'custom_polygon' | 'holc_poly';
  readonly boundaryVersion: string;
  readonly jurisdictionId?: string;
  readonly label?: string;
};

/**
 * One supporting document reference. Publication resolves the exact claim revision,
 * selector and assessed work lineage from the database; a URL alone is discovery.
 */
export type ThemeImpactAnchor = {
  readonly claimId?: string;
  readonly claimVersionId?: string;
  readonly selectorId?: string;
  readonly url: string;
  readonly label: string;
};

export type ThemeImpactPacketObservation = {
  readonly observationId: string;
  readonly metricId: string;
  readonly estimate: number;
  readonly unit: string;
  readonly referencePeriod: string;
  readonly provenance: ThemeImpactProvenanceQuartet;
  readonly label?: string;
  readonly anchors?: readonly ThemeImpactAnchor[];
  readonly replicationVerified?: boolean;
};

export type ThemeImpactPacketDerived = {
  readonly derivedId: string;
  readonly methodId: string;
  readonly value: number;
  readonly unit: string;
  readonly status: 'derived' | 'modeled' | 'statutory_rule';
  readonly formula: string;
  readonly inputObservationIds: readonly string[];
  readonly provenance: ThemeImpactProvenanceQuartet;
  readonly label?: string;
  /** Required when `status === 'statutory_rule'` and `inputObservationIds` is empty. */
  readonly statutoryCitation?: string;
};

/** One pinned verbatim excerpt inside a structured source-conflict record. */
export type ThemeImpactSourceConflictExcerpt = {
  readonly citation: string;
  readonly contentHash: string;
  readonly excerpt: string;
  readonly sourceUrl?: string;
};

/**
 * Structured record of a conflict between primary authorities (statute vs. agency manual,
 * competing federal vintages, or statutory text vs. observed administrative practice).
 */
export type ThemeImpactSourceConflict = {
  readonly conflictId: string;
  readonly question: string;
  readonly adoptedReading: string;
  readonly alternatives: readonly string[];
  readonly basis: string;
  readonly excerpts: readonly ThemeImpactSourceConflictExcerpt[];
};

/**
 * Optional scholarly-citation metadata for an artifact whose source is a peer-reviewed
 * paper (criterion 2). When present, `doi` is checked against Crossref/OpenAlex at
 * validate time (gated behind CHECK_DOIS=1 — see checkDoiCitation and the validate wiring
 * in ops-data/scripts/theme-packets.ts) so a citation can't silently drift or be fabricated
 * with a plausible-looking DOI attached. Mirrors StoryScholarlyCitationDoc in
 * @repo/schemas — same shape, kept local here since this file has no schemas dependency.
 */
export type ThemeImpactScholarlyCitation = {
  readonly doi: string;
  readonly title: string;
  readonly firstAuthorSurname: string;
  readonly venue: string;
};

export type ThemeImpactPacketArtifact = {
  readonly artifactId: string;
  readonly artifactClass: string;
  readonly title: string;
  readonly citation: string;
  readonly provenance: ThemeImpactProvenanceQuartet;
  readonly dated?: string;
  readonly summary?: string;
  readonly uncertaintyLabel?: string;
  readonly claimId?: string;
  readonly captureId?: string;
  readonly sourceUrl?: string;
  readonly scholarlyCitation?: ThemeImpactScholarlyCitation;
};

export type ThemeImpactEntityBinding = {
  readonly entityId: string;
  readonly purpose: ThemeImpactBindingPurpose;
};

export type ThemeImpactPacket = {
  readonly kind: typeof THEME_IMPACT_PACKET_KIND;
  readonly id: string;
  readonly questionId: string;
  readonly themeId: ThemeImpactThemeId;
  readonly title: string;
  readonly summary: string;
  readonly policyEras: readonly string[];
  readonly geography: ThemeImpactPacketGeography;
  readonly methodStance: ThemeImpactMethodStance;
  readonly methodNote: string;
  readonly observations: readonly ThemeImpactPacketObservation[];
  readonly derived: readonly ThemeImpactPacketDerived[];
  readonly artifacts: readonly ThemeImpactPacketArtifact[];
  readonly gapStates: readonly ThemeImpactGapState[];
  readonly entityBinding?: ThemeImpactEntityBinding;
  readonly causalClaimIds?: readonly string[];
  readonly sourceConflicts?: readonly ThemeImpactSourceConflict[];
  readonly multiDecadeChecklist?: ThemeImpactMultiDecadeChecklist;
  readonly status: ThemeImpactPacketStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
};

export type BuildThemeImpactPacketInput = {
  readonly id: string;
  readonly questionId: string;
  readonly themeId: ThemeImpactThemeId;
  readonly title: string;
  readonly summary?: string;
  readonly policyEras?: readonly string[];
  readonly geography: ThemeImpactPacketGeography;
  readonly methodStance?: ThemeImpactMethodStance;
  readonly methodNote: string;
  readonly observations?: readonly ThemeImpactPacketObservation[];
  readonly derived?: readonly ThemeImpactPacketDerived[];
  readonly artifacts?: readonly ThemeImpactPacketArtifact[];
  readonly gapStates?: readonly ThemeImpactGapState[];
  readonly entityBinding?: ThemeImpactEntityBinding;
  readonly causalClaimIds?: readonly string[];
  readonly sourceConflicts?: readonly ThemeImpactSourceConflict[];
  readonly multiDecadeChecklist?: ThemeImpactMultiDecadeChecklist;
  readonly status?: ThemeImpactPacketStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
};

function freezeProvenance(p: ThemeImpactProvenanceQuartet): ThemeImpactProvenanceQuartet {
  return Object.freeze({ ...p });
}

function freezeGeography(g: ThemeImpactPacketGeography): ThemeImpactPacketGeography {
  return Object.freeze({
    geographyType: g.geographyType,
    boundaryVersion: g.boundaryVersion,
    ...(g.jurisdictionId !== undefined ? { jurisdictionId: g.jurisdictionId } : {}),
    ...(g.label !== undefined ? { label: g.label } : {}),
  });
}

function freezeObservation(row: ThemeImpactPacketObservation): ThemeImpactPacketObservation {
  return Object.freeze({
    observationId: row.observationId,
    metricId: row.metricId,
    estimate: row.estimate,
    unit: row.unit,
    referencePeriod: row.referencePeriod,
    provenance: freezeProvenance(row.provenance),
    ...(row.label !== undefined ? { label: row.label } : {}),
    ...(row.anchors !== undefined
      ? { anchors: Object.freeze(row.anchors.map((anchor) => Object.freeze({ ...anchor }))) }
      : {}),
    ...(row.replicationVerified !== undefined
      ? { replicationVerified: row.replicationVerified }
      : {}),
  });
}

function freezeDerived(row: ThemeImpactPacketDerived): ThemeImpactPacketDerived {
  return Object.freeze({
    derivedId: row.derivedId,
    methodId: row.methodId,
    value: row.value,
    unit: row.unit,
    status: row.status,
    formula: row.formula,
    inputObservationIds: Object.freeze([...row.inputObservationIds]),
    provenance: freezeProvenance(row.provenance),
    ...(row.label !== undefined ? { label: row.label } : {}),
    ...(row.statutoryCitation !== undefined ? { statutoryCitation: row.statutoryCitation } : {}),
  });
}

function freezeSourceConflict(row: ThemeImpactSourceConflict): ThemeImpactSourceConflict {
  return Object.freeze({
    conflictId: row.conflictId,
    question: row.question,
    adoptedReading: row.adoptedReading,
    alternatives: Object.freeze([...row.alternatives]),
    basis: row.basis,
    excerpts: Object.freeze(row.excerpts.map((ex) => Object.freeze({ ...ex }))),
  });
}

function freezeArtifact(row: ThemeImpactPacketArtifact): ThemeImpactPacketArtifact {
  return Object.freeze({
    artifactId: row.artifactId,
    artifactClass: row.artifactClass,
    title: row.title,
    citation: row.citation,
    provenance: freezeProvenance(row.provenance),
    ...(row.dated !== undefined ? { dated: row.dated } : {}),
    ...(row.summary !== undefined ? { summary: row.summary } : {}),
    ...(row.uncertaintyLabel !== undefined ? { uncertaintyLabel: row.uncertaintyLabel } : {}),
    ...(row.claimId !== undefined ? { claimId: row.claimId } : {}),
    ...(row.captureId !== undefined ? { captureId: row.captureId } : {}),
    ...(row.sourceUrl !== undefined ? { sourceUrl: row.sourceUrl } : {}),
  });
}

function requireNonEmpty(value: string, label: string): void {
  if (!value.trim()) {
    throw new Error(`${label} must be non-empty`);
  }
}

function provenanceComplete(p: ThemeImpactProvenanceQuartet, path: string): void {
  requireNonEmpty(p.source, `${path}.source`);
  requireNonEmpty(p.sourceUrl, `${path}.sourceUrl`);
  requireNonEmpty(p.retrievedAt, `${path}.retrievedAt`);
  requireNonEmpty(p.contentHash, `${path}.contentHash`);
  requireNonEmpty(p.humanCitation, `${path}.humanCitation`);
}

function freezeChecklistEntry(entry: ThemeImpactChecklistEntry): ThemeImpactChecklistEntry {
  return entry.present
    ? Object.freeze({ present: true })
    : Object.freeze({ present: false, gapState: entry.gapState, note: entry.note });
}

function freezeMultiDecadeChecklist(
  checklist: ThemeImpactMultiDecadeChecklist,
): ThemeImpactMultiDecadeChecklist {
  const frozen = {} as Record<ThemeImpactMultiDecadeChecklistItem, ThemeImpactChecklistEntry>;
  for (const item of THEME_IMPACT_MULTI_DECADE_CHECKLIST_ITEMS) {
    if (checklist[item] !== undefined) {
      frozen[item] = freezeChecklistEntry(checklist[item]);
    }
  }
  return Object.freeze(frozen);
}

function present(): ThemeImpactChecklistEntry {
  return { present: true };
}

function gap(gapState: ThemeImpactGapState, note: string): ThemeImpactChecklistEntry {
  return { present: false, gapState, note };
}

/**
 * Derives the multi-decade checklist from what the packet actually contains —
 * never fabricates presence. Callers that have crosswalk/longitudinal/actor
 * evidence not representable in the current shape should pass an explicit
 * `multiDecadeChecklist` to `buildThemeImpactPacket` instead of relying on this.
 */
export function deriveDefaultMultiDecadeChecklist(
  input: Pick<
    BuildThemeImpactPacketInput,
    'observations' | 'derived' | 'artifacts' | 'entityBinding' | 'geography'
  >,
): ThemeImpactMultiDecadeChecklist {
  const observations = input.observations ?? [];
  const derived = input.derived ?? [];
  const artifacts = input.artifacts ?? [];

  const referencePeriods = new Set<string>([
    ...observations.map((o) => o.referencePeriod),
    ...artifacts.map((a) => a.dated).filter((d): d is string => Boolean(d)),
  ]);

  return {
    primary_layer:
      observations.length + derived.length + artifacts.length > 0
        ? present()
        : gap(
            'insufficient_evidence',
            'no observations, derived measurements, or artifacts on this packet',
          ),
    crosswalk_layer: gap(
      'insufficient_evidence',
      "no HOLC-polygon -> modern-tract (or historical-geography -> modern-jurisdiction) crosswalk applied to this packet's geography yet",
    ),
    longitudinal_outcomes:
      referencePeriods.size >= 2
        ? present()
        : gap(
            'insufficient_evidence',
            'packet carries a single reference period; no era-spanning observations yet',
          ),
    named_actors:
      input.entityBinding !== undefined
        ? present()
        : gap('insufficient_evidence', 'no named-actor entity binding on this packet'),
    event_timeline: artifacts.some((a) => Boolean(a.dated))
      ? present()
      : gap(
          'insufficient_evidence',
          'no dated artifacts on this packet to anchor an event timeline',
        ),
    causal_confidence_metadata: present(),
  };
}

/** Pure builder for a theme-impact answer packet. */
export function buildThemeImpactPacket(input: BuildThemeImpactPacketInput): ThemeImpactPacket {
  requireNonEmpty(input.id, 'id');
  requireNonEmpty(input.questionId, 'questionId');
  requireNonEmpty(input.title, 'title');
  requireNonEmpty(input.methodNote, 'methodNote');
  requireNonEmpty(input.geography.boundaryVersion, 'geography.boundaryVersion');
  requireNonEmpty(input.createdAt, 'createdAt');
  requireNonEmpty(input.updatedAt, 'updatedAt');

  return Object.freeze({
    kind: THEME_IMPACT_PACKET_KIND,
    id: input.id,
    questionId: input.questionId,
    themeId: input.themeId,
    title: input.title,
    summary: input.summary ?? '',
    policyEras: Object.freeze([...(input.policyEras ?? [])]),
    geography: freezeGeography(input.geography),
    methodStance: input.methodStance ?? 'juxtaposition',
    methodNote: input.methodNote,
    observations: Object.freeze((input.observations ?? []).map(freezeObservation)),
    derived: Object.freeze((input.derived ?? []).map(freezeDerived)),
    artifacts: Object.freeze((input.artifacts ?? []).map(freezeArtifact)),
    gapStates: Object.freeze([...(input.gapStates ?? [])]),
    ...(input.entityBinding !== undefined
      ? { entityBinding: Object.freeze({ ...input.entityBinding }) }
      : {}),
    ...(input.causalClaimIds !== undefined
      ? { causalClaimIds: Object.freeze([...input.causalClaimIds]) }
      : {}),
    ...(input.sourceConflicts !== undefined
      ? { sourceConflicts: Object.freeze(input.sourceConflicts.map(freezeSourceConflict)) }
      : {}),
    multiDecadeChecklist: freezeMultiDecadeChecklist(
      input.multiDecadeChecklist ?? deriveDefaultMultiDecadeChecklist(input),
    ),
    status: input.status ?? 'draft',
    createdAt: input.createdAt,
    updatedAt: input.updatedAt,
  });
}

/**
 * Fail-closed publish gate. Published packets must carry full provenance on every
 * observation and derived row. `gated_causal_claim` requires at least one claim id
 * (artifact.claimId or causalClaimIds). Q10-style methodology packets may publish
 * with empty metrics when methodNote is present and questionId is Q10.
 */
export function assertThemeImpactPacketPublishable(packet: ThemeImpactPacket): void {
  if (packet.status !== 'published') {
    throw new Error('assertThemeImpactPacketPublishable requires status published');
  }
  requireNonEmpty(packet.methodNote, 'methodNote');

  const isMethodologyGate = packet.questionId === 'Q10';
  if (
    !isMethodologyGate &&
    packet.observations.length === 0 &&
    packet.derived.length === 0 &&
    packet.artifacts.length === 0
  ) {
    throw new Error(
      'published theme-impact packet requires observations, derived measurements, or artifacts',
    );
  }

  assertNoSecondarySourceObservationLaundering(packet.observations);
  packet.observations.forEach((row, index) => {
    provenanceComplete(row.provenance, `observations[${index}].provenance`);
  });
  packet.derived.forEach((row, index) => {
    provenanceComplete(row.provenance, `derived[${index}].provenance`);
    requireNonEmpty(row.formula, `derived[${index}].formula`);
    if (row.status === 'statutory_rule') {
      if (!row.statutoryCitation?.trim() && row.inputObservationIds.length < 1) {
        throw new Error(
          `derived[${index}] with status statutory_rule requires statutoryCitation or inputObservationIds`,
        );
      }
    } else if (row.inputObservationIds.length < 1) {
      throw new Error(`derived[${index}] requires inputObservationIds`);
    }
  });
  packet.artifacts.forEach((row, index) => {
    provenanceComplete(row.provenance, `artifacts[${index}].provenance`);
  });
  (packet.sourceConflicts ?? []).forEach((conflict, index) => {
    requireNonEmpty(conflict.conflictId, `sourceConflicts[${index}].conflictId`);
    requireNonEmpty(conflict.question, `sourceConflicts[${index}].question`);
    requireNonEmpty(conflict.adoptedReading, `sourceConflicts[${index}].adoptedReading`);
    requireNonEmpty(conflict.basis, `sourceConflicts[${index}].basis`);
    if (conflict.excerpts.length < 2) {
      throw new Error(`sourceConflicts[${index}] requires at least 2 verbatim excerpts`);
    }
    conflict.excerpts.forEach((ex, exIndex) => {
      requireNonEmpty(ex.citation, `sourceConflicts[${index}].excerpts[${exIndex}].citation`);
      requireNonEmpty(ex.contentHash, `sourceConflicts[${index}].excerpts[${exIndex}].contentHash`);
      requireNonEmpty(ex.excerpt, `sourceConflicts[${index}].excerpts[${exIndex}].excerpt`);
    });
  });

  if (packet.methodStance === 'gated_causal_claim') {
    const fromArtifacts = packet.artifacts.some((a) => Boolean(a.claimId?.trim()));
    const fromExplicit = (packet.causalClaimIds ?? []).some((id) => Boolean(id.trim()));
    if (!fromArtifacts && !fromExplicit) {
      throw new Error(
        'gated_causal_claim requires claimId on an artifact or causalClaimIds on the packet',
      );
    }
  }

  if (!isMethodologyGate) {
    assertThemeImpactPacketMultiDecadeChecklist(packet);
  }
}

/**
 * Multi-decade evidence-spine checklist gate (repo-xez5.7). A publishable packet
 * must declare all six checklist items: primary_layer, crosswalk_layer,
 * longitudinal_outcomes, named_actors, event_timeline, causal_confidence_metadata.
 * Each item must be either `{ present: true }` (backed by real packet content) or
 * an explicit gap_state entry naming why the spine is missing. A missing key —
 * the item simply absent from the checklist — fails closed: silent absence is
 * never treated as "not applicable."
 */
export function assertThemeImpactPacketMultiDecadeChecklist(packet: ThemeImpactPacket): void {
  const checklist = packet.multiDecadeChecklist;
  if (checklist === undefined) {
    throw new Error(
      'published theme-impact packet requires multiDecadeChecklist ' +
        `(${THEME_IMPACT_MULTI_DECADE_CHECKLIST_ITEMS.join(', ')})`,
    );
  }
  for (const item of THEME_IMPACT_MULTI_DECADE_CHECKLIST_ITEMS) {
    const entry = checklist[item];
    if (entry === undefined) {
      throw new Error(`multiDecadeChecklist missing required item "${item}"`);
    }
    if (entry.present) continue;
    if (!THEME_IMPACT_GAP_STATES.includes(entry.gapState)) {
      throw new Error(`multiDecadeChecklist["${item}"].gapState must be a valid gap_state`);
    }
    requireNonEmpty(entry.note, `multiDecadeChecklist["${item}"].note`);
  }
}

/** Sample redlining Q3 packet for tests and UI fixtures. */
export function createRedliningQ3FixturePacket(
  overrides?: Partial<BuildThemeImpactPacketInput>,
): ThemeImpactPacket {
  const provenance: ThemeImpactProvenanceQuartet = {
    source: 'ACS 5-Year Detailed Tables',
    sourceUrl: 'https://api.census.gov/data/2022/acs/acs5',
    retrievedAt: '2026-07-22T12:00:00.000Z',
    contentHash: 'sha256:fixture-acs-homeownership-black-county',
    humanCitation: 'U.S. Census Bureau, ACS 2018–2022 5-Year, table B25003B (fixture).',
  };

  return buildThemeImpactPacket({
    id: 'tip_fixture_redlining_q3_baltimore',
    questionId: 'Q3',
    themeId: 'redlining',
    title: 'Black homeownership across housing-credit eras (Baltimore metro fixture)',
    summary:
      'County indicators shown beside HOLC-era context for juxtaposition — not proof of a single cause.',
    policyEras: ['holc_fha', 'fair_housing', 'cra_contemporary'],
    geography: {
      geographyType: 'county',
      jurisdictionId: 'county:24510',
      boundaryVersion: 'county-2020',
      label: 'Baltimore city, MD (fixture)',
    },
    methodStance: 'juxtaposition',
    methodNote:
      'Indicators are placed next to redlining history for context. Juxtaposition is not causation.',
    observations: [
      {
        observationId: 'obs_fixture_homeownership_black',
        metricId: 'acs-homeownership-rate-black-county',
        estimate: 42.1,
        unit: 'percent',
        referencePeriod: '2018-2022',
        label: 'Black homeownership rate',
        provenance,
      },
    ],
    derived: [
      {
        derivedId: 'der_fixture_income_gap',
        methodId: 'black_white_income_gap',
        value: -18_400,
        unit: 'USD',
        status: 'derived',
        formula: 'median_hh_income_black - median_hh_income_white',
        inputObservationIds: ['obs_fixture_income_black', 'obs_fixture_income_white'],
        label: 'Black–White median household income gap',
        provenance: {
          ...provenance,
          contentHash: 'sha256:fixture-income-gap',
          humanCitation: 'Derived from ACS B19013B / B19013A (fixture).',
        },
      },
    ],
    artifacts: [
      {
        artifactId: 'art_fixture_holc_note',
        artifactClass: 'cartographic_grade_map',
        title: 'HOLC residential security map (fixture citation)',
        citation: 'Mapping Inequality / HOLC (fixture — rights review before commercial surface).',
        provenance: {
          source: 'mapping-inequality-holc',
          sourceUrl: 'https://dsl.richmond.edu/panorama/redlining/',
          retrievedAt: '2026-07-22T12:00:00.000Z',
          contentHash: 'sha256:fixture-holc-note',
          humanCitation: 'Mapping Inequality / HOLC residential security map (test fixture).',
        },
        dated: '1937',
        uncertaintyLabel: 'Grade polygons are historical; modern boundaries differ.',
      },
    ],
    gapStates: ['insufficient_evidence'],
    status: 'draft',
    createdAt: '2026-07-22T15:00:00.000Z',
    updatedAt: '2026-07-22T15:00:00.000Z',
    ...overrides,
  });
}

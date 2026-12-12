/**
 * Institution-host registry used by source classification. Registration requires an institution's
 * root official website (Wikidata P856), a library/research authority identifier, and an allowed
 * organization class. Deep article links cannot establish authority over a publisher's domain.
 *
 * Hostnames are compared exactly, including the permitted www variant. Wikipedia's website text
 * alone cannot register a host. Non-government TLDs receive government classification only when
 * the registered item is a government agency; .gov/.mil classification happens before lookup.
 * These signals identify institutional custody, not the truth or fitness of an individual claim.
 *
 * Entries carry verifiedAt. The verify command rechecks registration evidence and HTTPS access,
 * reports drift, and exits nonzero without deleting entries after transient network failures.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isWikipediaHost } from './tier1-sources.ts';

const REGISTER_PATH = join(dirname(fileURLToPath(import.meta.url)), 'source-register.json');

/** Organization types reachable through WIKIDATA_CLASS_ALLOWLIST. */
export const SOURCE_REGISTER_ORG_TYPES = [
  /** A collecting institution with a curatorial staff. The plain case for the whole register. */
  'museum',
  /** Holds original records. The closest a secondary host gets to primary evidence. */
  'archive',
  /** Includes public libraries with named research collections — Schomburg, Harsh, Vivian Harsh. */
  'library',
  /** State and county historical societies. */
  'historical_society',
  /** Scholarly and professional bodies — ACS, AIP, IEEE, SABR — publishing edited scholarship. */
  'learned_society',
  /** State encyclopedias with named editors and a review process, not open wikis. */
  'encyclopedia',
  /** Degree-granting institutions, including the ones that host a state hall of fame. */
  'university',
  /** Research institutes and centers that publish their own findings. */
  'research_institute',
  /** Halls of fame: the canonical roster of their own inductees, and nothing beyond that. */
  'hall_of_fame',
  /** A government body that is not on a government TLD — a state park service on `.org`. */
  'government_agency',
  /** Public broadcasters with editorial independence and a newsroom, not a syndicator. */
  'public_broadcaster',
  /** Preservation trusts, heritage trails, cultural foundations. */
  'cultural_institution',
  /** Cemeteries and burial grounds that publish their own interment records. */
  'cemetery',
  /** A newspaper of record. Registered so it grades as reportage, not so it grades higher. */
  'news_publisher',
] as const;

export type SourceRegisterOrgType = (typeof SOURCE_REGISTER_ORG_TYPES)[number];

/** The confidence-engine source classes the register can assign. */
export type SourceRegisterClass = 'government_record' | 'reputable_secondary' | 'news_reportage';

/**
 * What each organization type is worth to the confidence engine.
 *
 * Only a government agency reaches `government_record`, and only under the extra check in
 * `verdictForCandidate`. A newspaper grades `news_reportage` (0.55) — LOWER than the 0.75 an
 * unregistered-but-recognized host would get from the curated list. That is the point: the
 * register exists to place a host correctly, not to promote it.
 */
export const ORG_TYPE_SOURCE_CLASS: Readonly<Record<SourceRegisterOrgType, SourceRegisterClass>> = {
  museum: 'reputable_secondary',
  archive: 'reputable_secondary',
  library: 'reputable_secondary',
  historical_society: 'reputable_secondary',
  learned_society: 'reputable_secondary',
  encyclopedia: 'reputable_secondary',
  university: 'reputable_secondary',
  research_institute: 'reputable_secondary',
  hall_of_fame: 'reputable_secondary',
  government_agency: 'government_record',
  public_broadcaster: 'reputable_secondary',
  cultural_institution: 'reputable_secondary',
  cemetery: 'reputable_secondary',
  news_publisher: 'news_reportage',
};

/**
 * Wikidata classes that qualify a host, and the organization type each yields.
 *
 * These are ROOTS: an item qualifies when its P31 reaches one of them through P279* (subclass
 * of, transitively). "State historical society of Minnesota" does not need its own line here;
 * it is a subclass of historical society. That closure is what makes this scale without anyone
 * typing hosts into a source file.
 *
 * Roots are chosen narrow on purpose. `organization` (Q43229) and `nonprofit organization`
 * (Q163740) are excluded even though most entries would satisfy them, because every
 * incorporated body in the world is one and the test would stop meaning anything. An
 * institution whose only claim is "nonprofit" comes back `review` and a person decides.
 *
 * Each root, and why it is here:
 * - Q33506 museum, Q166118 archives, Q7075 library — collecting institutions; the register's
 *   core case, and the class of body IMLS and national libraries actually catalog.
 * - Q5774403 historical society — the state and county societies whose misclassification as
 *   `unknown` is the measured problem this register fixes.
 * - Q955824 learned society — a scholarly body whose publications are edited and attributable.
 * - Q5292 encyclopedia and Q615699 online encyclopedia — reference works with named editors.
 *   Wikipedia does not reach the register through this door: it is handled earlier as a bridge
 *   source, before the register is consulted.
 * - Q3918 university and Q38723 higher education institution — the register's `.edu` case,
 *   and the route by which a university-hosted hall of fame (samford.edu) is placed.
 * - Q31855 research institute — publishes its own findings under its own name.
 * - Q1046088 hall of fame — authoritative for its own inductee roster.
 * - Q327333 government agency and Q20857085 state agency of the United States — the only route
 *   to `government_record` off a government TLD.
 * - Q1126006 public broadcaster — an editorially independent newsroom, distinct from a
 *   commercial outlet, and the class WLRN and its peers sit in.
 * - Q3152824 cultural institution — preservation trusts and heritage trails that are none of
 *   the above.
 * - Q39614 cemetery — burial grounds publishing their own interment records.
 * - Q11032 newspaper — present so a newspaper is graded AS a newspaper rather than falling to
 *   `unknown` or being mistaken for an institution.
 */
export const WIKIDATA_CLASS_ALLOWLIST: Readonly<Record<string, SourceRegisterOrgType>> = {
  Q33506: 'museum',
  Q166118: 'archive',
  Q7075: 'library',
  Q5774403: 'historical_society',
  Q955824: 'learned_society',
  Q5292: 'encyclopedia',
  Q615699: 'encyclopedia',
  Q3918: 'university',
  Q38723: 'university',
  Q31855: 'research_institute',
  Q1046088: 'hall_of_fame',
  Q327333: 'government_agency',
  Q20857085: 'government_agency',
  Q1126006: 'public_broadcaster',
  Q3152824: 'cultural_institution',
  Q39614: 'cemetery',
  Q11032: 'news_publisher',
};

/** Authority-control identifier properties, most specific to institutions first. */
export const AUTHORITY_ID_PROPERTIES = {
  P244: 'lcnaf',
  P214: 'viaf',
  P213: 'isni',
  P6782: 'ror',
  P2427: 'grid',
  P6006: 'imls',
} as const;

export type AuthorityIdKey = (typeof AUTHORITY_ID_PROPERTIES)[keyof typeof AUTHORITY_ID_PROPERTIES];

export type WikidataRegisterBasis = {
  /** The Wikidata item the entry rests on. */
  readonly wikidata: string;
  /** The P856 value that matched the host, as stored on the item. */
  readonly officialWebsite: string;
  /** At least one is required; an entry with none of these is not acceptable. */
  readonly authorityIds: Partial<Record<AuthorityIdKey, string>>;
  /** The item's own P31 values, before subclass closure — kept so drift is visible. */
  readonly instanceOf: readonly string[];
};

/** One isolated assessor's verdict on a publisher (see `docs/research/source-assessment.md`). */
export type SourceAssessment = {
  /** e.g. `claude-session:claude-sonnet-5-5` or `codex-review:gpt-6.1-sol`. */
  readonly actorId: string;
  /** The model vendor; the two assessments behind an entry must differ. */
  readonly family: string;
  readonly recommendation: 'register' | 'refuse';
  /** The class follows from this, via ORG_TYPE_SOURCE_CLASS; an assessor never names a class. */
  readonly orgType: SourceRegisterOrgType;
  readonly reason: string;
  /** Pages the assessor opened, with a verbatim passage from each. */
  readonly evidence: readonly { readonly url: string; readonly quote: string }[];
};

/**
 * For a publisher Wikidata cannot vouch for (no item, or an item with no authority identifier):
 * two isolated assessments by different vendors that researched the publisher itself, without
 * seeing the record or claim the host would unblock. Owner decision 2026-11-25.
 */
export type AgentAssessmentBasis = {
  readonly kind: 'agent-assessment';
  readonly assessments: readonly SourceAssessment[];
};

export type SourceRegisterBasis = WikidataRegisterBasis | AgentAssessmentBasis;

export function isAgentAssessmentBasis(basis: SourceRegisterBasis): basis is AgentAssessmentBasis {
  return (basis as AgentAssessmentBasis).kind === 'agent-assessment';
}

export type SourceRegisterEntry = {
  /** A registrable-domain suffix, matched as host-or-subdomain. Never a substring. */
  readonly host: string;
  readonly sourceClass: SourceRegisterClass;
  readonly orgType: SourceRegisterOrgType;
  readonly label: string;
  readonly basis: SourceRegisterBasis;
  /**
   * Who accepted the entry: a person, or for an agent-assessment basis the two assessors
   * (agent validation is the gate, owner decision 2026-11-08).
   */
  readonly reviewedBy: string;
  readonly reviewedAt: string;
  /** Last time `verify` re-checked the basis (Wikidata and the live host, or liveness only). */
  readonly verifiedAt: string;
  readonly notes?: string;
};

export type SourceRegisterFile = {
  readonly version: number;
  readonly entries: readonly SourceRegisterEntry[];
};

let cached: SourceRegisterFile | undefined;

/** Reads the register from disk once per process. */
export function loadSourceRegister(): SourceRegisterFile {
  cached ??= JSON.parse(readFileSync(REGISTER_PATH, 'utf8')) as SourceRegisterFile;
  return cached;
}

/** Test seam: replaces the in-process register. Pass `undefined` to fall back to the file. */
export function setSourceRegisterForTesting(file: SourceRegisterFile | undefined): void {
  cached = file;
}

/** Absolute path of the register file, for the CLI that writes it. */
export function sourceRegisterPath(): string {
  return REGISTER_PATH;
}

function normalizeHostname(hostname: string): string {
  // Trailing dot is the DNS root and is not part of the name for comparison purposes.
  return hostname.toLowerCase().replace(/\.$/u, '');
}

/**
 * True when `hostname` is exactly `host` or a subdomain of it.
 *
 * The same rule `tier1-sources.ts` uses, and for the same reason: a substring test would accept
 * `nypl.org.evil.example` as the New York Public Library
 * (CodeQL js/incomplete-url-substring-sanitization).
 */
export function hostMatchesRegisterHost(hostname: string, host: string): boolean {
  const normalized = normalizeHostname(hostname);
  const target = normalizeHostname(host);
  return normalized === target || normalized.endsWith(`.${target}`);
}

/**
 * The register entry covering `hostname`, or undefined.
 *
 * When two entries could match — a host and a parent domain both registered — the more specific
 * one wins, so a subdomain can be classified differently from its parent if someone ever needs
 * that.
 */
export function lookupSourceRegister(
  hostname: string | undefined,
): SourceRegisterEntry | undefined {
  if (hostname === undefined || hostname.trim().length === 0) return undefined;
  const normalized = normalizeHostname(hostname);
  let best: SourceRegisterEntry | undefined;
  for (const entry of loadSourceRegister().entries) {
    if (!hostMatchesRegisterHost(normalized, entry.host)) continue;
    if (best === undefined || entry.host.length > best.host.length) best = entry;
  }
  return best;
}

/** Same lookup, keyed by a full URL. Returns undefined for anything that is not a URL. */
export function lookupSourceRegisterByUrl(
  url: string | undefined,
): SourceRegisterEntry | undefined {
  if (!url) return undefined;
  try {
    return lookupSourceRegister(new URL(url).hostname);
  } catch {
    return undefined;
  }
}

const CLASS_RANK: Readonly<Record<SourceRegisterClass, number>> = {
  news_reportage: 0,
  reputable_secondary: 1,
  government_record: 2,
};

function registrableDomainForHost(hostname: string): string {
  const normalized = normalizeHostname(hostname);
  const labels = normalized.split('.');
  if (labels.length <= 2) return normalized;
  const keep = /\.(state|k12)\.[a-z]{2}\.us$/u.test(normalized)
    ? 4
    : /\.(gov|org|ac|co|edu)\.[a-z]{2}$/u.test(normalized)
      ? 3
      : 2;
  return labels.slice(-keep).join('.');
}

/** True when `evidenceHost` is the same host, a parent, a subdomain, or a sibling under the same registrable domain as `targetHost`. */
export function isSameSiteFamily(evidenceHost: string, targetHost: string): boolean {
  return (
    hostMatchesRegisterHost(evidenceHost, targetHost) ||
    hostMatchesRegisterHost(targetHost, evidenceHost) ||
    registrableDomainForHost(evidenceHost) === registrableDomainForHost(targetHost)
  );
}

/**
 * Build a register entry from two isolated source assessments, or say why not. Both assessors
 * must come from different model vendors, both must recommend registering, and each must cite at
 * least one https page that is not on the host's site family and not Wikipedia (a publisher
 * describing itself is not an assessment of it, and Wikipedia is a bridge source). The class follows from each assessor's organization type, and the entry
 * takes the LOWER of the two. Government authority is never granted this way: a government
 * agency belongs on a government TLD or behind a Wikidata authority record.
 */
export function entryFromAssessments(input: {
  readonly host: string;
  readonly label: string;
  readonly assessments: readonly SourceAssessment[];
  readonly reviewedAt: string;
}):
  | { readonly ok: true; readonly entry: SourceRegisterEntry }
  | { readonly ok: false; readonly reason: string } {
  const { host, assessments } = input;
  if (assessments.length !== 2) return { ok: false, reason: 'needs exactly two assessments' };
  const [first, second] = assessments as [SourceAssessment, SourceAssessment];
  if (first.family.trim().toLowerCase() === second.family.trim().toLowerCase()) {
    return { ok: false, reason: 'the two assessments must come from different model vendors' };
  }
  for (const assessment of assessments) {
    if (assessment.recommendation !== 'register') {
      return { ok: false, reason: `${assessment.actorId} recommends ${assessment.recommendation}` };
    }
    if (!(assessment.orgType in ORG_TYPE_SOURCE_CLASS)) {
      return { ok: false, reason: `${assessment.actorId} gave an unknown orgType` };
    }
    if (ORG_TYPE_SOURCE_CLASS[assessment.orgType] === 'government_record') {
      return { ok: false, reason: 'government authority is never granted by assessment' };
    }
    const independent = assessment.evidence.filter((item) => {
      if (item.quote.trim().length === 0) return false;
      try {
        const url = new URL(item.url);
        // Wikipedia is a bridge source everywhere in this pipeline; it is not an assessment either.
        // Same-site parent/sibling domains are not independent third parties either.
        return (
          url.protocol === 'https:' &&
          !isSameSiteFamily(url.hostname, host) &&
          !isWikipediaHost(url.href)
        );
      } catch {
        return false;
      }
    });
    if (independent.length === 0) {
      return {
        ok: false,
        reason: `${assessment.actorId} cites no page about ${host} from another host`,
      };
    }
  }
  const lower =
    CLASS_RANK[ORG_TYPE_SOURCE_CLASS[first.orgType]] <=
    CLASS_RANK[ORG_TYPE_SOURCE_CLASS[second.orgType]]
      ? first
      : second;
  return {
    ok: true,
    entry: {
      host,
      sourceClass: ORG_TYPE_SOURCE_CLASS[lower.orgType],
      orgType: lower.orgType,
      label: input.label,
      basis: { kind: 'agent-assessment', assessments },
      reviewedBy: `agent assessment: ${first.actorId} + ${second.actorId}`,
      reviewedAt: input.reviewedAt,
      verifiedAt: input.reviewedAt,
    },
  };
}

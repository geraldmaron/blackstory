/**
 * Curated legal landscape seed catalog for web surfaces. Fixtures only — stands in for
 * legal snapshots + published `FactRecord` projections. Fact ids `BB-F-000010`+
 * are scoped to this legal catalog (distinct from retired public quick-facts seed ranges).
 */
import {
  asFactId,
  type FactRecord,
  type LegalCatalogEntry,
  type LegalPlainLanguageExplainer,
  type LegalSnapshot,
} from '@repo/domain';

export const LEGAL_SEED_RELEASE_ID = 'legal-seed-2026-08-03';

const REVIEWED_AT = '2026-08-03';
// Date the plain-language explainer text was last checked.
const EXPLAINER_REVIEWED_AT = '2026-12-10';
const RETRIEVED_AT = '2026-08-03T00:00:00.000Z';
const CAPTURE_STAMP = '20260803000000';

function archive(sourceUrl: string, changeHash?: string) {
  return {
    sourceUrl,
    officialUrl: sourceUrl,
    archivedCaptureUrl: `https://web.archive.org/web/${CAPTURE_STAMP}/${sourceUrl}`,
    retrievedAt: RETRIEVED_AT,
    ...(changeHash !== undefined ? { changeHash } : {}),
  };
}

function explainer(
  whatItSays: string,
  whatItMeans: readonly string[],
  whyItMatters: readonly string[],
  rightsToday: LegalPlainLanguageExplainer['rightsToday'],
  primarySources: LegalPlainLanguageExplainer['primarySources'],
  termOfArtLinks?: LegalPlainLanguageExplainer['termOfArtLinks'],
  now?: { standing?: string; today?: readonly string[] },
): LegalPlainLanguageExplainer {
  return {
    whatItSays,
    whatItMeans,
    whyItMatters,
    rightsToday,
    primarySources,
    reviewedAt: EXPLAINER_REVIEWED_AT,
    ...(termOfArtLinks !== undefined ? { termOfArtLinks } : {}),
    ...(now?.standing !== undefined ? { standing: now.standing } : {}),
    ...(now?.today !== undefined ? { today: now.today } : {}),
  };
}

function lawFact(
  id: string,
  slug: string,
  statement: string,
  shortStatement: string,
  entityId: string,
  enactedYear: string,
  /** Primary-source URL the citation resolves to. Verified by hand at `REVIEWED_AT`. */
  sourceUrl: string,
  /** CSL `type` — `legislation` for statutes and regulations, `legal_case` for decisions. */
  cslType: 'legislation' | 'legal_case' = 'legislation',
): FactRecord {
  return {
    id: asFactId(id),
    slug,
    statement,
    shortStatement,
    claimType: 'law',
    subjects: [{ entityId, kind: 'law', role: 'primary-subject' }],
    when: { validFrom: enactedYear, datePrecision: 'year' },
    qualifiers: [],
    counterClaims: [],
    relatedFacts: [],
    // No canonical claim ids are assigned to these seed facts. An empty derivation set skips
    // the consistency comparison; it does not establish that the citations were corroborated.
    derivedFromClaimIds: [],
    derivedFromRelationshipIds: [],
    provenance: {
      researchedBy: 'legal-seed-catalog',
      reviewedBy: 'legal-seed-editorial',
      reviewedAt: `${REVIEWED_AT}T00:00:00.000Z`,
      method: 'primary-source-legal-review',
    },
    status: 'published',
    confidence: 'established',
    citations: [
      {
        csl: {
          id: `csl-${slug}`,
          type: cslType,
          title: shortStatement,
          URL: sourceUrl,
        },
        sourceClass: 'primary',
        role: 'supports',
        excerpt: statement.slice(0, 120),
        archivedUrl: `https://web.archive.org/web/${CAPTURE_STAMP}/${sourceUrl}`,
        archivedAt: RETRIEVED_AT,
        accessedAt: RETRIEVED_AT,
      },
    ],
    revisions: [
      {
        revisionNumber: 1,
        timestamp: `${REVIEWED_AT}T00:00:00.000Z`,
        agent: { id: 'legal-seed-catalog', type: 'system', displayName: 'Legal seed catalog' },
        changeType: 'update',
        summary: 'Initial publication from curated legal snapshot seed.',
        diff: [],
      },
    ],
    createdAt: `${REVIEWED_AT}T00:00:00.000Z`,
    updatedAt: `${REVIEWED_AT}T00:00:00.000Z`,
  };
}

export const SEED_LEGAL_SNAPSHOTS: readonly LegalSnapshot[] = [
  {
    id: 'legal-cra-1964',
    slug: 'civil-rights-act-1964',
    kind: 'federal-statute',
    title: 'Civil Rights Act of 1964',
    jurisdictionId: 'us',
    lawStatus: 'amended',
    topics: ['employment', 'education'],
    citation: {
      canonicalCitation: 'Pub. L. 88-352, 78 Stat. 241 (July 2, 1964)',
      licenseTag: 'public-domain',
      archive: archive(
        'https://www.govinfo.gov/content/pkg/STATUTE-78/pdf/STATUTE-78-Pg241.pdf',
        '1964-07-02:Signed',
      ),
    },
    externalIds: [{ source: 'congress-gov-v3', externalId: '88/pub/352' }],
    factId: 'BB-F-000010',
    effectiveYear: 1964,
  },
  {
    id: 'legal-vra-1965',
    slug: 'voting-rights-act-1965',
    kind: 'federal-statute',
    title: 'Voting Rights Act of 1965',
    jurisdictionId: 'us',
    lawStatus: 'amended',
    topics: ['voting', 'constitutional'],
    citation: {
      canonicalCitation: 'Pub. L. 89-110, 79 Stat. 437 (Aug. 6, 1965)',
      licenseTag: 'public-domain',
      archive: archive(
        'https://www.govinfo.gov/content/pkg/STATUTE-79/pdf/STATUTE-79-Pg437.pdf',
        '1965-08-06:Signed',
      ),
    },
    externalIds: [{ source: 'congress-gov-v3', externalId: '89/pub/110' }],
    factId: 'BB-F-000011',
    effectiveYear: 1965,
  },
  {
    id: 'legal-fha-1968',
    slug: 'fair-housing-act-1968',
    kind: 'federal-statute',
    title: 'Fair Housing Act of 1968',
    jurisdictionId: 'us',
    // 'amended', not 'in_force': the 1974 and 1988 amendments added protected classes the
    // 1968 text did not carry (sex; handicap and familial status).
    lawStatus: 'amended',
    topics: ['housing'],
    citation: {
      canonicalCitation:
        'Pub. L. 90-284, tit. VIII, 82 Stat. 81 (Apr. 11, 1968) (codified as amended principally at 42 U.S.C. §§ 3601-3619)',
      licenseTag: 'public-domain',
      archive: archive(
        'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title42-section3604&num=0&edition=prelim',
        '1988-09-13:Pub. L. 100-430',
      ),
    },
    externalIds: [
      { source: 'congress-gov-v3', externalId: '90/pub/284' },
      { source: 'us-code-olrc', externalId: 'title42/section3604' },
    ],
    factId: 'BB-F-000012',
    effectiveYear: 1968,
  },
  {
    id: 'legal-1983',
    slug: '42-usc-1983',
    kind: 'federal-statute',
    title: '42 U.S.C. § 1983 — Civil action for deprivation of rights',
    jurisdictionId: 'us',
    lawStatus: 'amended',
    topics: ['policing', 'employment'],
    citation: {
      canonicalCitation:
        '42 U.S.C. § 1983 (R.S. § 1979; act of Apr. 20, 1871, ch. 22, § 1, 17 Stat. 13)',
      licenseTag: 'public-domain',
      // Was pointed at eCFR, which publishes regulations only and has no title-42 part 1983.
      // Section 1983 is statute; the OLRC U.S. Code is its authoritative online text.
      archive: archive('https://uscode.house.gov/us/usc/t42/s1983/', '1996-10-19:Pub. L. 104-317'),
    },
    externalIds: [{ source: 'us-code-olrc', externalId: 'title42/section1983' }],
    factId: 'BB-F-000013',
    effectiveYear: 1871,
  },
  {
    id: 'legal-brown-1954',
    slug: 'brown-v-board-of-education',
    kind: 'landmark-case',
    title: 'Brown v. Board of Education',
    jurisdictionId: 'us',
    lawStatus: 'in_force',
    topics: ['education', 'constitutional'],
    citation: {
      canonicalCitation: '347 U.S. 483 (1954)',
      licenseTag: 'public-domain',
      archive: archive(
        'https://tile.loc.gov/storage-services/service/ll/usrep/usrep347/usrep347483/usrep347483.pdf',
        '1954-05-17:347 U.S. 483',
      ),
    },
    externalIds: [{ source: 'courtlistener-bulk', externalId: '108713' }],
    factId: 'BB-F-000014',
    effectiveYear: 1954,
  },
  {
    id: 'legal-shelby-2013',
    slug: 'shelby-county-v-holder',
    kind: 'landmark-case',
    title: 'Shelby County v. Holder',
    jurisdictionId: 'us',
    lawStatus: 'in_force',
    topics: ['voting', 'constitutional'],
    citation: {
      canonicalCitation: '570 U.S. 529 (2013)',
      licenseTag: 'public-domain',
      archive: archive(
        'https://tile.loc.gov/storage-services/service/ll/usrep/usrep570/usrep570529/usrep570529.pdf',
        '2013-06-25:570 U.S. 529',
      ),
    },
    externalIds: [{ source: 'courtlistener-bulk', externalId: '813086' }],
    factId: 'BB-F-000015',
    effectiveYear: 2013,
  },
  {
    id: 'legal-13th-amendment',
    slug: 'thirteenth-amendment',
    kind: 'constitutional-amendment',
    title: 'Thirteenth Amendment',
    jurisdictionId: 'us',
    lawStatus: 'in_force',
    topics: ['constitutional', 'criminal-justice'],
    citation: {
      canonicalCitation: 'U.S. Const. amend. XIII (proposed Jan. 31, 1865; ratified Dec. 6, 1865)',
      licenseTag: 'public-domain',
      archive: archive('https://www.archives.gov/milestone-documents/13th-amendment'),
    },
    externalIds: [{ source: 'congress-gov-v3', externalId: 'const/amend-xiii' }],
    factId: 'BB-F-000016',
    effectiveYear: 1865,
  },
  {
    id: 'legal-14th-amendment',
    slug: 'fourteenth-amendment',
    kind: 'constitutional-amendment',
    title: 'Fourteenth Amendment',
    jurisdictionId: 'us',
    lawStatus: 'in_force',
    topics: ['constitutional', 'policing'],
    citation: {
      canonicalCitation: 'U.S. Const. amend. XIV (passed June 13, 1866; ratified July 9, 1868)',
      licenseTag: 'public-domain',
      archive: archive('https://www.archives.gov/milestone-documents/14th-amendment'),
    },
    externalIds: [{ source: 'congress-gov-v3', externalId: 'const/amend-xiv' }],
    factId: 'BB-F-000017',
    effectiveYear: 1868,
  },
  {
    id: 'legal-15th-amendment',
    slug: 'fifteenth-amendment',
    kind: 'constitutional-amendment',
    title: 'Fifteenth Amendment',
    jurisdictionId: 'us',
    lawStatus: 'in_force',
    topics: ['voting', 'constitutional'],
    citation: {
      canonicalCitation: 'U.S. Const. amend. XV (passed Feb. 26, 1869; ratified Feb. 3, 1870)',
      licenseTag: 'public-domain',
      archive: archive('https://www.archives.gov/milestone-documents/15th-amendment'),
    },
    externalIds: [{ source: 'congress-gov-v3', externalId: 'const/amend-xv' }],
    factId: 'BB-F-000018',
    effectiveYear: 1870,
  },
  {
    id: 'legal-title-vii-regs',
    slug: 'title-vii-cfr-part-1604',
    kind: 'federal-regulation',
    title: 'EEOC Guidelines on Discrimination Because of Sex (29 CFR Part 1604)',
    jurisdictionId: 'us',
    // 'amended': § 1604.11(c) was rescinded after Ellerth and Faragher (1998) and is
    // carried in the current CFR as [Reserved].
    lawStatus: 'amended',
    topics: ['employment'],
    citation: {
      canonicalCitation:
        '29 C.F.R. pt. 1604 (source: 37 Fed. Reg. 6836, Apr. 5, 1972; authority: 42 U.S.C. § 2000e-12)',
      licenseTag: 'public-domain',
      archive: archive(
        'https://www.ecfr.gov/current/title-29/subtitle-B/chapter-XIV/part-1604',
        '2026-01-01',
      ),
    },
    externalIds: [{ source: 'ecfr-versioner', externalId: 'title-29/part-1604' }],
    factId: 'BB-F-000019',
    effectiveYear: 1972,
  },
  {
    id: 'legal-ga-sb202',
    slug: 'georgia-sb202-2021',
    kind: 'state-statute',
    title: 'Georgia Election Integrity Act of 2021 (SB 202)',
    jurisdictionId: 'us-13',
    lawStatus: 'in_force',
    topics: ['voting'],
    citation: {
      canonicalCitation:
        'Election Integrity Act of 2021, S.B. 202, 2021-2022 Reg. Sess. (Ga. 2021) (codified as amended in O.C.G.A. tit. 21, ch. 2), approved Mar. 25, 2021; secs. 21, 23, 25, 27, 28 and 29 effective July 1, 2021',
      licenseTag: 'link-only',
      // Was a placeholder hash against the bill landing page, which renders client-side and
      // carries no bill text. Points at the as-passed engrossment PDF instead.
      archive: archive(
        'https://www.legis.ga.gov/api/legislation/document/20212022/201498',
        '2021-03-25:SB 202/AP',
      ),
    },
    externalIds: [{ source: 'legis-ga-gov', externalId: '20212022/201498' }],
    factId: 'BB-F-000020',
    effectiveYear: 2021,
  },
  {
    id: 'legal-sffa-2023',
    slug: 'students-for-fair-admissions-v-harvard',
    kind: 'landmark-case',
    title: 'Students for Fair Admissions v. Harvard',
    jurisdictionId: 'us',
    lawStatus: 'in_force',
    topics: ['education', 'constitutional'],
    citation: {
      canonicalCitation:
        '600 U.S. 181 (2023) (No. 20-1199, decided June 29, 2023, with No. 21-707, SFFA v. University of North Carolina)',
      licenseTag: 'public-domain',
      archive: archive(
        'https://www.supremecourt.gov/opinions/22pdf/20-1199_hgdj.pdf',
        '2023-06-29:600 U.S. 181',
      ),
    },
    externalIds: [{ source: 'courtlistener-bulk', externalId: '9383451' }],
    factId: 'BB-F-000021',
    effectiveYear: 2023,
  },
  {
    id: 'legal-adaa-1986',
    slug: 'anti-drug-abuse-act-1986',
    canonicalEntityId: 'ent_law_anti_drug_abuse_act_1986',
    kind: 'federal-statute',
    title: 'Anti-Drug Abuse Act of 1986',
    jurisdictionId: 'us',
    lawStatus: 'amended',
    topics: ['criminal-justice', 'policing'],
    citation: {
      canonicalCitation:
        'Pub. L. 99-570, 100 Stat. 3207 (Oct. 27, 1986) (codified as amended at 21 U.S.C. § 841(b)(1))',
      licenseTag: 'public-domain',
      archive: archive(
        'https://www.govinfo.gov/content/pkg/STATUTE-100/pdf/STATUTE-100-Pg3207.pdf',
        '1986-10-27:Pub. L. 99-570',
      ),
    },
    externalIds: [
      { source: 'congress-gov-v3', externalId: '99/pub/570' },
      { source: 'us-code-olrc', externalId: 'title21/section841' },
    ],
    factId: 'BB-F-000022',
    effectiveYear: 1986,
  },
  {
    id: 'legal-fsa-2010',
    slug: 'fair-sentencing-act-2010',
    canonicalEntityId: 'ent_law_fair_sentencing_act_2010',
    kind: 'federal-statute',
    title: 'Fair Sentencing Act of 2010',
    jurisdictionId: 'us',
    lawStatus: 'in_force',
    topics: ['criminal-justice'],
    citation: {
      canonicalCitation:
        'Pub. L. 111-220, 124 Stat. 2372 (Aug. 3, 2010) (amending 21 U.S.C. §§ 841(b)(1), 844(a))',
      licenseTag: 'public-domain',
      archive: archive(
        'https://www.govinfo.gov/content/pkg/STATUTE-124/pdf/STATUTE-124-Pg2372.pdf',
        '2010-08-03:Pub. L. 111-220',
      ),
    },
    externalIds: [
      { source: 'congress-gov-v3', externalId: '111/pub/220' },
      { source: 'us-code-olrc', externalId: 'title21/section841' },
    ],
    factId: 'BB-F-000023',
    effectiveYear: 2010,
  },
  {
    id: 'legal-first-step-2018',
    slug: 'first-step-act-2018',
    kind: 'federal-statute',
    title: 'First Step Act of 2018',
    jurisdictionId: 'us',
    lawStatus: 'in_force',
    topics: ['criminal-justice'],
    citation: {
      canonicalCitation:
        'Pub. L. 115-391, 132 Stat. 5194 (Dec. 21, 2018) (Section 404 retroactive application of Pub. L. 111-220)',
      licenseTag: 'public-domain',
      archive: archive(
        'https://www.govinfo.gov/content/pkg/STATUTE-132/pdf/STATUTE-132-Pg5194.pdf',
        '2018-12-21:Pub. L. 115-391',
      ),
    },
    externalIds: [{ source: 'congress-gov-v3', externalId: '115/pub/391' }],
    factId: 'BB-F-000024',
    effectiveYear: 2018,
  },
];

export const SEED_LEGAL_CATALOG: readonly LegalCatalogEntry[] = [
  {
    snapshotId: 'legal-cra-1964',
    explainer: explainer(
      'The Civil Rights Act of 1964 (Pub. L. 88-352) bans discrimination in public accommodations based on race, color, religion, or national origin. It bans job discrimination on those grounds and also on the basis of sex.',
      [
        'Title II opened hotels, restaurants, and theaters to all customers regardless of race.',
        'Title VII created the Equal Employment Opportunity Commission to investigate workplace discrimination.',
        'Title VI tied federal funding to non-discrimination — schools and agencies could lose money if they discriminated.',
      ],
      [
        'Before 1964, "Whites Only" signs were legal in much of the South. Black travelers could be turned away from motels and diners.',
        'The Act gave federal courts a direct tool to strike down segregation laws that states had kept for decades.',
        "Title VI's funding leverage desegregated Southern hospitals and school districts in a few years — faster than a decade of case-by-case lawsuits after Brown.",
        "In Griggs v. Duke Power Co. (1971), the Supreme Court read Title VII to reach hiring rules that screened out Black workers in effect, not just by intent. Duke Power's diploma and test requirements failed because the company had not shown they were related to doing the jobs.",
      ],
      [
        {
          label: 'File an employment discrimination charge (EEOC)',
          agencyUrl: 'https://www.eeoc.gov/filing-charge-discrimination',
        },
        {
          label: 'Report a civil rights violation (DOJ Civil Rights Division)',
          agencyUrl: 'https://civilrights.justice.gov/',
        },
      ],
      [
        {
          url: 'https://www.govinfo.gov/content/pkg/STATUTE-78/pdf/STATUTE-78-Pg241.pdf',
          label: 'Statutes at Large — 78 Stat. 241 (GovInfo)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://www.archives.gov/milestone-documents/civil-rights-act',
          label: 'National Archives — Civil Rights Act (1964)',
          licenseTag: 'public-domain',
        },
      ],
      [
        {
          term: 'public accommodation',
          wexUrl: 'https://www.law.cornell.edu/wex/public_accommodation',
        },
      ],
      {
        standing:
          'The Civil Rights Act of 1964 is still in force as amended. Its employment title, Title VII, starts at 42 U.S.C. 2000e, and Section 2000e-2 lists the job practices it makes unlawful.',
        today: [
          'On April 17, 2024, in Muldrow v. City of St. Louis, the Supreme Court held that a worker suing over a discriminatory job transfer must show some harm, but not significant harm.',
          'On June 5, 2025, in Ames v. Ohio Department of Youth Services, the Court held that Title VII does not set a higher bar for plaintiffs who belong to a majority group.',
          "On June 9, 2026, the Justice Department's Office of Legal Counsel told the EEOC that its Title VII disparate-impact guidelines are unconstitutional. An OLC opinion is legal advice inside the executive branch, and it does not change the law. On December 8, 2026, the EEOC voted 2 to 1 to rescind the selection standards in those guidelines, 29 CFR Part 1607. The rule takes effect 30 days after it is published in the Federal Register.",
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-vra-1965',
    explainer: explainer(
      'The Voting Rights Act of 1965 (Pub. L. 89-110) suspended literacy tests in the places it covered. There it also required federal approval of election changes. Congress extended the test ban to the whole country in 1970 and removed its end date in 1975.',
      [
        'Section 2 bans any voting practice that denies or limits the right to vote based on race.',
        'Section 5 (preclearance) required covered jurisdictions to get federal approval before changing election rules — until Shelby County v. Holder (2013).',
        'Section 203 requires election materials in certain minority languages in places the Census Bureau identifies. The law sets the test, using counts of voting-age citizens with limited English and illiteracy rates.',
      ],
      [
        'Literacy tests were used for decades to block Black voters who had been denied equal education.',
        'The statute opens by declaring its purpose: "To enforce the fifteenth amendment to the Constitution of the United States." Congress passed it 95 years after that Amendment was ratified.',
        "In Allen v. Milligan, 599 U.S. 1 (2023), the Court affirmed a ruling that Alabama's congressional map likely violated Section 2.",
      ],
      [
        {
          label: 'Report a voting rights violation (DOJ Civil Rights Division)',
          agencyUrl: 'https://civilrights.justice.gov/',
        },
        {
          label: 'Find your election office (USA.gov)',
          agencyUrl: 'https://www.usa.gov/election-office',
        },
      ],
      [
        {
          url: 'https://www.govinfo.gov/content/pkg/STATUTE-79/pdf/STATUTE-79-Pg437.pdf',
          label: 'Statutes at Large — 79 Stat. 437 (GovInfo)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://www.archives.gov/milestone-documents/voting-rights-act',
          label: 'National Archives — Voting Rights Act (1965)',
          licenseTag: 'public-domain',
        },
      ],
      [{ term: 'preclearance', wexUrl: 'https://www.law.cornell.edu/wex/preclearance' }],
      {
        standing:
          'The Voting Rights Act is in force. Shelby County v. Holder (2013) ended automatic preclearance under the Section 4(b) formula, but courts can still order preclearance under Section 3(c). Louisiana v. Callais (April 29, 2026) narrowed Section 2 challenges to district maps.',
        today: [
          'In Callais, the Court held that Section 2 reaches a districting map only when the evidence supports a strong inference of intentional discrimination. The state must have drawn its districts to give minority voters less opportunity because of their race.',
          'The majority said it did not overrule Allen v. Milligan (2023), but it updated the Thornburg v. Gingles test that courts use for these claims.',
          "On June 2, 2026, the Court stayed a lower-court order and let Alabama use the congressional map that court had blocked. The Court said Alabama was likely to win on the merits. A stay is temporary and is not a final ruling that the map is lawful. On December 7, 2026, the Court set Alabama's appeal, No. 26-117, for its December 11 conference.",
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-brown-1954',
    explainer: explainer(
      'Brown v. Board of Education, 347 U.S. 483 (1954), held that racial segregation in public schools violates the Equal Protection Clause of the Fourteenth Amendment.',
      [
        'The Court overturned Plessy v. Ferguson\'s "separate but equal" rule for public schools.',
        'Chief Justice Warren wrote for a unanimous Court: "Separate educational facilities are inherently unequal." 347 U.S. at 495.',
        'The decision did not set a deadline for desegregation — Brown II (1955) called for it "with all deliberate speed."',
      ],
      [
        'School segregation was the legal backbone of Jim Crow. Brown opened the door to the modern civil-rights movement.',
        'Many districts resisted for years; federal troops were sent to Little Rock Central High School in 1957.',
        'Prince Edward County, Virginia, did not reopen its public schools in the fall of 1959 rather than integrate. They were still closed in 1964, when the Supreme Court held that closing them while other Virginia counties kept schools open denied Black students equal protection.',
        'A decade after Brown, little had changed in the South. In the 1963-64 school year, barely 1 percent of Southern Black children attended a school with any white students. Title VI of the Civil Rights Act of 1964 made school districts that discriminated by race ineligible for federal money. As federal school funding grew, that rule pushed many districts to desegregate.',
        'In Green v. County School Board (1968), the Court rejected a Virginia "freedom-of-choice" plan that left 85 percent of a county\'s Black students in the all-Black school. By 1968, 32 percent of Southern Black students attended a school with white students. By the 1972-73 school year, the figure was 91 percent.',
      ],
      [
        {
          label: 'File an education civil-rights complaint (DOJ)',
          agencyUrl: 'https://civilrights.justice.gov/',
        },
        {
          label: 'File a school discrimination complaint (OCR)',
          agencyUrl: 'https://www2.ed.gov/about/offices/list/ocr/complaintintro.html',
        },
      ],
      [
        {
          url: 'https://tile.loc.gov/storage-services/service/ll/usrep/usrep347/usrep347483/usrep347483.pdf',
          label: 'U.S. Reports, 347 U.S. 483 (Library of Congress scan)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://www.courtlistener.com/opinion/108713/brown-v-board-of-education/',
          label: 'CourtListener — Brown v. Board',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://www.oyez.org/cases/1940-1955/347us483',
          label: 'Oyez case summary (link + attributed quote only)',
          licenseTag: 'link-only',
        },
      ],
      [
        {
          term: 'Equal Protection Clause',
          wexUrl: 'https://www.law.cornell.edu/wex/equal_protection',
        },
      ],
      {
        standing:
          'Brown v. Board of Education is still good law. It held that in public education, separate schools are "inherently unequal." In 2023, the Supreme Court majority in Students for Fair Admissions described Brown as the case that overturned Plessy "for good."',
      },
    ),
  },
  {
    snapshotId: 'legal-shelby-2013',
    explainer: explainer(
      "Shelby County v. Holder, 570 U.S. 529 (2013), struck down the Voting Rights Act's coverage formula that determined which states needed federal preclearance for election changes.",
      [
        'The Court held only Section 4(b), the coverage formula, unconstitutional. It wrote that it "issue[d] no holding on §5 itself." With no formula, no place is covered, so automatic preclearance stopped. Courts can still order preclearance for a state or locality under Section 3(c).',
        'The Court said the formula rested on 40-year-old voting-test data rather than "current conditions."',
        'Section 2 still bans discriminatory voting practices nationwide. Voters must file a lawsuit to use it, but they can ask a court to block a rule before an election. Since Louisiana v. Callais (April 29, 2026), a challenge to a district map needs evidence that supports a strong inference of intentional racial discrimination.',
        'Congress has not enacted a new coverage formula since the decision.',
      ],
      [
        'States that had been under preclearance quickly passed new voting laws after Shelby County.',
        'Civil-rights groups argue the decision removed a key guardrail against voter suppression.',
        'The effects were immediate: Texas announced enforcement of its previously blocked voter-ID law within hours of the decision, and North Carolina passed sweeping voting restrictions weeks later that a federal court struck down in 2016 for targeting Black voters "with almost surgical precision."',
        'Formerly covered jurisdictions closed over a thousand polling places in the following years, and voters lost the advance-review protection that had blocked hundreds of discriminatory changes since 1965.',
      ],
      [
        {
          label: 'Report a voting rights violation (DOJ)',
          agencyUrl: 'https://civilrights.justice.gov/',
        },
      ],
      [
        {
          url: 'https://tile.loc.gov/storage-services/service/ll/usrep/usrep570/usrep570529/usrep570529.pdf',
          label: 'U.S. Reports, 570 U.S. 529 (Library of Congress scan)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://www.courtlistener.com/opinion/813086/shelby-county-v-holder/',
          label: 'CourtListener — Shelby County',
          licenseTag: 'public-domain',
        },
      ],
      [{ term: 'preclearance', wexUrl: 'https://www.law.cornell.edu/wex/preclearance' }],
      {
        standing:
          'Shelby County is still good law. Congress had not passed a new coverage formula as of a June 3, 2026 Congressional Research Service report, so automatic preclearance under Section 5 still had no effect. Courts can still order preclearance in a single case under Section 3(c).',
        today: [
          "In Louisiana v. Callais (April 29, 2026), the majority relied on Shelby County's demand for current conditions when it narrowed Section 2.",
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-1983',
    explainer: explainer(
      '42 U.S.C. § 1983 lets people sue state and local officials who violate their federal constitutional or statutory rights while acting under "color of law."',
      [
        'You can seek money damages and court orders against officials who violate your rights.',
        'The official must be acting in their government role — not as a private citizen.',
        'Qualified immunity may limit suits against individual officers in some circumstances.',
      ],
      [
        'Section 1983 is the main federal tool for holding police and government officials accountable for civil-rights violations.',
        'It began as section 1 of the Ku Klux Klan Act — the act of April 20, 1871, ch. 22, 17 Stat. 13 — passed to protect freedpeople when Southern states would not.',
        'Congress amended it twice: in 1979 to cover the District of Columbia, and in 1996 to restrict injunctions against judicial officers.',
      ],
      [
        { label: 'Report police misconduct (DOJ)', agencyUrl: 'https://civilrights.justice.gov/' },
        {
          label: 'Find a legal aid office (LSC)',
          agencyUrl: 'https://www.lsc.gov/about-lsc/what-legal-aid/get-legal-help',
        },
      ],
      [
        {
          url: 'https://uscode.house.gov/us/usc/t42/s1983/',
          label: 'U.S. Code (OLRC) — 42 U.S.C. § 1983',
          licenseTag: 'public-domain',
        },
      ],
      [
        { term: 'color of law', wexUrl: 'https://www.law.cornell.edu/wex/color_of_law' },
        {
          term: 'qualified immunity',
          wexUrl: 'https://www.law.cornell.edu/wex/qualified_immunity',
        },
      ],
      {
        standing:
          'Section 1983 is still in force. The current U.S. Code shows its most recent change on October 19, 1996. That change limited court orders against judges for acts taken in their role as judges.',
        today: [
          'On March 23, 2026, in Zorn v. Linton, the Supreme Court held that a police officer had qualified immunity from a Section 1983 suit. The Court said earlier case law did not clearly establish that his specific use of force during the arrest was unconstitutional.',
          "On June 26, 2025, in Medina v. Planned Parenthood South Atlantic, the Court held that Medicaid patients cannot use Section 1983 to enforce the program's any-qualified-provider rule.",
          'On March 20, 2026, in Olivier v. City of Brandon, the Court let a man convicted under a city rule sue to stop its future enforcement. The Court said Heck v. Humphrey did not bar that suit because he did not seek to undo his conviction. It added that it was not deciding that every convicted person can bring such a suit.',
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-fha-1968',
    explainer: explainer(
      'The Fair Housing Act is Title VIII of Pub. L. 90-284, 82 Stat. 81, signed April 11, 1968. It makes it unlawful to refuse to sell or rent a home, or to set different terms, because of race, color, religion, sex, disability, familial status, or national origin.',
      [
        'It reaches more than an outright "no." Section 3604 also bans steering, discriminatory advertising, and telling someone a unit is unavailable when it is not.',
        'It covers the money side too. The Act prohibits discrimination in mortgage lending and in the terms of housing-related loans.',
        'The 1968 text listed race, color, religion, and national origin. Congress added sex in 1974 and added disability and familial status in the Fair Housing Amendments Act of 1988 (Pub. L. 100-430), which also built the modern HUD enforcement process.',
        'A person can file a complaint with HUD or sue in federal or state court. The Justice Department can also sue when it finds a pattern or practice of discrimination.',
      ],
      [
        'Congress passed it one week after Dr. King was assassinated, closing the last major gap the 1964 and 1965 Acts had left open — where people could live.',
        'The practices it targets had been federal policy. HOLC and FHA underwriting had graded Black neighborhoods as hazardous for decades, and racially restrictive covenants were written into deeds nationwide.',
        'Two months later the Supreme Court decided Jones v. Alfred H. Mayer Co., 392 U.S. 409 (1968), holding that 42 U.S.C. § 1982 — a surviving piece of the Civil Rights Act of 1866 — already barred all racial discrimination in the sale or rental of property, including by private sellers.',
      ],
      [
        {
          note: 'HUD generally requires the complaint within one year of the incident.',
          label: 'File a housing discrimination complaint (HUD)',
          agencyUrl: 'https://www.hud.gov/program_offices/fair_housing_equal_opp/online-complaint',
        },
        {
          label: 'Report a pattern of housing discrimination (DOJ Civil Rights Division)',
          agencyUrl: 'https://civilrights.justice.gov/',
        },
        {
          label: 'Find a legal aid office (LSC)',
          agencyUrl: 'https://www.lsc.gov/about-lsc/what-legal-aid/get-legal-help',
        },
      ],
      [
        {
          url: 'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title42-section3604&num=0&edition=prelim',
          label: 'U.S. Code (OLRC) — 42 U.S.C. § 3604',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title42-section3601&num=0&edition=prelim',
          label: 'U.S. Code (OLRC) — 42 U.S.C. § 3601 (declaration of policy, amendment history)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://tile.loc.gov/storage-services/service/ll/usrep/usrep392/usrep392409/usrep392409.pdf',
          label: 'U.S. Reports, 392 U.S. 409 — Jones v. Alfred H. Mayer Co.',
          licenseTag: 'public-domain',
        },
      ],
      [
        { term: 'redlining', wexUrl: 'https://www.law.cornell.edu/wex/redlining' },
        {
          term: 'restrictive covenant',
          wexUrl: 'https://www.law.cornell.edu/wex/restrictive_covenant',
        },
      ],
      {
        standing:
          'The Fair Housing Act is still in force as amended. Its main provisions are at 42 U.S.C. 3601 to 3619; Section 3631 comes from a different title of the 1968 law. Congress expanded it in 1974 and 1988 and changed the exemption for older-persons housing in 1995.',
        today: [
          'In Texas Department of Housing and Community Affairs v. Inclusive Communities Project (2015), the Supreme Court held that disparate-impact claims can be brought under the Act.',
          'On January 14, 2026, HUD proposed removing its disparate-impact rule. On August 10, 2026, it proposed a related change to its Title VI rules for programs that get HUD money. It reopened comments only on topics tied to that new proposal, and comments closed October 9, 2026. As of December 8, 2026, the rule, 24 CFR 100.500, was still in the eCFR.',
          "An interim rule that took effect April 2, 2025, replaced HUD's 2021 Affirmatively Furthering Fair Housing rule with a general commitment that grantees will take active steps to promote fair housing.",
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-13th-amendment',
    explainer: explainer(
      'The Thirteenth Amendment, ratified December 6, 1865, provides that "Neither slavery nor involuntary servitude, except as a punishment for crime whereof the party shall have been duly convicted, shall exist within the United States, or any place subject to their jurisdiction."',
      [
        'It abolished slavery everywhere in the country at once, and it binds private individuals — not only governments.',
        'It carries an exception. Forced labor remains constitutional as punishment after a criminal conviction, and that clause is still in the text today.',
        'Section 2 gives Congress power to enforce the Amendment "by appropriate legislation." That power is the constitutional footing for several civil-rights statutes.',
      ],
      [
        'Before 1865, Congress had ended slavery in the District of Columbia and in the federal territories, both in 1862. The Emancipation Proclamation, a war measure, declared enslaved people free in areas in rebellion. The Amendment made abolition permanent and national.',
        'After the Civil War, Southern states passed Black Codes that denied Black Americans equal rights. Mississippi made freedpeople prove they had a labor contract or risk arrest for vagrancy. Other states passed vagrancy laws that let officials arrest Black people simply for not having a job.',
        'In the 1870s and 1880s, prison officials leased prisoners to planters and other businessmen. The vast majority of the leased prisoners were African Americans. This forced labor after a conviction could stand because the Thirteenth Amendment exempted prisoners from its ban on involuntary servitude. Still, the exception did not make every labor scheme lawful. In United States v. Reynolds (1914), the Court held that a convicted man forced to work for a private surety who paid his fine was held in peonage.',
        'In Jones v. Alfred H. Mayer Co., 392 U.S. 409 (1968), the Court read Section 2 broadly, sustaining a Reconstruction-era property statute against private racial discrimination in housing.',
      ],
      [
        {
          label: 'Report human trafficking or forced labor (DOJ)',
          agencyUrl: 'https://www.justice.gov/actioncenter/report-crime',
        },
        {
          label: 'Report a federal civil-rights violation (DOJ Civil Rights Division)',
          agencyUrl: 'https://civilrights.justice.gov/',
        },
      ],
      [
        {
          url: 'https://www.archives.gov/milestone-documents/13th-amendment',
          label: 'National Archives — 13th Amendment (Milestone Documents)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://tile.loc.gov/storage-services/service/ll/usrep/usrep392/usrep392409/usrep392409.pdf',
          label: 'U.S. Reports, 392 U.S. 409 — Jones v. Alfred H. Mayer Co.',
          licenseTag: 'public-domain',
        },
      ],
      [
        {
          term: 'involuntary servitude',
          wexUrl: 'https://www.law.cornell.edu/wex/involuntary_servitude',
        },
      ],
      {
        standing:
          'The Thirteenth Amendment is in force. Its text still allows involuntary servitude as punishment for a crime, but only after the person has been duly convicted.',
        today: [
          "Colorado voters removed a similar exception from their state constitution in 2018, and Nebraska voters removed theirs in 2020. Utah voters also changed their provision in 2020. Utah's new text says the slavery ban does not apply to the otherwise lawful administration of the criminal justice system.",
          "In November 2022, voters in Alabama, Oregon, Tennessee and Vermont approved changes to similar language. Louisiana's measure failed after its own sponsors urged a no vote over unclear wording.",
          'Nevada voters approved removing the exception in 2024, and California voters rejected Proposition 6 that year.',
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-14th-amendment',
    explainer: explainer(
      'The Fourteenth Amendment, ratified July 9, 1868, makes people born or naturalized in the United States, and subject to its jurisdiction, citizens. It forbids any State to "deprive any person of life, liberty, or property, without due process of law" or to "deny to any person within its jurisdiction the equal protection of the laws."',
      [
        'Its Citizenship Clause overruled Dred Scott, which had held that Black Americans could not be citizens.',
        'Equal protection restricts what States may do, so most challenges to discriminatory state and local laws are brought under this Amendment.',
        'Through the Due Process Clause, courts have applied most of the Bill of Rights against the States — a doctrine called incorporation.',
        'Section 5 lets Congress enforce the Amendment by legislation, which is the basis for much of modern federal civil-rights law.',
      ],
      [
        'For decades the Court enforced the Amendment unevenly. In Strauder v. West Virginia (1880), it struck down a state law that kept Black men off juries. In Plessy v. Ferguson, 163 U.S. 537 (1896), it upheld a Louisiana law requiring "equal but separate" railway cars.',
        'Brown v. Board of Education, 347 U.S. 483 (1954), rejected that rule for public schools under the Equal Protection Clause.',
        "In Students for Fair Admissions v. Harvard, 600 U.S. 181 (2023), the Court held the University of North Carolina's race-conscious admissions unlawful under the Equal Protection Clause. It judged Harvard's program, under Title VI, by the same standard.",
      ],
      [
        {
          label: 'Report a federal civil-rights violation (DOJ Civil Rights Division)',
          agencyUrl: 'https://civilrights.justice.gov/',
        },
        {
          label: 'Find a legal aid office (LSC)',
          agencyUrl: 'https://www.lsc.gov/about-lsc/what-legal-aid/get-legal-help',
        },
      ],
      [
        {
          url: 'https://www.archives.gov/milestone-documents/14th-amendment',
          label: 'National Archives — 14th Amendment (Milestone Documents)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://tile.loc.gov/storage-services/service/ll/usrep/usrep347/usrep347483/usrep347483.pdf',
          label: 'U.S. Reports, 347 U.S. 483 — Brown v. Board of Education',
          licenseTag: 'public-domain',
        },
      ],
      [
        {
          term: 'Equal Protection Clause',
          wexUrl: 'https://www.law.cornell.edu/wex/equal_protection',
        },
        { term: 'incorporation doctrine', wexUrl: 'https://www.law.cornell.edu/wex/incorporation' },
      ],
      {
        standing:
          'The Fourteenth Amendment is in force. On June 30, 2026, in Trump v. Barbara, the Supreme Court held that children born here to parents who are unlawfully or temporarily present are citizens at birth.',
        today: [
          "The Barbara decision affirmed a New Hampshire federal court order that had blocked Executive Order 14160 for a nationwide class of children. Barbara is a different case from Trump v. CASA (June 27, 2025), which held that universal injunctions likely exceed federal courts' power and did not decide whether the order was constitutional.",
          'On August 6, 2026, the President signed Executive Order 14418, which named other groups of U.S.-born children whose citizenship federal agencies would not recognize. On September 2, 2026, a federal court in Maryland issued a preliminary injunction barring use of that order against a certified class of children. It still let agencies write guidance under the order. On September 8, the government asked that court to dissolve its order or pause it during an appeal.',
          'On November 25, 2026, a federal court in Washington, D.C., issued a preliminary injunction for its own certified class. It refused to pause that order during an appeal. The government appealed it on December 1, 2026. These are early orders, not final judgments.',
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-15th-amendment',
    explainer: explainer(
      'The Fifteenth Amendment, ratified February 3, 1870, provides that "The right of citizens of the United States to vote shall not be denied or abridged by the United States or by any State on account of race, color, or previous condition of servitude."',
      [
        'It bars race-based denial of the vote by any level of government.',
        'It does not create a general right to vote. It bars one specific reason for taking the vote away, which left States wide room to set other qualifications.',
        'Section 2 gives Congress power to enforce it by appropriate legislation — the authority Congress used to pass the Voting Rights Act.',
      ],
      [
        'Black men voted in large numbers during Reconstruction and elected hundreds of Black officials across the South.',
        'After Reconstruction ended, states used poll taxes, literacy tests, grandfather clauses, white primaries, intimidation, and violence to strip that vote away. Many of these rules did not name race. Grandfather clauses worked by date. Oklahoma excused men from its literacy test if they or their ancestors could vote on January 1, 1866, a date before the Fifteenth Amendment. In Guinn v. United States (1915), the Supreme Court held that the clause disregarded the Fifteenth Amendment.',
        'Some rules named race outright. A 1923 Texas law said no Black person could vote in a Democratic primary.',
        'Congress passed its first law to enforce the Amendment on May 31, 1870. Ninety-five years later came the Voting Rights Act of 1965. It opens by stating its purpose: "To enforce the fifteenth amendment to the Constitution of the United States."',
      ],
      [
        {
          label: 'Report a voting rights violation (DOJ Civil Rights Division)',
          agencyUrl: 'https://civilrights.justice.gov/',
        },
        {
          label: 'Find your election office (USA.gov)',
          agencyUrl: 'https://www.usa.gov/election-office',
        },
      ],
      [
        {
          url: 'https://www.archives.gov/milestone-documents/15th-amendment',
          label: 'National Archives — 15th Amendment (Milestone Documents)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://www.govinfo.gov/content/pkg/STATUTE-79/pdf/STATUTE-79-Pg437.pdf',
          label: 'Statutes at Large — 79 Stat. 437 (Voting Rights Act of 1965)',
          licenseTag: 'public-domain',
        },
      ],
      [{ term: 'poll tax', wexUrl: 'https://www.law.cornell.edu/wex/poll_tax' }],
      {
        standing:
          "The Fifteenth Amendment is in force. In Louisiana v. Callais (April 29, 2026), the Supreme Court said Section 2 of the Voting Rights Act must enforce the Amendment's ban on intentional racial discrimination. The ruling narrowed the test for challenges to district maps.",
      },
    ),
  },
  {
    snapshotId: 'legal-title-vii-regs',
    explainer: explainer(
      '29 C.F.R. Part 1604, the EEOC\'s "Guidelines on Discrimination Because of Sex," interprets Title VII of the Civil Rights Act of 1964 and was issued under 42 U.S.C. § 2000e-12 (source: 37 Fed. Reg. 6836, Apr. 5, 1972).',
      [
        "These are the agency's interpretations, not a statute. Courts weigh them; the binding law is Title VII itself.",
        'Part 1604 reads the "bona fide occupational qualification" exception narrowly — customer or coworker preference is not a lawful reason to hire by sex, and labeling roles "men\'s jobs" or "women\'s jobs" is not permitted.',
        'Section 1604.11 defines sexual harassment: unwelcome sexual conduct that is made a condition of employment, is used as the basis for employment decisions, or creates an intimidating, hostile, or offensive working environment.',
        'One piece has been withdrawn. The Commission rescinded § 1604.11(c), the supervisor-liability standard, after Burlington Industries v. Ellerth and Faragher v. City of Boca Raton (both 524 U.S., 1998); the current CFR carries it as [Reserved].',
      ],
      [
        '"Sex" reached Title VII through a floor amendment during the 1964 debate, and the EEOC needed years to work out what it required. Part 1604 is the record of that work.',
        'The rules matter most where race and sex discrimination compound. Black women bringing harassment and hiring claims rely on the hostile-environment standard in § 1604.11 and on the narrow BFOQ reading in § 1604.2.',
        'Title VI of the same 1964 Act ties federal funding to nondiscrimination; Title VII and these guidelines govern the workplace.',
      ],
      [
        {
          note: 'Filing deadlines are short — commonly 180 or 300 days from the incident.',
          label: 'File an employment discrimination charge (EEOC)',
          agencyUrl: 'https://www.eeoc.gov/filing-charge-discrimination',
        },
        {
          label: 'Report employment discrimination by a public employer (DOJ)',
          agencyUrl: 'https://civilrights.justice.gov/',
        },
      ],
      [
        {
          url: 'https://www.ecfr.gov/current/title-29/subtitle-B/chapter-XIV/part-1604',
          label: 'eCFR — 29 C.F.R. Part 1604 (current text)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://www.govinfo.gov/content/pkg/STATUTE-78/pdf/STATUTE-78-Pg241.pdf',
          label: 'Statutes at Large — 78 Stat. 241 (Civil Rights Act of 1964)',
          licenseTag: 'public-domain',
        },
      ],
      [
        {
          term: 'bona fide occupational qualification',
          wexUrl:
            'https://www.law.cornell.edu/wex/bona_fide_occupational_qualifications_(bfoq)_defense',
        },
        {
          term: 'hostile work environment',
          wexUrl: 'https://www.law.cornell.edu/wex/hostile_work_environment',
        },
      ],
      {
        standing:
          'Part 1604 was still in the eCFR on December 8, 2026. The harassment section, 1604.11, was last amended in 1999, and its paragraph (c) is still marked reserved.',
        today: [
          'The EEOC has listed in the federal regulatory agenda a plan to rescind the 1979 appendix to Part 1604, which answers questions about the Pregnancy Discrimination Act. As of December 8, 2026, the eCFR still carried that appendix.',
          'On January 22, 2026, the Commission voted 2 to 1 to rescind its 2024 Enforcement Guidance on Harassment in the Workplace; that vote did not change Section 1604.11.',
          "Federal workers and job applicants use a different process with a shorter deadline. They generally must contact their agency's EEO counselor within 45 days.",
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-ga-sb202',
    explainer: explainer(
      'Georgia Senate Bill 202, the Election Integrity Act of 2021, was approved March 25, 2021. Most of it took effect that day, and six sections took effect July 1, 2021. It rewrote rules for absentee ballots, drop boxes, advance voting hours, conduct near polling places, and state oversight of county election boards.',
      [
        "As enacted, SB 202 tied absentee voting to ID numbers instead of signature matching. Voters write their Georgia driver's license or state ID number and birth date on the ballot envelope. A voter without either ID writes the last four digits of a Social Security number. A voter with none of these sends a copy of another accepted form of ID.",
        "As enacted, each county had to have at least one drop box. Extra boxes were capped at one per 100,000 active registered voters or the number of advance voting sites, whichever was lower. Boxes sat in the registrar's or absentee clerk's office or inside advance voting sites, open only during advance voting hours. During an emergency declared by the Governor, boxes could be placed outside.",
        'The Act bars any person from giving "money or gifts, including, but not limited to, food and drink" to voters within 150 feet of a polling place building, within the polling place, or within 25 feet of any voter in line. Poll officers may still provide self-service water.',
        'It restructured oversight, making the Secretary of State a nonvoting ex officio member of the State Election Board and creating performance reviews and replacement superintendents for county election offices.',
      ],
      [
        'The bill followed the 2020 general election and the January 2021 Senate runoffs, in which Black voters in metro Atlanta turned out at high rates and used absentee and drop-box voting heavily.',
        "The provisions bite unevenly. Drop-box caps tied to population reduced boxes most in the state's largest and most heavily Black counties, and long lines have historically been concentrated in those same precincts.",
        'The United States sued Georgia over the Act in 2021. On March 31, 2025, the Justice Department asked the court to dismiss its claims. The court dismissed them on April 4, 2025. Private challenges continued.',
        'This is a state law, and Georgia is no longer subject to preclearance — after Shelby County v. Holder (2013), changes like these take effect without advance federal review.',
      ],
      [
        {
          label: 'Report a voting rights violation (DOJ Civil Rights Division)',
          agencyUrl: 'https://civilrights.justice.gov/',
        },
        {
          label: 'Georgia My Voter Page — registration, ballot, and polling place status',
          agencyUrl: 'https://mvp.sos.ga.gov/',
        },
        {
          label: 'Find your election office (USA.gov)',
          agencyUrl: 'https://www.usa.gov/election-office',
        },
      ],
      [
        {
          url: 'https://www.legis.ga.gov/api/legislation/document/20212022/201498',
          label: 'Georgia General Assembly — S.B. 202 as passed (full text PDF)',
          licenseTag: 'link-only',
        },
        {
          url: 'https://www.legis.ga.gov/legislation/59827',
          label: 'Georgia General Assembly — S.B. 202 bill page',
          licenseTag: 'link-only',
        },
      ],
      [{ term: 'absentee ballot', wexUrl: 'https://www.law.cornell.edu/wex/absentee_ballot' }],
      {
        standing:
          "Georgia's SB 202 was still being litigated in federal court as of a June 11, 2026 order. On December 1, 2025, the Eleventh Circuit threw out a 2023 order that had partly blocked the law's ban on giving food or drink to voters in line. On June 11, 2026, the trial court refused a new order, and neither ruling decided whether the ban is constitutional.",
        today: [
          'The 2023 order had blocked the ban only inside the 25-foot zone around voters in line. The Eleventh Circuit sent the case back because the trial court had not done the facial-challenge analysis that Moody v. NetChoice (2024) requires.',
          'On June 11, 2026, the trial court found the voters had not shown that an order against the state officials they sued would protect them from prosecution.',
          "On August 18, 2023, a federal court preliminarily barred the county election boards named in the case from rejecting absentee ballots over birthdate errors or omissions. State officials and Republican intervenors appealed. The Eleventh Circuit's December 2025 ruling did not decide that appeal, No. 23-13085.",
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-sffa-2023',
    explainer: explainer(
      "Students for Fair Admissions, Inc. v. President and Fellows of Harvard College, 600 U.S. 181, was decided June 29, 2023. The Court held the race-conscious admissions programs at Harvard and the University of North Carolina unlawful. UNC's program violated the Equal Protection Clause, and Harvard's violated Title VI under the same standard.",
      [
        'The Court gave four reasons: the programs lacked measurable objectives that would justify using race, used race in a negative way, involved racial stereotyping, and had no meaningful end point.',
        'The ruling reached both schools. The Harvard case came up under Title VI of the Civil Rights Act of 1964 and the UNC case under the Equal Protection Clause; the Court decided them together.',
        'Applicants may still write about race. The opinion states that "nothing in this opinion should be construed as prohibiting universities from considering an applicant\'s discussion of how race affected his or her life, be it through discrimination, inspiration, or otherwise."',
        'That opening is narrow. The Court added that a benefit must be tied to the student\'s own courage, determination, or contribution — "the student must be treated based on his or her experiences as an individual — not on the basis of race" — and that universities may not rebuild the same regime through essays.',
      ],
      [
        'The decision reversed roughly 45 years of practice permitted under Regents of the University of California v. Bakke (1978) and Grutter v. Bollinger (2003).',
        'It rests on the same Equal Protection Clause as Brown v. Board of Education. The Court invoked Brown directly, treating a rule that once dismantled segregation as one that now bars race-conscious admissions.',
        'At Harvard, the trial court found that race was "a determinative tip for" a significant share of admitted African American and Hispanic applicants.',
        'Military service academies were not before the Court; the majority expressly reserved that question in a footnote.',
      ],
      [
        {
          label: 'File a school discrimination complaint (ED Office for Civil Rights)',
          agencyUrl: 'https://www2.ed.gov/about/offices/list/ocr/complaintintro.html',
        },
        {
          label: 'File an education civil-rights complaint (DOJ)',
          agencyUrl: 'https://civilrights.justice.gov/',
        },
      ],
      [
        {
          url: 'https://www.supremecourt.gov/opinions/22pdf/20-1199_hgdj.pdf',
          label: 'Supreme Court — slip opinion, No. 20-1199 (PDF)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://www.courtlistener.com/opinion/9383451/students-for-fair-admissions-inc-v-president-and-fellows-of-harvard/',
          label: 'CourtListener — Students for Fair Admissions v. Harvard',
          licenseTag: 'public-domain',
        },
      ],
      [
        { term: 'strict scrutiny', wexUrl: 'https://www.law.cornell.edu/wex/strict_scrutiny' },
        {
          term: 'Equal Protection Clause',
          wexUrl: 'https://www.law.cornell.edu/wex/equal_protection',
        },
      ],
      {
        standing:
          "The Supreme Court has not overruled Students for Fair Admissions, and in 2026 it relied on it again. In Louisiana v. Callais (April 29, 2026), it held that complying with Section 2 of the Voting Rights Act, read correctly, can justify using race in drawing districts. It also held that this did not justify Louisiana's map.",
        today: [
          'On October 19, 2026, the Court agreed to hear Association for Education Fairness v. Montgomery County Board of Education (No. 26-12). It limited the case to admissions rules that do not mention race. The question is whether a challenger must show the targeted racial group did worse overall, compared with its share of applicants.',
          'On June 18, 2026, the Wisconsin Supreme Court struck down a state college grant program for students in certain racial and national-origin groups. It held that the Minority Undergraduate Retention Grant Program violated the Equal Protection Clause.',
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-adaa-1986',
    explainer: explainer(
      'The Anti-Drug Abuse Act of 1986, enacted October 27, 1986 (Pub. L. 99-570), created quantity-triggered federal mandatory minimum prison terms under 21 U.S.C. 841(b)(1) that punished crack cocaine 100 times more severely by weight than powder cocaine.',
      [
        'Five grams of a mixture containing cocaine base (crack, roughly the weight of two pennies) triggered the same 5-year mandatory federal prison floor with no parole as 500 grams (half a kilogram) of powder cocaine.',
        'Fifty grams of crack triggered a 10-year mandatory federal prison floor, compared with 5,000 grams (5 kilograms) of powder cocaine.',
        'The Anti-Drug Abuse Act of 1988 later added a 5-year mandatory minimum for simple possession of more than 5 grams of crack, the only federal simple-possession felony floor for a first drug offense.',
      ],
      [
        'Crack cocaine (cocaine base) and powder cocaine (cocaine hydrochloride) are two forms of the same chemical drug, yet street-level crack enforcement concentrated heavily in Black urban neighborhoods.',
        'In repeated reports to Congress (1995, 1997, 2002, and 2007), the U.S. Sentencing Commission found that the 100-to-1 ratio overstated the relative harm of crack and fell overwhelmingly on Black defendants.',
        'Even in post-reform federal caseloads tracked by USSC Quick Facts (FY2016 to FY2025), Black defendants accounted for 73 to 83 percent of sentenced federal crack-trafficking cases.',
      ],
      [
        {
          label: 'U.S. Sentencing Commission crack and powder sentencing reports',
          agencyUrl: 'https://www.ussc.gov/research/quick-facts',
        },
        {
          label: 'Find a federal public defender office (Administrative Office of the U.S. Courts)',
          agencyUrl: 'https://www.uscourts.gov/services-forms/defender-services',
        },
      ],
      [
        {
          url: 'https://www.govinfo.gov/content/pkg/STATUTE-100/pdf/STATUTE-100-Pg3207.pdf',
          label: 'Statutes at Large: 100 Stat. 3207 (GovInfo PDF)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title21-section841&num=0&edition=prelim',
          label: 'Office of the Law Revision Counsel: 21 U.S.C. 841',
          licenseTag: 'public-domain',
        },
      ],
      [{ term: 'mandatory minimum', wexUrl: 'https://www.law.cornell.edu/wex/mandatory_minimum' }],
      {
        standing:
          'Congress amended the 5-gram and 50-gram crack thresholds in the Fair Sentencing Act of 2010 (raising them to 28 grams and 280 grams, an 18-to-1 weight ratio) and authorized retroactive resentencing in Section 404 of the First Step Act of 2018.',
        today: [
          'Federal law still punishes crack 18 times more severely by weight than powder cocaine under 21 U.S.C. 841(b)(1), leaving an ounce of crack (28 grams) subject to the same 5-year mandatory minimum as half a kilogram (500 grams) of powder.',
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-fsa-2010',
    explainer: explainer(
      'The Fair Sentencing Act of 2010, enacted August 3, 2010 (Pub. L. 111-220), raised the federal 5-year and 10-year mandatory minimum weight thresholds for crack cocaine from 5 and 50 grams to 28 and 280 grams, narrowing the 1986 100-to-1 weight ratio against powder cocaine to roughly 18-to-1 and ending the 5-year mandatory minimum for simple crack possession.',
      [
        'Section 2 substituted 28 grams for 5 grams (5-year mandatory minimum) and 280 grams for 50 grams (10-year mandatory minimum) in 21 U.S.C. 841(b)(1), while leaving powder thresholds unchanged at 500 grams and 5,000 grams.',
        'Section 3 eliminated the separate 5-year federal mandatory minimum for simple possession of crack cocaine under 21 U.S.C. 844(a).',
        'As enacted in 2010, the lower thresholds applied prospectively (and, after Dorsey v. United States in 2012, to pre-Act conduct sentenced after August 3, 2010), leaving thousands already serving pre-2010 sentences outside relief until 2018.',
      ],
      [
        'The statute reduced new federal crack mandatory-minimum filings, yet kept an 18-to-1 weight disparity for two forms of the same drug in a federal crack docket that remained more than three-quarters Black.',
        'Because an ounce of crack (28 grams) still triggers the same 5-year floor as half a kilogram (500 grams) of powder, post-2014 unconditional average federal sentences for crack and powder appear close in months even while per-gram punishment stays 18 times steeper for crack.',
        'Peer-reviewed federal docket analysis (Tuttle 2026, Review of Economic Studies) also documents increased bunching of recorded drug weights just above the new 280-gram 10-year trigger after 2010, concentrated among Black defendants.',
      ],
      [
        {
          label: 'U.S. Sentencing Commission Quick Facts on crack cocaine offenses',
          agencyUrl: 'https://www.ussc.gov/research/quick-facts',
        },
        {
          label: 'Office of the Pardon Attorney clemency and commutation information (DOJ)',
          agencyUrl: 'https://www.justice.gov/pardon',
        },
      ],
      [
        {
          url: 'https://www.govinfo.gov/content/pkg/STATUTE-124/pdf/STATUTE-124-Pg2372.pdf',
          label: 'Statutes at Large: 124 Stat. 2372 (GovInfo PDF)',
          licenseTag: 'public-domain',
        },
        {
          url: 'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title21-section841&num=0&edition=prelim',
          label: 'Office of the Law Revision Counsel: 21 U.S.C. 841',
          licenseTag: 'public-domain',
        },
      ],
      undefined,
      {
        standing:
          'The Fair Sentencing Act of 2010 remains in force, and Section 404 of the First Step Act of 2018 made its 28-gram and 280-gram thresholds retroactively available to people sentenced before August 3, 2010.',
        today: [
          'Proposals to equalize federal crack and powder weight thresholds at 1-to-1 (such as the EQUAL Act) have not been enacted into federal law, so the 28-gram and 280-gram triggers still govern federal prosecutions.',
        ],
      },
    ),
  },
  {
    snapshotId: 'legal-first-step-2018',
    explainer: explainer(
      'The First Step Act of 2018, enacted December 21, 2018 (Pub. L. 115-391), authorized federal courts under Section 404 to apply the Fair Sentencing Act of 2010 retroactively to people sentenced for crack cocaine offenses committed before August 3, 2010, while narrowing certain federal repeat-offender drug enhancements and expanding earned-time credits.',
      [
        'Section 404 allowed people serving pre-August 2010 federal crack sentences, along with prosecutors and Bureau of Prisons officials, to move for a reduced sentence as if the 2010 Fair Sentencing Act had been in effect when the offense occurred.',
        'Title IV prospectively reduced mandatory minimums for certain prior drug felonies under 21 U.S.C. 841, broadened the federal drug safety valve for low-history defendants, and ended stacking of 18 U.S.C. 924(c) firearm counts within a single first prosecution.',
        'The statute applies exclusively to the federal prison system, which held 12.5 percent of U.S. prisoners (and 11.9 percent of imprisoned Black Americans) at year-end 2023.',
      ],
      [
        'According to U.S. Sentencing Commission First Step Act resentencing reports, more than 90 percent of people granted retroactive crack sentence reductions under Section 404 were Black, cutting average sentences by roughly six years for thousands of families.',
        'In Concepcion v. United States, 597 U.S. 481 (2022), the Supreme Court held that district judges deciding Section 404 motions may consider intervening changes of law and post-sentencing rehabilitation.',
        'Because state prisons hold 88.1 percent of imprisoned Black Americans (426,601 people in 2023 vs. 57,542 in federal custody), federal First Step Act relief could not reach the state felony codes and county charging practices driving most U.S. imprisonment.',
      ],
      [
        {
          label: 'U.S. Sentencing Commission First Step Act data reports',
          agencyUrl: 'https://www.ussc.gov/topic/first-step-act',
        },
        {
          label: 'Federal Bureau of Prisons First Step Act overview',
          agencyUrl: 'https://www.bop.gov/inmates/fsa/overview.jsp',
        },
      ],
      [
        {
          url: 'https://www.govinfo.gov/content/pkg/STATUTE-132/pdf/STATUTE-132-Pg5194.pdf',
          label: 'Statutes at Large: 132 Stat. 5194 (GovInfo PDF)',
          licenseTag: 'public-domain',
        },
      ],
      undefined,
      {
        standing:
          'The First Step Act of 2018 is in force across the federal court and Bureau of Prisons system. Its retroactive crack-resentencing window applies to pre-August 3, 2010 federal offenses not previously adjudicated or denied on the merits under Section 404(c).',
      },
    ),
  },
];

export const SEED_LEGAL_FACTS: readonly FactRecord[] = [
  lawFact(
    'BB-F-000010',
    'civil-rights-act-1964-enacted',
    'The Civil Rights Act of 1964 was enacted on July 2, 1964, banning discrimination based on race, color, religion, sex, or national origin in public accommodations and employment.',
    'Civil Rights Act of 1964 enacted',
    'ent_seed_law_cra_1964',
    '1964',
    'https://www.govinfo.gov/content/pkg/STATUTE-78/pdf/STATUTE-78-Pg241.pdf',
  ),
  lawFact(
    'BB-F-000011',
    'voting-rights-act-1965-enacted',
    'The Voting Rights Act of 1965 was enacted on August 6, 1965, outlawing literacy tests and requiring federal oversight of election changes in covered jurisdictions.',
    'Voting Rights Act of 1965 enacted',
    'ent_seed_law_vra_1965',
    '1965',
    'https://www.govinfo.gov/content/pkg/STATUTE-79/pdf/STATUTE-79-Pg437.pdf',
  ),
  lawFact(
    'BB-F-000012',
    'fair-housing-act-1968-enacted',
    'The Fair Housing Act was enacted April 11, 1968 as Title VIII of Pub. L. 90-284, 82 Stat. 81, prohibiting discrimination in the sale, rental, and financing of housing based on race, color, religion, and national origin; Congress added sex in 1974 and disability and familial status in 1988.',
    'Fair Housing Act of 1968 enacted',
    'ent_seed_law_fha_1968',
    '1968',
    'https://uscode.house.gov/view.xhtml?req=granuleid:USC-prelim-title42-section3604&num=0&edition=prelim',
  ),
  lawFact(
    'BB-F-000013',
    'section-1983-civil-rights-statute',
    '42 U.S.C. § 1983 provides a federal cause of action against state and local officials who violate constitutional or statutory rights under color of law.',
    '42 U.S.C. § 1983 — civil rights statute',
    'ent_seed_law_1983',
    '1871',
    'https://uscode.house.gov/us/usc/t42/s1983/',
  ),
  lawFact(
    'BB-F-000014',
    'brown-v-board-1954-holding',
    'In Brown v. Board of Education (1954), the Supreme Court held that racial segregation in public schools violates the Equal Protection Clause of the Fourteenth Amendment.',
    'Brown v. Board — school segregation unconstitutional',
    'ent_seed_law_brown_1954',
    '1954',
    'https://tile.loc.gov/storage-services/service/ll/usrep/usrep347/usrep347483/usrep347483.pdf',
    'legal_case',
  ),
  lawFact(
    'BB-F-000015',
    'shelby-county-2013-preclearance',
    'In Shelby County v. Holder (2013), the Supreme Court struck down the Voting Rights Act coverage formula that determined which jurisdictions required federal preclearance.',
    'Shelby County — VRA preclearance formula struck',
    'ent_seed_law_shelby_2013',
    '2013',
    'https://tile.loc.gov/storage-services/service/ll/usrep/usrep570/usrep570529/usrep570529.pdf',
    'legal_case',
  ),
  lawFact(
    'BB-F-000016',
    'thirteenth-amendment-abolition',
    'The Thirteenth Amendment abolished slavery and involuntary servitude except as punishment for a crime after conviction.',
    '13th Amendment abolished slavery',
    'ent_seed_law_13th',
    '1865',
    'https://www.archives.gov/milestone-documents/13th-amendment',
  ),
  lawFact(
    'BB-F-000017',
    'fourteenth-amendment-equal-protection',
    "The Fourteenth Amendment guarantees equal protection of the laws and due process to all persons within a state's jurisdiction.",
    '14th Amendment — equal protection',
    'ent_seed_law_14th',
    '1868',
    'https://www.archives.gov/milestone-documents/14th-amendment',
  ),
  lawFact(
    'BB-F-000018',
    'fifteenth-amendment-voting-rights',
    'The Fifteenth Amendment prohibits denying the right to vote based on race, color, or previous condition of servitude.',
    '15th Amendment — voting rights by race',
    'ent_seed_law_15th',
    '1870',
    'https://www.archives.gov/milestone-documents/15th-amendment',
  ),
  lawFact(
    'BB-F-000019',
    'title-vii-eeoc-regulations',
    "29 C.F.R. Part 1604, the EEOC's Guidelines on Discrimination Because of Sex, was issued at 37 Fed. Reg. 6836 (Apr. 5, 1972) under 42 U.S.C. § 2000e-12 and interprets Title VII of the Civil Rights Act of 1964.",
    'EEOC sex-discrimination guidelines (29 CFR 1604)',
    'ent_seed_law_title_vii_regs',
    '1972',
    'https://www.ecfr.gov/current/title-29/subtitle-B/chapter-XIV/part-1604',
  ),
  lawFact(
    'BB-F-000020',
    'georgia-sb202-2021-enacted',
    'Georgia SB 202, the Election Integrity Act of 2021, took effect March 25, 2021, changing absentee ballot identification, capping and relocating drop boxes, revising advance voting hours, and barring gifts of food and drink to voters within 150 feet of a polling place.',
    'Georgia SB 202 election law (2021)',
    'ent_seed_law_ga_sb202',
    '2021',
    'https://www.legis.ga.gov/api/legislation/document/20212022/201498',
  ),
  lawFact(
    'BB-F-000021',
    'sffa-v-harvard-2023-holding',
    'In Students for Fair Admissions v. Harvard (2023), the Supreme Court held that race-based affirmative action in college admissions violates the Equal Protection Clause.',
    'SFFA v. Harvard: race-conscious admissions barred',
    'ent_seed_law_sffa_2023',
    '2023',
    'https://www.supremecourt.gov/opinions/22pdf/20-1199_hgdj.pdf',
    'legal_case',
  ),
  lawFact(
    'BB-F-000022',
    'anti-drug-abuse-act-1986-enacted',
    'The Anti-Drug Abuse Act of 1986 (Pub. L. 99-570, 100 Stat. 3207) set 5-year and 10-year federal mandatory minimum prison terms at 5 and 50 grams of cocaine base (crack) versus 500 and 5,000 grams of powder cocaine.',
    'Anti-Drug Abuse Act of 1986 (100-to-1 cocaine thresholds)',
    'ent_law_anti_drug_abuse_act_1986',
    '1986',
    'https://www.govinfo.gov/content/pkg/STATUTE-100/pdf/STATUTE-100-Pg3207.pdf',
  ),
  lawFact(
    'BB-F-000023',
    'fair-sentencing-act-2010-enacted',
    'The Fair Sentencing Act of 2010 (Pub. L. 111-220, 124 Stat. 2372) raised federal crack-cocaine mandatory-minimum thresholds to 28 and 280 grams (roughly 18-to-1 against powder) and repealed the 5-year mandatory minimum for simple crack possession.',
    'Fair Sentencing Act of 2010 (18-to-1 cocaine thresholds)',
    'ent_law_fair_sentencing_act_2010',
    '2010',
    'https://www.govinfo.gov/content/pkg/STATUTE-124/pdf/STATUTE-124-Pg2372.pdf',
  ),
  lawFact(
    'BB-F-000024',
    'first-step-act-2018-enacted',
    'Section 404 of the First Step Act of 2018 (Pub. L. 115-391, 132 Stat. 5194) authorized federal courts to apply the Fair Sentencing Act of 2010 retroactively to pre-August 3, 2010 crack-cocaine sentences.',
    'First Step Act of 2018 (Section 404 crack retroactivity)',
    'ent_seed_law_first_step_2018',
    '2018',
    'https://www.govinfo.gov/content/pkg/STATUTE-132/pdf/STATUTE-132-Pg5194.pdf',
  ),
];

export function getLegalSnapshot(id: string): LegalSnapshot | undefined {
  return SEED_LEGAL_SNAPSHOTS.find((snapshot) => snapshot.id === id);
}

export function getLegalSnapshotBySlug(slug: string): LegalSnapshot | undefined {
  return SEED_LEGAL_SNAPSHOTS.find((snapshot) => snapshot.slug === slug);
}

export function listLegalSnapshots(): readonly LegalSnapshot[] {
  return SEED_LEGAL_SNAPSHOTS;
}

export function getLegalCatalogEntry(snapshotId: string): LegalCatalogEntry | undefined {
  return SEED_LEGAL_CATALOG.find((entry) => entry.snapshotId === snapshotId);
}

export function getLegalFact(id: string): FactRecord | undefined {
  return SEED_LEGAL_FACTS.find((fact) => fact.id === id);
}

export function listLegalFacts(): readonly FactRecord[] {
  return SEED_LEGAL_FACTS;
}

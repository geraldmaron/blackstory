import assert from 'node:assert/strict';
import test from 'node:test';
import { checkLiveNonRegression, evaluateAutoPromoteFloor } from './enrichment-non-regression.ts';
import type { EnrichmentDraft } from './entity-enrichment-llm.ts';

function sampleDraft(overrides: Partial<EnrichmentDraft> = {}): EnrichmentDraft {
  return {
    summary: 'A'.repeat(380),
    summaryCitations: [{ evidenceId: 'ev1', quote: 'quote 1' }],
    historicalContext: 'B'.repeat(220),
    historicalContextCitations: [{ evidenceId: 'ev2', quote: 'quote 2' }],
    topicIds: ['civil-rights', 'education'],
    eraBuckets: ['1950s'],
    keywords: ['school'],
    ...overrides,
  };
}

test('checkLiveNonRegression catches summary shrinkage, dropped context, and source loss', () => {
  const res = checkLiveNonRegression({
    live: {
      entityId: 'nrhp-1',
      kind: 'place',
      displayName: 'Test Site',
      summary: 'X'.repeat(500),
      historicalContext: 'Y'.repeat(200),
      claims: [
        { citationHref: 'https://npgallery.nps.gov/1' },
        { citationHref: 'https://loc.gov/2' },
      ],
    },
    draft: sampleDraft({ summary: 'A'.repeat(220), historicalContext: null }),
    draftSourceUrls: ['https://npgallery.nps.gov/1'],
  });
  assert.equal(res.ok, false);
  assert.ok(res.reasons.some((r) => r.includes('summary regression')));
  assert.ok(res.reasons.some((r) => r.includes('context regression')));
  assert.ok(res.reasons.some((r) => r.includes('source-diversity regression')));
});

test('evaluateAutoPromoteFloor enforces raised floor and routes living/law kinds properly', () => {
  const cleanPlace = evaluateAutoPromoteFloor({
    kind: 'place',
    draft: sampleDraft(),
    draftSourceUrls: ['https://npgallery.nps.gov/1', 'https://loc.gov/2'],
  });
  assert.equal(cleanPlace.meetsVerifiedGoodFloor, true);
  assert.equal(cleanPlace.autoPromoteEligible, true);

  const thinPlace = evaluateAutoPromoteFloor({
    kind: 'place',
    draft: sampleDraft({ summary: 'A'.repeat(180) }),
    draftSourceUrls: ['https://npgallery.nps.gov/1', 'https://loc.gov/2'],
  });
  assert.equal(thinPlace.meetsVerifiedGoodFloor, false);
  assert.equal(thinPlace.autoPromoteEligible, false);

  const lawMissingImpact = evaluateAutoPromoteFloor({
    kind: 'law',
    draft: sampleDraft(),
    draftSourceUrls: ['https://congress.gov/1', 'https://loc.gov/2'],
  });
  assert.equal(lawMissingImpact.meetsVerifiedGoodFloor, false);
  assert.ok(lawMissingImpact.holdReasons.some((r) => r.includes('impactStatement')));

  const livingPerson = evaluateAutoPromoteFloor({
    kind: 'person',
    draft: sampleDraft(),
    draftSourceUrls: ['https://loc.gov/1', 'https://blackpast.org/2'],
    isLivingOrUnknownPerson: true,
  });
  assert.equal(livingPerson.meetsVerifiedGoodFloor, true);
  assert.equal(livingPerson.autoPromoteEligible, false);
});

test('a named shrink allows a shorter summary and still protects context and sources', () => {
  const live = {
    entityId: 'nrhp-1',
    kind: 'place',
    displayName: 'Test Site',
    summary: 'X'.repeat(500),
    historicalContext: 'Y'.repeat(200),
    claims: [
      { citationHref: 'https://npgallery.nps.gov/1' },
      { citationHref: 'https://loc.gov/2' },
    ],
  };
  const both = ['https://npgallery.nps.gov/1', 'https://loc.gov/2'];
  const check = (draft: EnrichmentDraft, draftSourceUrls: string[]) =>
    checkLiveNonRegression({ live, draft, draftSourceUrls, allowContradictionShrink: true });
  const short = { summary: 'A'.repeat(220) };
  assert.equal(check(sampleDraft(short), both).ok, true);
  assert.equal(check(sampleDraft({ ...short, historicalContext: null }), both).ok, false);
  assert.equal(check(sampleDraft(short), both.slice(0, 1)).ok, false);
});

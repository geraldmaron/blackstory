import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  archivedCopies,
  exaEndpoint,
  encyclopediaHosts,
  failureAction,
  hasEnough,
  isCopy,
  judgeExcerpt,
  knownDetail,
  originalUrl,
  parseExaResults,
  quotedFacts,
  rankLeads,
  searchQuery,
  sourceLibraryLeadTargets,
  suppliedLeads,
} from './source-leads.ts';

const lead = (url: string, anchorText = '', context = '') => ({ url, anchorText, context });

test('a dead page goes to the archive, a refusal does not', () => {
  assert.equal(failureAction('http_404'), 'archive');
  assert.equal(failureAction('dns_resolution_failed'), 'archive');
  assert.equal(failureAction('http_403'), 'skip_host');
  assert.equal(failureAction('http_429'), 'retry');
  assert.equal(failureAction('content_type_not_allowed'), 'give_up');
});

test('an archive copy is found by the page it preserves and keeps that page as its host', () => {
  const archive = 'http://web.archive.org/web/20150101000000/http://historymatters.gmu.edu/d/5127';
  assert.equal(
    archivedCopies([archive]).get('historymatters.gmu.edu/d/5127'),
    archive.replace('http:', 'https:'),
  );
  assert.equal(originalUrl(archive), 'http://historymatters.gmu.edu/d/5127');
  assert.equal(hasEnough([archive, 'https://historymatters.gmu.edu/d/9']), false);
});

test('two hosts are enough only when one is an accepted citation', () => {
  assert.equal(hasEnough(['https://a.example/x', 'https://b.example/y']), false);
  assert.equal(hasEnough(['https://www.nps.gov/places/x.htm', 'https://b.example/y']), true);
  assert.equal(hasEnough(['https://www.nps.gov/a/x', 'https://nps.gov/b/y']), false);
});

test('ranking drops unrelated links and Wikipedia, and opens a second host before a second page', () => {
  const ranked = rankLeads(
    [
      lead('https://www.nps.gov/articles/weather'),
      lead('https://en.wikipedia.org/wiki/Morris_Brown'),
      lead('https://blackpast.org/people/brown-james', 'James Brown'),
      lead('https://www.nps.gov/people/morris-brown.htm'),
      lead('https://www.nps.gov/articles/morris-brown-again.htm'),
      lead('https://local.example/articles/morris-brown'),
    ],
    { displayName: 'Morris Brown' },
  ).map((candidate) => candidate.url);
  assert.deepEqual(ranked, [
    'https://www.nps.gov/people/morris-brown.htm',
    'https://local.example/articles/morris-brown',
    'https://www.nps.gov/articles/morris-brown-again.htm',
    'https://blackpast.org/people/brown-james',
  ]);
});

test('a state encyclopedia is asked only about its own state when the state is known', () => {
  const georgiaHosts = new Set(encyclopediaHosts('Georgia'));
  const allHosts = new Set(encyclopediaHosts(undefined));
  assert.ok(georgiaHosts.has('www.georgiaencyclopedia.org'));
  assert.ok(!georgiaHosts.has('encyclopediaofalabama.org'));
  assert.ok(allHosts.has('encyclopediaofalabama.org'));
});

test('a late mention stays in the excerpt', () => {
  const text = `${'x '.repeat(20_000)}Clearview was home to the Roper store.`;
  assert.match(judgeExcerpt(text, 'Roper Store'), /Roper store/u);
});

test('the known detail carries the place from the page that first named the subject', () => {
  const text = `Wheat Street, Atlanta, Georgia. ${'x '.repeat(900)}Members organized Pleasant Church in 1869.`;
  const detail = knownDetail(text, 'Pleasant Church');
  assert.match(detail, /Atlanta, Georgia/u);
  assert.match(detail, /in 1869/u);
});

test('a search query carries the sentence that led to the row', () => {
  assert.equal(
    searchQuery({
      displayName: 'Day Law',
      note: 'Mentioned by 1 catalog record(s): "Kentucky\'s 1904 law targeted it"',
    }),
    "Day Law Kentucky's 1904 law targeted it",
  );
});

test('Exa results become leads, and a refusal is an error rather than an empty search', () => {
  const text =
    'Title: One\nURL: https://a.example/1\nHighlights:\nfirst\n\n---\n\nTitle: Two\nURL: https://b.example/2';
  const body = `event: message\ndata: ${JSON.stringify({ result: { content: [{ text }] } })}\n`;
  assert.deepEqual(
    parseExaResults(body).map((lead) => [lead.url, lead.anchorText]),
    [
      ['https://a.example/1', 'One'],
      ['https://b.example/2', 'Two'],
    ],
  );
  const refusal = { result: { isError: true, content: [{ text: 'rate limit' }] } };
  assert.throws(() => parseExaResults(JSON.stringify(refusal)), /rate limit/u);
});

test('only distinct quotes that are on the page count as facts', () => {
  const page =
    'The foundry opened in 1849. John Parker bought the Phoenix Foundry with two partners.';
  assert.deepEqual(
    quotedFacts(
      [
        'John Parker bought the Phoenix Foundry',
        'Parker bought the “Phoenix Foundry” with two partners',
        'The foundry opened in 1849.',
        'The foundry burned down in 1889.',
        'bought the',
      ],
      page,
    ),
    [
      'John Parker bought the Phoenix Foundry',
      'Parker bought the “Phoenix Foundry” with two partners',
      'The foundry opened in 1849.',
    ],
  );
  assert.deepEqual(
    quotedFacts(['The foundry opened in 1849', 'the foundry opened in 1849.'], page),
    ['The foundry opened in 1849'],
  );
  assert.deepEqual(quotedFacts(undefined, page), []);
});

test('a page that repeats another word for word is the same source', () => {
  const original =
    'The town was founded in 1903 by J. A. Roper and two partners who sold lots to Black settlers from Texas.';
  assert.equal(isCopy(original, `Marker text. ${original} Erected 2004.`), true);
  assert.equal(
    isCopy(
      original,
      'Roper and his partners started the settlement in 1903, and families from Texas bought land.',
    ),
    false,
  );
});

test('Exa is searched keyless unless a key is set', () => {
  assert.equal(exaEndpoint(undefined), 'https://mcp.exa.ai/mcp');
  assert.equal(exaEndpoint('  '), 'https://mcp.exa.ai/mcp');
  assert.equal(exaEndpoint('k 1'), 'https://mcp.exa.ai/mcp?exaApiKey=k%201');
});

test('supplied search results are leads keyed by row, ranked like any other', () => {
  const byRow = suppliedLeads(
    [
      '{"id":"a","results":[{"url":"https://www.nps.gov/people/ida-b-wells.htm","title":"Ida B. Wells"},{"url":"https://example.org/x"}]}',
      '',
      '{"id":"b","results":[]}',
    ].join('\n'),
  );
  assert.deepEqual(byRow.get('a'), [
    lead('https://www.nps.gov/people/ida-b-wells.htm', 'Ida B. Wells'),
    lead('https://example.org/x'),
  ]);
  assert.deepEqual(byRow.get('b'), []);
  assert.equal(byRow.get('c'), undefined);
  assert.deepEqual(
    rankLeads(byRow.get('a') ?? [], { displayName: 'Ida B. Wells' }).map((found) => found.url),
    ['https://www.nps.gov/people/ida-b-wells.htm'],
  );
  // No snippet to read: a searched lead is kept, after the one that names the subject.
  assert.deepEqual(
    rankLeads(byRow.get('a') ?? [], { displayName: 'Ida B. Wells' }, true).map(
      (found) => found.url,
    ),
    ['https://www.nps.gov/people/ida-b-wells.htm', 'https://example.org/x'],
  );
});

test('sourceLibraryLeadTargets excludes already-used hosts and boosts unused fit collections in rankLeads', () => {
  const georgiaHostsAfterUse = encyclopediaHosts('Georgia', [
    'https://www.georgiaencyclopedia.org/articles/history-archaeology/black-legislators-during-reconstruction/',
  ]);
  assert.equal(new Set(georgiaHostsAfterUse).has('www.georgiaencyclopedia.org'), false);

  const { targets, preferredHosts, usedHosts } = sourceLibraryLeadTargets(
    [
      {
        policyId: 'collection-house-historian-baic',
        policyVersion: '1',
        collection: 'U.S. House Historian: Black Americans in Congress',
        organizationId: 'org_house',
        publisher: 'U.S. House Historian',
        domains: ['history.house.gov'],
        matchReasons: [],
        guidance: {
          schemaVersion: '1.0.0',
          subjects: ['Black political history', 'Reconstruction'],
          geography: ['United States'],
          periods: ['Reconstruction'],
          documentTypes: ['historical_compilation'],
          searchMethods: ['Search Biographical Directory.'],
          suitableEvidenceNeeds: ['record_fact', 'biographical_fact'],
          limitations: [],
          provenance: ['https://history.house.gov/'],
          accessConditions: 'Public.',
          preservationConditions: 'Federal.',
          reviewStatus: 'reviewed',
          reviewedAt: '2026-12-22T14:00:00Z',
          reviewedBy: 'test',
        },
        claimFitness: [
          {
            sourceClass: 'historical_compilation',
            claimClass: 'record_fact',
            fitness: 'authoritative',
            limitations: [],
          },
        ],
      },
      {
        policyId: 'collection-new-georgia-encyclopedia',
        policyVersion: '1',
        collection: 'New Georgia Encyclopedia',
        organizationId: 'org_nge',
        publisher: 'New Georgia Encyclopedia',
        domains: ['www.georgiaencyclopedia.org'],
        matchReasons: [],
        guidance: {
          schemaVersion: '1.0.0',
          subjects: ['Georgia history', 'Reconstruction'],
          geography: ['Georgia'],
          periods: ['Reconstruction'],
          documentTypes: ['institutional_biography'],
          searchMethods: ['Search Georgia entries.'],
          suitableEvidenceNeeds: ['record_fact', 'biographical_fact'],
          limitations: [],
          provenance: ['https://www.georgiaencyclopedia.org/'],
          accessConditions: 'Public.',
          preservationConditions: 'Copyrighted.',
          reviewStatus: 'reviewed',
          reviewedAt: '2026-12-22T14:00:00Z',
          reviewedBy: 'test',
        },
        claimFitness: [
          {
            sourceClass: 'encyclopedia_reference',
            claimClass: 'record_fact',
            fitness: 'strong',
            limitations: [],
          },
        ],
      },
    ],
    {
      assertionClasses: ['record_fact'],
      usedUrls: ['https://www.georgiaencyclopedia.org/articles/jefferson-long'],
      state: 'Georgia',
    },
  );

  assert.deepEqual(
    targets.map((t) => t.policyId),
    ['collection-house-historian-baic'],
  );
  const ranked = rankLeads(
    [
      lead('https://www.georgiaencyclopedia.org/articles/jefferson-long-2', 'Jefferson Long'),
      lead('https://history.house.gov/People/Detail/17121', 'Jefferson Long'),
    ],
    { displayName: 'Jefferson Long' },
    false,
    { preferredHosts, usedHosts },
  );
  assert.equal(ranked[0]?.url, 'https://history.house.gov/People/Detail/17121');
});

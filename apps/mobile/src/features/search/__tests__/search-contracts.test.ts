import {
  DEFAULT_SEARCH_PAGE_SIZE,
  RankingSignalLeakError,
  assertNoRankingSignal,
  buildQueryShapeKey,
  buildSearchRequestPath,
} from '../search-contracts';

describe('buildSearchRequestPath', () => {
  it('is deterministic: the same params always build the same path', () => {
    const params = { query: 'harriet tubman', kind: 'person' };
    expect(buildSearchRequestPath(params)).toBe(buildSearchRequestPath({ ...params }));
  });

  it('includes q and, when provided, kind/cursor/pageSize', () => {
    const path = buildSearchRequestPath({
      query: 'tubman',
      kind: 'person',
      cursor: 'abc',
      pageSize: 10,
    });
    const url = new URL(`https://example.test${path}`);
    expect(url.pathname).toBe('/v1/search');
    expect(url.searchParams.get('q')).toBe('tubman');
    expect(url.searchParams.get('kind')).toBe('person');
    expect(url.searchParams.get('cursor')).toBe('abc');
    expect(url.searchParams.get('pageSize')).toBe('10');
  });

  it('omits kind/cursor/era when absent, rather than sending an empty string', () => {
    const path = buildSearchRequestPath({ query: 'tubman' });
    const url = new URL(`https://example.test${path}`);
    expect(url.searchParams.has('kind')).toBe(false);
    expect(url.searchParams.has('cursor')).toBe(false);
    expect(url.searchParams.has('era')).toBe(false);
  });

  it('sends an `era` filter param when provided, in the same decade-bucket shape the deep link carries', () => {
    const path = buildSearchRequestPath({ query: 'school', era: '1950s' });
    const url = new URL(`https://example.test${path}`);
    expect(url.searchParams.get('era')).toBe('1950s');
  });

  it('sends `status` and `state` filter params when provided', () => {
    const path = buildSearchRequestPath({ query: 'school', status: 'active', state: 'Alabama' });
    const url = new URL(`https://example.test${path}`);
    expect(url.searchParams.get('status')).toBe('active');
    expect(url.searchParams.get('state')).toBe('Alabama');
  });

  it('uses the same default page size as the server guardrail', () => {
    expect(DEFAULT_SEARCH_PAGE_SIZE).toBe(20);
  });
});

describe('buildQueryShapeKey', () => {
  it('is deterministic and distinguishes different filter combinations for the same text', () => {
    const noFilter = buildQueryShapeKey({ query: 'tubman' });
    const withFilter = buildQueryShapeKey({ query: 'tubman', kind: 'person' });
    expect(noFilter).not.toBe(withFilter);
    expect(buildQueryShapeKey({ query: 'tubman', kind: 'person' })).toBe(withFilter);
  });

  it('distinguishes an era filter from the same query with no filter', () => {
    const noFilter = buildQueryShapeKey({ query: 'school' });
    const withEra = buildQueryShapeKey({ query: 'school', era: '1950s' });
    expect(noFilter).not.toBe(withEra);
    expect(buildQueryShapeKey({ query: 'school', era: '1950s' })).toBe(withEra);
  });

  it('preserves base key shape when status/state are absent and distinguishes them when present', () => {
    const base = buildQueryShapeKey({ query: 'school', kind: 'school', era: '1950s' });
    expect(base).toBe('q=school&kind=school&era=1950s');
    const withStatus = buildQueryShapeKey({ query: 'school', status: 'active' });
    const withState = buildQueryShapeKey({ query: 'school', state: 'Alabama' });
    expect(withStatus).not.toBe(withState);
    expect(withStatus).not.toBe(buildQueryShapeKey({ query: 'school' }));
  });
});

describe('assertNoRankingSignal — negative-snapshot backstop', () => {
  it('does not throw for a clean, contract-shaped result', () => {
    expect(() =>
      assertNoRankingSignal([
        {
          id: 'ent_1',
          kind: 'person',
          displayName: 'Harriet Tubman',
          matchedOn: 'displayName',
          matchedText: 'Harriet Tubman',
          explanation: 'Matched on name.',
          eraBuckets: [],
          notabilityLabels: [],
        },
      ]),
    ).not.toThrow();
  });

  const forbiddenFieldCases = [
    'relevanceScore',
    'relevance_score',
    'score',
    'search_score',
    'rank',
    'ranking',
    'claimCount',
    'claim_count',
    'relatedCount',
    'related_count',
    'evidenceCount',
    'evidence_count',
  ];

  it.each(forbiddenFieldCases)(
    'throws RankingSignalLeakError if a result carries a forbidden field "%s" (simulating a compromised/buggy server or a schema regression)',
    (field) => {
      const hostile = [
        {
          id: 'ent_1',
          kind: 'person',
          displayName: 'Harriet Tubman',
          matchedOn: 'displayName',
          matchedText: 'Harriet Tubman',
          explanation: 'Matched on name.',
          eraBuckets: [],
          notabilityLabels: [],
          [field]: 0.987,
        },
      ];
      expect(() => assertNoRankingSignal(hostile)).toThrow(RankingSignalLeakError);
    },
  );

  it('checks every result in the array, not just the first', () => {
    const hostile = [
      { id: 'ent_1', kind: 'person', displayName: 'A' },
      { id: 'ent_2', kind: 'person', displayName: 'B', relevanceScore: 0.5 },
    ];
    expect(() => assertNoRankingSignal(hostile)).toThrow(RankingSignalLeakError);
  });
});

describe('assertNoRankingSignal — a confidence TIER is an assessment, not a ranking signal', () => {
  it('admits confidenceTier, which is graded on /v1/map already and carries no orderable number', () => {
    expect(() =>
      assertNoRankingSignal([
        {
          id: 'ent_1',
          kind: 'person',
          displayName: 'Harriet Tubman',
          matchedOn: 'displayName',
          matchedText: 'Harriet Tubman',
          explanation: 'Matched on name.',
          eraBuckets: [],
          notabilityLabels: [],
          confidenceTier: 'high',
        },
      ]),
    ).not.toThrow();
  });

  it('still throws on evidenceCount even when the same result carries a legitimate tier', () => {
    const hostile = [
      {
        id: 'ent_1',
        kind: 'person',
        displayName: 'Harriet Tubman',
        matchedOn: 'displayName',
        matchedText: 'Harriet Tubman',
        explanation: 'Matched on name.',
        eraBuckets: [],
        notabilityLabels: [],
        confidenceTier: 'high',
        evidenceCount: 4,
      },
    ];
    expect(() => assertNoRankingSignal(hostile)).toThrow(RankingSignalLeakError);
    expect(() => assertNoRankingSignal(hostile)).toThrow(/evidenceCount/);
  });
});

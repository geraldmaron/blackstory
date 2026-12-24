import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSummaryClaims } from './apply-enrichment-to-landscape.ts';

test("the longest quote from a record's canonical page still becomes a claim", () => {
  const doc = (id: string, source_url: string) => ({
    entity_id: 'e',
    id,
    source_url,
    title: null,
    source_tier: 'tier1',
  });
  const canonical = 'https://hall.example/player';
  const docs = new Map([
    ['ev1', doc('ev1', canonical)],
    ['ev2', doc('ev2', 'https://other.example/bio')],
  ]);
  const draft = {
    summaryCitations: [
      { evidenceId: 'ev1', quote: 'the longest quote from the hall' },
      { evidenceId: 'ev2', quote: 'the longest quote from the bio' },
    ],
  };
  const kept = [...docs.values()].map((d, i) => ({
    sourceUrl: d.source_url,
    title: null,
    sourceTier: 'tier1',
    quote: draft.summaryCitations[i]!.quote,
  }));
  assert.deepEqual(buildSummaryClaims(draft, docs, kept, `${canonical}/`), [
    { object: 'the longest quote from the hall', citationHref: canonical },
  ]);
  assert.deepEqual(buildSummaryClaims(draft, docs, kept, null), []);
});

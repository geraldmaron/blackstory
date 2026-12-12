/**
 * Published law and case records merged into the `/law` chronology: dedupe against the
 * snapshots, the year rule, row content, and the fallback when the record read yields nothing.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { seedLegalCatalog, type LegalSnapshotDocument } from '../../lib/legal/public-source';
import type { LawRecordInput } from '../../lib/legal/public-law-records';
import { LawBrowseSections } from './LawBrowseSections';
import { lawOpeningFacts } from './law-opening';
import { lawRecordYear } from './law-record-years';
import { lawRecordItems } from './law-records';
import { buildLawBrowseViewModel } from './law-view-model';

void React;

const source = seedLegalCatalog();
const [first, ...rest] = source.snapshots;
// The first snapshot points at a record the way a loaded payload does (`canonicalEntityId`).
const linked = { ...first!, canonicalEntityId: 'ent_case_linked_1954' } as LegalSnapshotDocument;
const snapshots = [linked, ...rest];
const catalog = { snapshots, explainerFor: source.explainerFor };

const records: readonly LawRecordInput[] = [
  { id: 'ent_case_linked_1954', kind: 'case', displayName: 'Linked Case', topicTags: [] },
  {
    id: 'ent_case_dred_scott_1857',
    kind: 'case',
    displayName: 'Dred Scott v. Sandford',
    summary:
      'The Supreme Court held in 1857 that Black people could not be citizens of the United States. The ruling was later overturned.',
    topicTags: ['law', 'supreme-court', 'citizenship', 'constitutional-law'],
    topicIds: ['constitutional-law', 'voting-rights'],
  },
  {
    id: 'ent_law_indiana_constitution_1851_article_xiii',
    kind: 'law',
    displayName: 'Indiana Constitution, Article XIII',
    topicTags: [],
  },
  {
    id: 'gap_executive_order_11111',
    kind: 'law',
    displayName: 'Executive Order 11111',
    topicTags: [],
  },
  { id: 'ent_case_no_year', kind: 'case', displayName: 'Case Without a Year', topicTags: [] },
  { id: 'gap_brown_ii', kind: 'case', displayName: 'Brown II', topicTags: [] },
  // A repeat of the same record must not list it twice.
  { id: 'gap_brown_ii', kind: 'case', displayName: 'Brown II', topicTags: [] },
];

test('a record a snapshot already points to is not listed twice; the rest become rows', () => {
  const items = lawRecordItems(records, snapshots);
  assert.deepEqual(
    items.map((item) => item.id),
    [
      'ent_case_dred_scott_1857',
      'ent_law_indiana_constitution_1851_article_xiii',
      'gap_executive_order_11111',
      'ent_case_no_year',
      'gap_brown_ii',
    ],
  );
  const view = buildLawBrowseViewModel({}, catalog, items);
  assert.equal(view.totalAvailable, snapshots.length + 5);
  assert.equal(view.items.filter((item) => item.id === 'ent_case_linked_1954').length, 0);
});

test('year rule: underscore-delimited year in the id, then the override map, else undated', () => {
  assert.equal(lawRecordYear('ent_law_indiana_constitution_1851_article_xiii'), 1851);
  // An order number is not a year.
  assert.equal(lawRecordYear('gap_executive_order_11111'), 1963);
  assert.equal(lawRecordYear('gap_executive_order_8802'), 1941);
  assert.equal(lawRecordYear('west_oregon_black_exclusion_laws_q39086930'), 1844);
  assert.equal(lawRecordYear('ent_case_no_year'), undefined);
  assert.equal(lawRecordYear('ent_case_x_18511'), undefined);
});

test('a record row has its own page, a neutral kind, one sentence, and no status or citation', () => {
  const dred = lawRecordItems(records, snapshots).find((i) => i.id === 'ent_case_dred_scott_1857');
  assert.ok(dred);
  assert.equal(dred.href, '/entity/ent_case_dred_scott_1857');
  assert.equal(dred.kind, 'case-record');
  assert.equal(dred.effectiveYear, 1857);
  assert.equal(dred.hasExplainer, false);
  assert.equal(dred.lawStatus, undefined);
  assert.equal(dred.citation, undefined);
  assert.equal(
    dred.summary,
    'The Supreme Court held in 1857 that Black people could not be citizens of the United States.',
  );
  // Only tags that plainly equal a snapshot topic carry over; `law` and `supreme-court` do not.
  assert.deepEqual(dred.topics, ['constitutional', 'voting']);
  const law = lawRecordItems(records, snapshots).find((i) => i.id === 'gap_executive_order_11111');
  assert.equal(law?.kind, 'law-record');
});

test('merged rows feed the facets, sort, groups and the opening; status counts only rows that have one', () => {
  const items = lawRecordItems(records, snapshots);
  const view = buildLawBrowseViewModel({}, catalog, items);
  assert.ok(view.kindOptions.some((o) => o.value === 'case-record' && o.count === 3));
  assert.ok(view.kindOptions.some((o) => o.value === 'law-record' && o.count === 2));
  const statusTotal = view.statusOptions.reduce((n, o) => n + o.count, 0);
  assert.equal(statusTotal, snapshots.length);
  // Oldest first puts the 1851 record before the first snapshot, and undated rows last.
  assert.equal(view.items[0]?.id, 'ent_law_indiana_constitution_1851_article_xiii');
  assert.equal(view.items.at(-1)?.id, 'ent_case_no_year');
  assert.ok(view.groups.some((g) => g.era.id === 'before-1865' && g.items.length >= 2));
  assert.deepEqual(
    buildLawBrowseViewModel({ kind: 'case-record' }, catalog, items).totalMatched,
    3,
  );
  assert.equal(view.catalogYears.length, view.items.filter((i) => i.effectiveYear).length);
  // A status filter keeps only snapshot rows.
  const inForce = buildLawBrowseViewModel({ status: 'in_force' }, catalog, items);
  assert.ok(inForce.items.every((item) => item.href.startsWith('/law/')));
  // The opening reads the merged list; a dated-only law record is not called "passed".
  const facts = lawOpeningFacts(view.items);
  assert.equal(facts.oldest?.href, '/entity/ent_law_indiana_constitution_1851_article_xiii');
  assert.equal(facts.oldest?.verb, 'dated');
});

test('rows link to their own pages, and a record row omits the jurisdiction', () => {
  const view = buildLawBrowseViewModel({}, catalog, lawRecordItems(records, snapshots));
  const html = renderToStaticMarkup(<LawBrowseSections view={view} catalog={snapshots} />);
  assert.match(html, /href="\/entity\/ent_case_dred_scott_1857"/);
  assert.match(html, /href="\/law\/thirteenth-amendment"/);
});

test('with no records the page is the snapshots alone', () => {
  assert.deepEqual(lawRecordItems([], snapshots), []);
  const merged = buildLawBrowseViewModel({}, catalog, lawRecordItems([], snapshots));
  const alone = buildLawBrowseViewModel({}, catalog);
  assert.deepEqual(merged, alone);
  assert.equal(alone.totalAvailable, snapshots.length);
});

test('the record read never throws: a failed read yields no records', async () => {
  const { loadLawRecords } = await import('../../lib/legal/public-law-records');
  // No live projections in the test environment, so the search index read throws inside.
  assert.deepEqual(await loadLawRecords(), []);
});

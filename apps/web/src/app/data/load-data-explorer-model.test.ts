import assert from 'node:assert/strict';
import test from 'node:test';
import { DATA_PAGE_INDICATOR_FIXTURE_BUNDLE } from '@repo/domain/statistics/data-page-series';
import type { PublicStoryProjectionDoc } from '@repo/schemas';
import { getBannedBooksListingSnapshot } from '../../data/banned-books-seed';
import { seedLegalCatalog } from '../../lib/legal/public-source';
import type { HydratedStory } from '../../lib/stories/hydrate';
import { buildDataExplorerModel, cleanExplorerText } from './load-data-explorer-model';

function stubPresident(
  slug: string,
  title: string,
  eraLabel: string,
  position: number,
  summary = 'Presidential record summary.',
): HydratedStory {
  const doc = {
    id: `story-${slug}`,
    slug,
    format: 'entry',
    title,
    summary,
    eraLabel,
    placeLabel: 'United States',
    publishedAt: '2026-08-07',
    status: 'published',
    tags: [],
    collection: {
      id: 'presidents',
      label: 'The presidents on the record',
      position,
      positionLabel: `${position}th president`,
    },
    relatedEntityIds: [],
    references: [],
    body: [],
  } as unknown as PublicStoryProjectionDoc;
  return { doc, blocks: [], references: [], refNumberById: new Map() };
}

test('buildDataExplorerModel builds 3-lens tracks, 51 states, decade histogram, system plate, law events, and presets', async () => {
  const presidents: readonly HydratedStory[] = [
    stubPresident('george-washington', 'George Washington', '1789-1797', 1),
    stubPresident('abraham-lincoln', 'Abraham Lincoln', '1861-1865', 16),
    stubPresident('ulysses-s-grant', 'Ulysses S. Grant', '1869-1877', 18),
    stubPresident('grover-cleveland', 'Grover Cleveland', '1885-1889; 1893-1897', 22),
    stubPresident('lyndon-b-johnson', 'Lyndon B. Johnson', '1963-1969', 36),
    stubPresident('barack-obama', 'Barack Obama', '2009-2017', 44),
    stubPresident('joe-biden', 'Joe Biden', '2021-2025', 46),
  ];

  const model = await buildDataExplorerModel({
    loadIndicators: async () => ({ bundle: DATA_PAGE_INDICATOR_FIXTURE_BUNDLE }),
    loadTimeline: async () => null,
    loadPresidents: async () => presidents,
    loadLegal: async () => seedLegalCatalog(),
    loadArchive: async () => ({
      data: [
        { jurisdictionState: 'Illinois', eraBuckets: ['1920s', '1930s'] },
        { jurisdictionState: 'IL', eraBuckets: ['1920s'] },
        { locationLabel: 'Tulsa, OK', eraBuckets: ['1920s'] },
      ],
    }),
    loadBooks: async () => getBannedBooksListingSnapshot(),
    currentYear: 2026,
  });

  assert.equal(model.minYear, 1790);
  assert.ok(model.tracks.length >= 8, 'expected core longitudinal fixture tracks');
  const ids = new Set(model.tracks.map((track) => track.figureId));
  for (const required of [
    'D-08',
    'D-09',
    'D-11',
    'D-27',
    'D-28',
    'D-29',
    'D-30',
    'D-31',
  ] as const) {
    assert.ok(ids.has(required), `expected track ${required}`);
  }

  for (const track of model.tracks) {
    assert.ok(track.points.length >= 2, `${track.figureId} needs >= 2 points`);
    assert.ok(track.sources.length >= 1, `${track.figureId} needs >= 1 cited source`);
    for (let i = 1; i < track.points.length; i++) {
      assert.ok(
        track.points[i]!.year > track.points[i - 1]!.year,
        `${track.figureId} points must increase strictly by year`,
      );
    }
    assert.ok(!/[\u2013\u2014]/.test(track.title), `${track.figureId} title has dashes`);
    assert.ok(!/[\u2013\u2014]/.test(track.caption), `${track.figureId} caption has dashes`);
  }

  assert.equal(model.presidents.length, presidents.length);
  const cleveland = model.presidents.find((p) => p.slug === 'grover-cleveland');
  assert.ok(cleveland && cleveland.termSpans.length === 2);

  assert.ok(model.lawEvents.length >= 5);
  for (const law of model.lawEvents) {
    assert.ok(!/[\u2013\u2014]/.test(law.title), `${law.slug} title contains dash`);
  }

  assert.equal(model.presets.length, 4);
  for (const preset of model.presets) {
    assert.ok(preset.trackIds.length >= 2, `${preset.id} needs >= 2 tracks`);
    for (const id of preset.trackIds) assert.ok(ids.has(id), `${preset.id} unknown track ${id}`);
    assert.ok(
      preset.focusYear >= preset.startYear && preset.focusYear <= preset.endYear,
      `${preset.id} focusYear outside window`,
    );
    assert.ok(preset.finding.length > 20, `${preset.id} needs explicit human takeaway`);
    assert.ok(!/[\u2013\u2014]/.test(preset.finding), `${preset.id} finding contains dash`);
    assert.ok(!/[\u2013\u2014]/.test(preset.summary), `${preset.id} summary contains dash`);
  }

  // Decade histogram across 1790..2020
  assert.equal(model.archiveByDecade.length, 24);
  const decade1920 = model.archiveByDecade.find((d) => d.decade === 1920);
  assert.equal(decade1920?.count, 3);

  // All 51 US jurisdictions (50 states + DC)
  assert.equal(model.states.length, 51);
  const il = model.states.find((s) => s.code === 'IL');
  const fl = model.states.find((s) => s.code === 'FL');
  assert.equal(il?.archiveCount, 2);
  assert.ok(
    (fl?.bookChallenges ?? 0) > 0,
    'FL challenged books aggregated from banned books catalog',
  );

  // Cross-domain system plate
  assert.ok(model.systemPlate.length >= 6);
  for (const item of model.systemPlate) {
    assert.ok(Number.isFinite(item.startPrimary) && Number.isFinite(item.endPrimary));
    assert.ok(!/[\u2013\u2014]/.test(item.headlineDelta));
  }
});

test('cleanExplorerText replaces prose dashes and number ranges cleanly', () => {
  assert.equal(cleanExplorerText('1869–2025 — Federal House'), '1869-2025: Federal House');
  assert.equal(cleanExplorerText('A — B'), 'A: B');
});

test('buildDataExplorerModel prefers the archive density summary over raw archive rows', async () => {
  let rawRowsRead = false;
  const model = await buildDataExplorerModel({
    loadIndicators: async () => ({ bundle: DATA_PAGE_INDICATOR_FIXTURE_BUNDLE }),
    loadTimeline: async () => null,
    loadPresidents: async () => [],
    loadLegal: async () => seedLegalCatalog(),
    loadArchiveDensity: async () => ({
      byDecade: [{ decade: 1960, count: 7 }],
      countsByState: { MS: 5 },
    }),
    loadArchive: async () => {
      rawRowsRead = true;
      return { data: [] };
    },
    currentYear: 2026,
  });
  assert.equal(rawRowsRead, false);
  assert.deepEqual(model.archiveByDecade, [{ decade: 1960, count: 7 }]);
  assert.equal(model.states.find((s) => s.code === 'MS')?.archiveCount, 5);
  assert.equal(model.states.find((s) => s.code === 'IL')?.archiveCount, 0);
});

test('buildDataExplorerModel shows empty archive counts when the summary read fails', async () => {
  const model = await buildDataExplorerModel({
    loadIndicators: async () => ({ bundle: DATA_PAGE_INDICATOR_FIXTURE_BUNDLE }),
    loadTimeline: async () => null,
    loadPresidents: async () => [],
    loadLegal: async () => seedLegalCatalog(),
    loadArchiveDensity: async () => {
      throw new Error('catalog unavailable');
    },
    currentYear: 2026,
  });
  assert.equal(model.archiveByDecade.length, 24);
  assert.ok(model.archiveByDecade.every((d) => d.count === 0));
  assert.ok(model.states.every((s) => s.archiveCount === 0));
});

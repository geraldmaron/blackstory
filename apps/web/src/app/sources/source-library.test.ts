import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  mergeCrossSurfaceSources,
  publisherFor,
  sourceKindFor,
  tallySources,
  titleCase,
} from './source-library';

test('each record counts once per publisher, and rows sort most cited first', () => {
  const library = tallySources([['nps.gov', 'wikipedia', 'nps.gov'], ['nps.gov', 'loc.gov'], []]);
  assert.deepEqual(
    library.rows.map((row) => [row.key, row.records]),
    [
      ['nps.gov', 2],
      ['loc.gov', 1],
      ['wikipedia', 1],
    ],
  );
  assert.equal(library.citingRecords, 2);
  assert.equal(library.totalRecords, 3);
});

test('kind is read from the address, and only a host name becomes a link', () => {
  assert.equal(sourceKindFor('nps.gov'), 'government');
  assert.equal(sourceKindFor('tpwd.texas.gov'), 'government');
  assert.equal(sourceKindFor('lib.unc.edu'), 'university');
  assert.equal(sourceKindFor('blackpast.org'), 'organization');
  assert.equal(sourceKindFor('wikipedia'), 'reference');
  assert.equal(sourceKindFor('nytimes.com'), 'other');
  assert.equal(sourceKindFor('nara_catalog'), 'other');
  assert.equal(tallySources([['amistad research center']]).rows[0]?.href, undefined);
  assert.equal(tallySources([['loc.gov']]).rows[0]?.href, 'https://loc.gov');
});

test('one publisher under many spellings is one row, counted once per record', () => {
  const library = tallySources([
    ['tile.loc.gov', 'library of congress — chronicling america', 'guides.loc.gov'],
    ['loc.gov', 'library of congress (habs)'],
    ['npgallery.nps.gov', 'national park service — npgallery', 'citation_trail'],
  ]);
  assert.deepEqual(
    library.rows.map((row) => [row.key, row.label, row.records]),
    [
      ['loc.gov', 'Library of Congress', 2],
      ['nps.gov', 'National Park Service', 1],
    ],
  );
  assert.equal(library.citingRecords, 3);
});

test('internal markers are not publishers, and names print in title case', () => {
  for (const key of ['citation_trail', 'other', 'catalog', 'mentioned by 0 catalog record(s)']) {
    assert.equal(publisherFor(key), undefined, key);
  }
  assert.equal(publisherFor('raw.githubusercontent.com')?.label, 'GitHub');
  assert.equal(publisherFor('nationalregister_sc_gov')?.key, 'sc.gov');
  assert.equal(publisherFor('nara_catalog')?.label, 'National Archives');
  assert.equal(
    publisherFor('https://planning.dc.gov/sites/default/files/brochure.pdf')?.key,
    'dc.gov',
  );
  assert.equal(
    publisherFor('mother bethel ame church (official site)')?.label,
    'Mother Bethel AME Church',
  );
  assert.equal(
    titleCase('north carolina a&t state university'),
    'North Carolina A&T State University',
  );
  assert.equal(titleCase('lemoyne-owen college'), 'Lemoyne-Owen College');
});

test('mergeCrossSurfaceSources merges all five surfaces and populates dataAgencies without double-counting', () => {
  assert.equal(
    publisherFor(
      'https://www.cdc.gov/nchs/data/hestat/maternal-mortality/2023/maternal-mortality-rates-2023.htm',
    )?.label,
    'Centers for Disease Control and Prevention (NCHS)',
  );
  assert.equal(
    publisherFor('https://nces.ed.gov/programs/digest/d23/tables/dt23_104.10.asp')?.label,
    'National Center for Education Statistics',
  );
  assert.equal(
    publisherFor(
      'https://history.house.gov/Exhibitions-and-Publications/BAIC/Historical-Data/Black-American-Representatives-and-Senators-by-Congress/',
    )?.label,
    'U.S. House Office of the Historian',
  );
  assert.equal(
    publisherFor('https://www.nass.usda.gov/Publications/Highlights/')?.label,
    'USDA National Agricultural Statistics Service',
  );
  assert.equal(publisherFor('https://pen.org/book-bans/')?.label, 'PEN America');
  assert.equal(
    publisherFor('https://www.ala.org/advocacy/bbooks')?.label,
    'American Library Association',
  );

  const archive = tallySources([['loc.gov', 'nps.gov'], ['loc.gov']]);
  const merged = mergeCrossSurfaceSources(archive, {
    data: [
      { url: 'https://www2.census.gov/a1.xlsx', figureId: 'D-24', figureTitle: 'Turnout' },
      { url: 'https://www2.census.gov/p20.xlsx', figureId: 'D-24', figureTitle: 'Turnout' },
      {
        url: 'https://web.archive.org/web/20250101000000/https://www.census.gov/housing/hvs.html',
        figureId: 'D-11',
        figureTitle: 'Homeownership',
      },
      {
        url: 'https://www.cdc.gov/nchs/mmr.htm',
        figureId: 'D-27',
        figureTitle: 'Maternal mortality',
      },
    ],
    law: [
      { url: 'https://www.loc.gov/item/14th', itemId: 'fourteenth-amendment' },
      { url: 'https://www.govinfo.gov/stat/cra', itemId: 'civil-rights-act-1964' },
    ],
    presidents: [{ url: 'https://www.govinfo.gov/stat/1', itemId: 'george-washington:freedom' }],
    books: [{ url: 'https://pen.org/book-bans/', itemId: 'the-bluest-eye:1' }],
  });

  const loc = merged.rows.find((r) => r.key === 'loc.gov');
  assert.ok(loc);
  assert.equal(loc.records, 3);
  assert.deepEqual(loc.surfaces, ['archive', 'law']);

  const census = merged.rows.find((r) => r.key === 'census.gov');
  assert.ok(census);
  // Two URLs under D-24 count once; Wayback-wrapped D-11 unwraps to census.gov rather than archive.org.
  assert.equal(census.records, 2);
  assert.deepEqual(census.surfaces, ['data']);
  assert.equal(
    merged.rows.find((r) => r.key === 'archive.org'),
    undefined,
  );

  assert.equal(merged.dataAgencies?.length, 2);
  assert.deepEqual(
    merged.dataAgencies?.map((a) => [a.key, a.seriesCount]),
    [
      ['census.gov', 2],
      ['cdc.gov', 1],
    ],
  );
});

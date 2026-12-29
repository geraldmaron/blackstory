import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  IMPACT_VECTORS,
  PRESIDENTIAL_ERAS,
  classifyInstrumentTier,
  computePresidentialScore,
  extractLatestTermStart,
  sortPresidentsNewestFirst,
} from './presidential-scoring';
import { PRESIDENTIAL_SCORECARDS, getPresidentialScoreBreakdown } from './presidential-scorecards';

const UNTRUSTED_HOSTS = [
  'wikisource.org',
  'famous-trials.com',
  'thecrimson.com',
  'cnn.com',
  'wordpress.com',
  'wikipedia.org',
];

describe('presidential-scoring & 12-vector scorecards', () => {
  it('defines 12 distinct impact vectors', () => {
    assert.equal(IMPACT_VECTORS.length, 12);
    const keys = new Set(IMPACT_VECTORS.map((v) => v.key));
    assert.equal(keys.size, 12);
  });

  it('covers all 45 U.S. presidents with zero duplicates and clean citations', () => {
    assert.equal(PRESIDENTIAL_SCORECARDS.length, 45);
    const slugs = new Set(PRESIDENTIAL_SCORECARDS.map((c) => c.slug));
    assert.equal(slugs.size, 45);

    for (const card of PRESIDENTIAL_SCORECARDS) {
      const era = PRESIDENTIAL_ERAS[card.era];
      const applicable = new Set(era.applicableVectors);
      const seenVectors = new Set<string>();

      assert.equal(
        card.enslavementDetail.includes('—'),
        false,
        `${card.slug} enslavementDetail has em dash`,
      );

      for (const a of card.assessments) {
        assert.equal(
          applicable.has(a.vector),
          true,
          `${card.slug}:${a.vector} outside era ${card.era}`,
        );
        assert.equal(seenVectors.has(a.vector), false, `${card.slug} duplicate vector ${a.vector}`);
        seenVectors.add(a.vector);

        assert.ok(a.act.trim().length > 3, `${card.slug}:${a.vector} missing act`);
        assert.ok(a.year.trim().length > 3, `${card.slug}:${a.vector} missing year`);
        assert.ok(a.role.trim().length > 2, `${card.slug}:${a.vector} missing role`);
        assert.ok(a.note.trim().length > 15, `${card.slug}:${a.vector} missing note`);
        assert.equal(a.note.includes('—'), false, `${card.slug}:${a.vector} note has em dash`);
        assert.equal(a.act.includes('—'), false, `${card.slug}:${a.vector} act has em dash`);
        assert.ok(a.sourceLabel.trim().length > 3, `${card.slug}:${a.vector} missing sourceLabel`);
        assert.ok(a.sourceUrl.startsWith('https://'), `${card.slug}:${a.vector} invalid sourceUrl`);
        for (const bad of UNTRUSTED_HOSTS) {
          assert.equal(
            a.sourceUrl.includes(bad),
            false,
            `${card.slug}:${a.vector} cites untrusted host ${bad}`,
          );
        }
      }
    }
  });

  it('uses fixed era denominator E so thin records never inflate to +/-100', () => {
    const whh = getPresidentialScoreBreakdown('william-henry-harrison');
    assert.ok(whh);
    assert.equal(whh.eraApplicableCount, 6);
    assert.equal(whh.documentedCount, 1);
    assert.equal(whh.advances, 0);
    assert.equal(whh.harms, 1);
    assert.equal(whh.netIndex, -8);
    assert.ok(Math.abs(whh.netIndex) < 20);
  });

  it('keeps advances, harms, and mixed counts un-cancelled alongside Net Index', () => {
    const trump = getPresidentialScoreBreakdown('donald-trump');
    assert.ok(trump);
    assert.equal(trump.eraApplicableCount, 12);
    assert.equal(trump.advances, 1);
    assert.equal(trump.harms, 10);
    assert.equal(trump.mixedCount, 2);
    assert.equal(trump.netIndex, -38);

    const lbj = getPresidentialScoreBreakdown('lyndon-b-johnson');
    assert.ok(lbj);
    assert.equal(lbj.advances, 18);
    assert.equal(lbj.harms, 0);
    assert.equal(lbj.mixedCount, 1);
    assert.equal(lbj.netIndex, 75);

    const biden = getPresidentialScoreBreakdown('joe-biden');
    assert.ok(biden);
    assert.equal(biden.advances, 15);
    assert.equal(biden.harms, 0);
    assert.equal(biden.netIndex, 63);

    const obama = getPresidentialScoreBreakdown('barack-obama');
    assert.ok(obama);
    assert.equal(obama.advances, 13);
    assert.equal(obama.harms, 0);
    assert.equal(obama.cellsByKey.education.instrument?.tier, 'statutory_judicial');
    assert.equal(obama.cellsByKey.housing.instrument?.tier, 'statutory_judicial');
    assert.equal(trump.cellsByKey.education.instrument?.tier, 'statutory_judicial');
    assert.equal(trump.cellsByKey.education.weightedPoints, 1.4);

    const fdr = getPresidentialScoreBreakdown('franklin-d-roosevelt');
    assert.ok(fdr);
    assert.equal(fdr.advances, 3);
    assert.equal(fdr.harms, 4);
    assert.equal(fdr.mixedCount, 1);
    assert.equal(fdr.netIndex, -4);
  });

  it('weights constitutional and landmark statutes above reversible executive orders in structural lens', () => {
    const lbj = getPresidentialScoreBreakdown('lyndon-b-johnson');
    const lincoln = getPresidentialScoreBreakdown('abraham-lincoln');
    const grant = getPresidentialScoreBreakdown('ulysses-s-grant');
    const biden = getPresidentialScoreBreakdown('joe-biden');
    const clinton = getPresidentialScoreBreakdown('bill-clinton');
    const andrewJohnson = getPresidentialScoreBreakdown('andrew-johnson');
    const fdr = getPresidentialScoreBreakdown('franklin-d-roosevelt');

    assert.ok(lbj && lincoln && grant && biden && clinton && andrewJohnson && fdr);
    // Constitutional / Reconstruction transformation outranks executive-heavy modern records
    assert.ok(
      lbj.structural.netIndex > lincoln.structural.netIndex,
      `expected LBJ (${lbj.structural.netIndex}) > Lincoln (${lincoln.structural.netIndex})`,
    );
    assert.ok(
      lincoln.structural.netIndex > biden.structural.netIndex,
      `expected Lincoln (${lincoln.structural.netIndex}) > Biden (${biden.structural.netIndex})`,
    );
    assert.ok(
      grant.structural.netIndex > biden.structural.netIndex,
      `expected Grant (${grant.structural.netIndex}) > Biden (${biden.structural.netIndex})`,
    );
    // 1994 Crime Bill and FHA/Social Security structural harms weigh honestly against executive advances
    assert.ok(clinton.structural.netIndex < clinton.netIndex);
    assert.ok(fdr.structural.netIndex < fdr.netIndex);
    assert.ok(andrewJohnson.structural.netIndex < -50);
    // Every documented cell carries a classified legal instrument tier
    assert.equal(lincoln.cellsByKey.freedom.instrument?.tier, 'constitutional');
    assert.equal(biden.cellsByKey.voting.instrument?.tier, 'executive_admin');
  });

  it('marks all 8 in-office enslavers with non-cancellable enslaved_in_office flag', () => {
    const inOffice = PRESIDENTIAL_SCORECARDS.filter(
      (c) => c.enslavementFlag === 'enslaved_in_office',
    ).map((c) => c.slug);

    assert.deepEqual(inOffice, [
      'george-washington',
      'thomas-jefferson',
      'james-madison',
      'james-monroe',
      'andrew-jackson',
      'john-tyler',
      'james-k-polk',
      'zachary-taylor',
    ]);

    const synthetic = computePresidentialScore({
      slug: 'test',
      era: 'founding_antebellum',
      enslavementFlag: 'enslaved_in_office',
      enslavementDetail: 'Test detail',
      assessments: [],
    });
    assert.equal(synthetic.enslavementFlag, 'enslaved_in_office');
    assert.equal(synthetic.netIndex, 0);
  });

  it('extracts latest term start and sorts most recent to oldest (Trump first, Biden second, Cleveland at 1893, Washington last)', () => {
    assert.equal(extractLatestTermStart('2017–2021, 2025–', 2017), 2025);
    assert.equal(extractLatestTermStart('1885–1889, 1893–1897', 1885), 1893);
    assert.equal(extractLatestTermStart('2021–2025', 2021), 2021);

    const sample = [
      {
        slug: 'george-washington',
        eraLabel: '1789–1797',
        termStart: 1789,
        termEnd: 1797,
        position: 1,
      },
      {
        slug: 'grover-cleveland',
        eraLabel: '1885–1889, 1893–1897',
        termStart: 1885,
        termEnd: 1897,
        position: 22,
      },
      {
        slug: 'benjamin-harrison',
        eraLabel: '1889–1893',
        termStart: 1889,
        termEnd: 1893,
        position: 23,
      },
      {
        slug: 'william-mckinley',
        eraLabel: '1897–1901',
        termStart: 1897,
        termEnd: 1901,
        position: 25,
      },
      { slug: 'barack-obama', eraLabel: '2009–2017', termStart: 2009, termEnd: 2017, position: 44 },
      {
        slug: 'donald-trump',
        eraLabel: '2017–2021, 2025–',
        termStart: 2017,
        termEnd: 2026,
        position: 45,
      },
      { slug: 'joe-biden', eraLabel: '2021–2025', termStart: 2021, termEnd: 2025, position: 46 },
    ];

    const sorted = sortPresidentsNewestFirst(sample).map((s) => s.slug);
    assert.deepEqual(sorted, [
      'donald-trump',
      'joe-biden',
      'barack-obama',
      'william-mckinley',
      'grover-cleveland',
      'benjamin-harrison',
      'george-washington',
    ]);
  });

  it('classifies ordered constitutional phrases in linear time without regex backtracking', () => {
    assert.equal(
      classifyInstrumentTier({
        act: 'Abolition of the transatlantic slave trade',
        role: 'Signed statute',
      }).tier,
      'constitutional',
    );
    assert.equal(
      classifyInstrumentTier({
        act: 'Supreme Court nomination of Roger B. Taney',
        role: 'Appointed Chief Justice',
      }).tier,
      'constitutional',
    );
    assert.equal(
      classifyInstrumentTier({
        act: 'Slave trade before abolition of tariff',
        role: 'Signed statute',
      }).tier,
      'statutory_judicial',
    );
    assert.equal(
      classifyInstrumentTier({
        act: 'abolition of '.repeat(5_000),
        role: 'Address',
      }).tier,
      'symbolic_conduct',
    );
  });
});

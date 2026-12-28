/**
 * Unit tests for Data formatters and fixture snapshot integrity.
 */
import { formatCount, formatDataValue, formatStripValue } from '../format';
import { DATA_INDICATOR_FIXTURE_BUNDLE, getDataPageModel } from '../indicator-snapshot';

describe('formatStripValue', () => {
  it('drops the unit word for years and per_1k, keeps it for the rest', () => {
    expect(formatStripValue(74.8, 'years')).toBe('74.8');
    expect(formatStripValue(98.6, 'per_1k')).toBe('98.6');
    expect(formatStripValue(10.4, 'percent')).toBe('10.4%');
    expect(formatStripValue(59_980, 'usd')).toBe('$60k');
    expect(formatStripValue(96_710, 'usd')).toBe('$96.7k');
  });
});

describe('formatDataValue', () => {
  it('formats USD without cents', () => {
    expect(formatDataValue(44_900, 'usd')).toBe('$44,900');
  });

  it('formats percent with one decimal when needed', () => {
    expect(formatDataValue(37.1, 'percent')).toBe('37.1%');
    expect(formatDataValue(42, 'percent')).toBe('42%');
  });

  it('formats per-100k and months', () => {
    expect(formatDataValue(912, 'per_100k')).toBe('912 per 100k');
    expect(formatDataValue(60, 'months')).toBe('60 mo');
  });

  it('formats years, per-1,000, ratio, and count units', () => {
    expect(formatDataValue(74.8, 'years')).toBe('74.8 years');
    expect(formatDataValue(10.5, 'per_1k')).toBe('10.5 per 1,000');
    expect(formatDataValue(195.2, 'per_1k')).toBe('195.2 per 1,000');
    expect(formatDataValue(56.3, 'ratio')).toBe('56.3x');
    expect(formatDataValue(925_708, 'count')).toBe('925,708');
    expect(formatStripValue(925_708, 'count')).toBe('926k');
    expect(formatStripValue(71, 'count')).toBe('71');
  });
});

describe('formatCount', () => {
  it('localizes integer counts', () => {
    expect(formatCount(32)).toBe('32');
  });
});

describe('getDataPageModel', () => {
  it('serves fixture indicators and every census from 1790 to 2020', () => {
    const model = getDataPageModel();
    expect(model.census.rows.map((row) => row.year)).toEqual(
      Array.from({ length: 24 }, (_, index) => 1790 + index * 10),
    );
    expect(model.census.rows.at(-1)).toEqual({
      year: 2020,
      blackPopulation: 41_104_200,
      totalPopulation: 331_449_281,
    });
    expect(model.indicators.servedFrom).toBe('fixture');
    expect(model.indicators.wealthComparison.primary.value).toBe(36_420);
    expect(model.indicators.wealthComparison.comparison.value).toBe(332_120);
  });

  it('keeps grouped series periods and dual series ids', () => {
    const home = DATA_INDICATOR_FIXTURE_BUNDLE.nationalHomeownership;
    expect(home.points).toHaveLength(6);
    expect(home.tablePoints).toHaveLength(32);
    expect(home.series.map((s) => s.id)).toEqual(['black', 'white_nh']);
    expect(home.points[0]?.values.black).toBe(21.7);
    expect(home.points.at(-1)?.period).toBe('2025');
    expect(home.points.at(-1)?.values.black).toBe(44.7);
  });

  it('includes 2012 in presidential turnout strip and all 12 elections in View table', () => {
    const turnout = DATA_INDICATOR_FIXTURE_BUNDLE.presidentialTurnout;
    expect(turnout.points.some((p) => p.period === '2012')).toBe(true);
    expect(turnout.tablePoints).toHaveLength(12);
  });

  it('gives each health, work and vote series six points with both values', () => {
    const b = DATA_INDICATOR_FIXTURE_BUNDLE;
    const all = [
      b.lifeExpectancy,
      b.infantMortality,
      b.unemploymentRates,
      b.povertyRates,
      b.medianHouseholdIncome,
      b.presidentialTurnout,
    ];
    for (const figure of all) {
      expect(figure.points).toHaveLength(6);
      expect(figure.series).toHaveLength(2);
      for (const point of figure.points) {
        for (const s of figure.series) {
          expect(typeof point.values[s.id]).toBe('number');
        }
      }
    }
  });

  it('gives the registration figure ten states, each with both values, sorted by the before value', () => {
    const { points } = DATA_INDICATOR_FIXTURE_BUNDLE.southernRegistration;
    expect(points).toHaveLength(10);
    for (const point of points) {
      expect(typeof point.values.before).toBe('number');
      expect(typeof point.values.after).toBe('number');
    }
    const before = points.map((point) => point.values.before!);
    expect(before).toEqual([...before].sort((a, b) => a - b));
  });

  it('includes all v5 reconciled national series and frozen relational evidence exhibits', () => {
    const model = getDataPageModel();
    const b = model.indicators;
    expect(b.bundleSchemaVersion).toBe(2);
    expect(b.highSchoolCompletion.points.at(-1)?.values.black).toBe(91.3);
    expect(b.bachelorsAttainment.points.at(-1)?.values.black).toBe(29.0);
    expect(b.maternalMortality.points.at(-1)?.values.black).toBe(50.3);
    expect(b.blackFarmOperators.points.at(-1)?.values.black).toBe(41_807);
    expect(b.blackMembersOfCongress.points.at(-1)?.values.total).toBe(71);
    expect(b.hmdaDenialRates.points.at(-1)?.values.black).toBe(17.1);
    expect(b.wealthTrend.tablePoints).toHaveLength(13);
    expect(b.wealthRatioLongArc.points[0]?.values.ratio).toBe(56.3);

    const { greatMigration, cocaineSentencing } = model.exhibits;
    expect(greatMigration.schemaVersion).toBe('evidence.exhibit.v5');
    expect(greatMigration.contentHash).toMatch(/^[a-f0-9]{64}$/);
    expect(greatMigration.payload.confederateStockParadox.grewCount1910To1960).toBe(7);
    expect(greatMigration.payload.confederateStockParadox.totalConfederateStates).toBe(11);

    expect(cocaineSentencing.schemaVersion).toBe('evidence.exhibit.v5');
    expect(cocaineSentencing.contentHash).toMatch(/^[a-f0-9]{64}$/);
    expect(cocaineSentencing.payload.custodyHeadcountShares.at(-1)?.stateBlack).toBe(426_601);
    expect(
      cocaineSentencing.payload.custodyHeadcountShares.at(-1)?.stateShareOfBlackPrisonersPct,
    ).toBe(88.11);
  });
});

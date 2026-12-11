/**
 * Unit tests for Data formatters and fixture snapshot integrity.
 */
import { formatCount, formatDataValue } from '../format';
import {
  DATA_INDICATOR_FIXTURE_BUNDLE,
  getDataPageModel,
  PHASE1_COVERAGE_SUMMARY,
} from '../indicator-snapshot';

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
    expect(model.phase1.metricCount).toBe(PHASE1_COVERAGE_SUMMARY.metricCount);
  });

  it('keeps grouped series periods and dual series ids', () => {
    const home = DATA_INDICATOR_FIXTURE_BUNDLE.nationalHomeownership;
    expect(home.points).toHaveLength(6);
    expect(home.series.map((s) => s.id)).toEqual(['black', 'white_nh']);
    expect(home.points[0]?.values.black).toBe(21.3);
  });

  it('lists every Phase 1 theme used on web DataSections Themes strip', () => {
    expect(PHASE1_COVERAGE_SUMMARY.themes).toEqual(
      expect.arrayContaining(['demography', 'wealth', 'housing', 'justice']),
    );
    expect(PHASE1_COVERAGE_SUMMARY.sampleObservationCount).toBe(0);
  });
});

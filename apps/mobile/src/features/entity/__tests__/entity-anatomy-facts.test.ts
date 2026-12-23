/**
 * Entity anatomy fact builders: era resolution, where fallback, evidence grades, geo place wiring.
 */
import { normalizeEntity } from '../normalize';
import {
  buildEntityAnatomyInputs,
  buildEntityAnatomyPlace,
  entityEraFact,
} from '../entity-anatomy-facts';
import { fullEntityFixture, minimalEntityFixture } from '../testFixtures';

describe('buildEntityAnatomyInputs', () => {
  it('resolves structured era buckets before Undated', () => {
    const entity = normalizeEntity(fullEntityFixture('place'))!;
    const inputs = buildEntityAnatomyInputs(entity);
    expect(inputs.eraLabel).toBe('Reconstruction');
    // Every claim in the full fixture cites BASE_CITATION, so the record rests on one lineage
    // and cannot be grade A however its claims are graded — see `recordConfidenceTier`.
    expect(inputs.evidenceLabel).toMatch(/Partly evidenced · \d+ sources/);
    expect(inputs.whereLabel).toBe('Dunbar County, GA');
  });

  it('shows Undated when era fields are absent', () => {
    const entity = normalizeEntity(minimalEntityFixture('place'))!;
    expect(buildEntityAnatomyInputs(entity).eraLabel).toBe('Undated');
  });

  it('falls back to Place withheld when jurisdiction is unknown', () => {
    const raw = {
      ...fullEntityFixture('place'),
      jurisdictionLabel: 'Unknown',
      locationLabel: 'Historic Dunbar neighborhood',
    };
    const entity = normalizeEntity(raw)!;
    expect(buildEntityAnatomyInputs(entity).whereLabel).toBe('Historic Dunbar neighborhood');
  });

  it('does not treat United States as a place', () => {
    const raw = {
      ...fullEntityFixture('place'),
      jurisdictionLabel: 'United States',
      locationLabel: 'Historic Dunbar neighborhood',
    };
    const entity = normalizeEntity(raw)!;
    expect(buildEntityAnatomyInputs(entity).whereLabel).toBe('Historic Dunbar neighborhood');
  });

  it('names the grade and no count when there are zero claims', () => {
    const raw = { ...fullEntityFixture('place'), claims: [] };
    const entity = normalizeEntity(raw)!;
    // "Not graded", the shared vocabulary's word, replaces this module's own "Unrated" — the
    // record page and the site now read the same tier the same way. And no "· 0 sources": that
    // would be a count of something the reader can go and fail to find.
    expect(buildEntityAnatomyInputs(entity).evidenceLabel).toBe('Not graded');
  });
});

describe('buildEntityAnatomyPlace', () => {
  it('returns undefined without a public geo anchor', () => {
    const entity = normalizeEntity(minimalEntityFixture('place'))!;
    expect(buildEntityAnatomyPlace(entity)).toBeUndefined();
  });

  it('carries coordinates and precision caption when geo exists', () => {
    const entity = normalizeEntity(fullEntityFixture('place'))!;
    const place = buildEntityAnatomyPlace(entity);
    expect(place).toEqual(
      expect.objectContaining({
        lat: 33.749,
        lng: -84.388,
        precision: 'neighborhood',
      }),
    );
    expect(place?.precisionCaption).toMatch(/Location precision: Neighborhood/);
    expect(place?.precisionCaption).not.toMatch(/Showing /);
  });

  it('states area-only center pin semantics on city precision without repeating address text (P-03)', () => {
    const raw = { ...fullEntityFixture('place'), locationPrecision: 'city' };
    const entity = normalizeEntity(raw)!;
    const place = buildEntityAnatomyPlace(entity);
    expect(place?.precisionCaption).toBe(
      'Location precision: City. The center pin marks the city area, not an exact street address.',
    );
  });
});

describe('entityEraFact', () => {
  it('derives decade buckets from event windows when eraBuckets are absent', () => {
    const raw = {
      ...minimalEntityFixture('event'),
      eraBuckets: undefined,
      eventWindow: { startAt: '1871-01-01', endAt: '1871-06-01', datePrecision: 'month' },
    };
    const entity = normalizeEntity(raw)!;
    expect(entityEraFact(entity).label).toBe('1870s');
  });
});

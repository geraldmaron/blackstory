/**
 * Unit tests for Memorial catalog helpers and MEMORIAL_ENTRIES parity.
 */
import {
  filterMemorialNames,
  listMemorialNames,
  loadMemorialCatalog,
  memorialPulse,
  plainDashCopy,
} from '../catalog';

describe('memorial catalog', () => {
  it('loads all 1,681 alphabetical memorial entries with unique composite ids and zero em dashes', () => {
    const snapshot = loadMemorialCatalog();
    expect(snapshot.incompleteByDesign).toBe(true);
    expect(snapshot.names).toHaveLength(1681);

    const uniqueIds = new Set(snapshot.names.map((row) => row.id));
    expect(uniqueIds.size).toBe(1681);
    expect(JSON.stringify(snapshot)).not.toContain('\u2014');

    const names = listMemorialNames().map((row) => row.name);
    expect(names).toEqual(
      [...names].sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' })),
    );
    expect(names).toContain('Trayvon Martin');
  });

  it('preserves all 8 distinct same-name victims and archival alternate spelling notes', () => {
    const rows = listMemorialNames();
    const countsByName = new Map<string, number>();
    for (const row of rows) {
      countsByName.set(row.name, (countsByName.get(row.name) ?? 0) + 1);
    }
    const duplicatedNames = [...countsByName.entries()]
      .filter(([, count]) => count > 1)
      .map(([name]) => name)
      .sort();
    expect(duplicatedNames).toEqual([
      'Andrew Williams',
      'Calvin McDowell',
      'Christopher Davis',
      'Dan Davis',
      'George Johnson',
      'James Anderson',
      'John Lee',
      'Robert Jones',
    ]);

    const calvins = rows.filter((row) => row.name === 'Calvin McDowell');
    expect(calvins).toHaveLength(2);
    expect(calvins.map((row) => row.year).sort()).toEqual([1891, 1892]);

    const withAlternate = rows.filter((row) => Boolean(row.alternateNote));
    expect(withAlternate).toHaveLength(9);
    const delano = rows.filter((row) => /delano.*middleton/i.test(row.name));
    expect(delano).toHaveLength(1);
    expect(delano[0]?.name).toBe('Delano Herman Middleton');
    expect(delano[0]?.alternateNote).toContain('Delano Middleton');
  });

  it('links milestone entities with unique entityIds and zero known collisions', () => {
    const rows = listMemorialNames();
    const linked = rows.filter((row) => Boolean(row.entityId));
    expect(linked).toHaveLength(54);
    expect(new Set(linked.map((row) => row.entityId)).size).toBe(54);

    const trayvon = rows.find((row) => row.name === 'Trayvon Martin');
    expect(trayvon?.entityId).toBe('ent_trayvon_martin_001');
    expect(typeof trayvon?.lat).toBe('number');
    expect(memorialPulse().linkedCount).toBe(54);

    expect(rows.find((row) => row.entityId === 'ent_james_west_001')).toBeUndefined();
    expect(
      rows.find(
        (row) => row.entityId === 'ent_research_case_20260902_george-carter-usct-mount-vernon',
      ),
    ).toBeUndefined();
    expect(
      rows.find((row) => row.entityId === 'lynching_gus_roberson_clarkesville_georgia'),
    ).toBeUndefined();
  });

  it('keeps the three repo-5jxh names in their correct state: two linked to their own records, one off the roll', () => {
    const rows = listMemorialNames();

    // He is off the roll entirely: not a victim of police violence but the man who shot a
    // St. Louis sergeant twice in the head on 20 November 2016, killed the next morning firing
    // on the officers who found him. The exported seed must not bring him back.
    expect(rows.find((row) => row.name === 'George Bush III')).toBeUndefined();

    // These two are real victims and now have records of their own. The assertion is on the exact
    // id, not merely on being linked, because the failure this guards against is a link to the
    // WRONG man: before exact matching, "Charles Brown" resolved to Charles I. Brown, a 1914
    // founder of Phi Beta Sigma, and "Robert Johnson" to Robert L. Johnson, the living founder of
    // BET. A test that only asked "is it linked?" would pass on either of those.
    const expectedIds: Record<string, string> = {
      'Charles Brown': 'ent_charles_brown_1957_001',
      'Robert Johnson': 'ent_robert_johnson_1934_001',
    };
    for (const [name, entityId] of Object.entries(expectedIds)) {
      const row = rows.find((candidate) => candidate.name === name);
      expect(row).toBeDefined();
      expect(row?.entityId).toBe(entityId);
    }
  });

  it('filters by query without matching conflicting entity locationLabel and strips em dashes', () => {
    const hits = filterMemorialNames(listMemorialNames(), 'emmett');
    expect(hits.map((row) => row.name)).toEqual(['Emmett Till']);
    const fakeHit = filterMemorialNames(
      [
        {
          id: 'example|1911|shelbyville, kentucky',
          name: 'Example Person',
          year: 1911,
          placeLabel: 'Shelbyville, Kentucky',
          locationLabel: 'Baltimore, Maryland',
        },
      ],
      'baltimore',
    );
    expect(fakeHit).toHaveLength(0);
    expect(plainDashCopy('A — B')).toBe('A - B');
  });
});

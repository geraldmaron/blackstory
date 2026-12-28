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
  it('loads all 1,686 alphabetical memorial entries with unique composite ids and zero em dashes', () => {
    const snapshot = loadMemorialCatalog();
    expect(snapshot.incompleteByDesign).toBe(true);
    expect(snapshot.names).toHaveLength(1686);

    const uniqueIds = new Set(snapshot.names.map((row) => row.id));
    expect(uniqueIds.size).toBe(1686);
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
    expect(withAlternate).toHaveLength(8);
  });

  it('links milestone entities where names match and retains verified links', () => {
    const trayvon = listMemorialNames().find((row) => row.name === 'Trayvon Martin');
    expect(trayvon?.entityId).toBe('ent_trayvon_martin_001');
    expect(typeof trayvon?.lat).toBe('number');
    expect(memorialPulse().linkedCount).toBe(62);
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

  it('filters by query and strips em dashes', () => {
    const hits = filterMemorialNames(listMemorialNames(), 'emmett');
    expect(hits.map((row) => row.name)).toEqual(['Emmett Till']);
    expect(plainDashCopy('A — B')).toBe('A - B');
  });
});

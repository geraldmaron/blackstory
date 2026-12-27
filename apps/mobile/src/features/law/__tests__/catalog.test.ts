/**
 * Unit tests for Law catalog helpers and Web legal-seed parity.
 */
import {
  catalogPulse,
  filterCatalogRows,
  getLawBySlug,
  listCatalogRows,
  loadLawCatalog,
  parseLawSlug,
  plainDashCopy,
} from '../catalog';

describe('law catalog', () => {
  it('loads all 15 seeded entries including v5 federal cocaine sentencing statutes', () => {
    const snapshot = loadLawCatalog();
    expect(snapshot.entries).toHaveLength(15);
    expect(getLawBySlug('civil-rights-act-1964')?.explainer?.whatItSays).toMatch(
      /Civil Rights Act/i,
    );
    expect(getLawBySlug('anti-drug-abuse-act-1986')?.explainer?.whatItSays).toMatch(
      /100 times more severely/i,
    );
    expect(getLawBySlug('fair-sentencing-act-2010')?.explainer?.whatItSays).toMatch(/18-to-1/i);
    expect(getLawBySlug('first-step-act-2018')?.explainer?.whatItSays).toMatch(/Section 404/i);
    expect(catalogPulse(snapshot).explainerCount).toBe(15);
  });

  it('stays synced with web legal-seed corrections, deadlines, and 2026-12-10 review date', () => {
    const snapshot = loadLawCatalog();

    // Every curated explainer carries the synchronized 2026-12-10 review date and zero em dashes.
    expect(snapshot.entries.every((entry) => entry.explainer?.reviewedAt === '2026-12-10')).toBe(
      true,
    );
    expect(JSON.stringify(snapshot)).not.toContain('\u2014');

    // CRA 1964: distinguishes Title II public accommodations from Title VII employment (sex).
    const cra = getLawBySlug('civil-rights-act-1964');
    expect(cra?.explainer?.whatItSays).toMatch(
      /public accommodations based on race, color, religion, or national origin/i,
    );
    expect(cra?.explainer?.whatItSays).toMatch(/also on the basis of sex/i);
    expect(cra?.explainer?.standing).toMatch(/42 U\.S\.C\. 2000e/);
    expect(cra?.explainer?.today?.length).toBeGreaterThan(0);

    // SFFA v. Harvard: separates UNC (Equal Protection Clause) and Harvard (Title VI).
    const sffa = getLawBySlug('students-for-fair-admissions-v-harvard');
    expect(sffa?.explainer?.whatItSays).toMatch(/UNC's program violated the Equal Protection/i);
    expect(sffa?.explainer?.whatItSays).toMatch(/Harvard's violated Title VI/i);

    // VRA 1965: suspended literacy tests in covered places, nationwide 1970, permanent 1975.
    const vra = getLawBySlug('voting-rights-act-1965');
    expect(vra?.explainer?.whatItSays).toMatch(
      /suspended literacy tests in the places it covered/i,
    );
    expect(vra?.explainer?.whatItSays).toMatch(/1970/);
    expect(vra?.explainer?.whatItSays).toMatch(/1975/);

    // FHA 1968: includes disability in whatItSays and preserves HUD one-year filing deadline note.
    const fha = getLawBySlug('fair-housing-act-1968');
    expect(fha?.explainer?.whatItSays).toMatch(/disability/i);
    const fhaHud = fha?.explainer?.rightsToday[0] as
      { readonly label: string; readonly agencyUrl: string; readonly note?: string } | undefined;
    expect(fhaHud?.note).toMatch(/within one year/i);

    // Title VII EEOC regulations: preserves short 180 or 300 days filing deadline note.
    const titleVii = getLawBySlug('title-vii-cfr-part-1604');
    const eeoc = titleVii?.explainer?.rightsToday[0] as
      { readonly label: string; readonly agencyUrl: string; readonly note?: string } | undefined;
    expect(eeoc?.note).toMatch(/180 or 300 days/i);

    // Georgia SB 202: approved March 25, 2021 with six sections effective July 1, 2021.
    const sb202 = getLawBySlug('georgia-sb202-2021');
    expect(sb202?.explainer?.whatItSays).toMatch(/March 25, 2021/);
    expect(sb202?.explainer?.whatItSays).toMatch(/July 1, 2021/);

    // 14th Amendment: retains "subject to its jurisdiction" citizenship clause wording.
    const fourteenth = getLawBySlug('fourteenth-amendment');
    expect(fourteenth?.explainer?.whatItSays).toMatch(/subject to its jurisdiction/i);

    // 13th Amendment: carries updated DOJ action center reporting URL.
    const thirteenth = getLawBySlug('thirteenth-amendment');
    expect(
      thirteenth?.explainer?.rightsToday.some(
        (row) => row.agencyUrl === 'https://www.justice.gov/actioncenter/report-crime',
      ),
    ).toBe(true);
  });

  it('filters by query and kind', () => {
    const rows = listCatalogRows();
    const voting = filterCatalogRows(rows, 'voting');
    expect(voting.some((row) => /Voting Rights/i.test(row.title))).toBe(true);
    const cases = filterCatalogRows(rows, '', 'landmark-case');
    expect(cases.every((row) => row.kind === 'landmark-case')).toBe(true);
    expect(cases.length).toBeGreaterThan(0);
  });

  it('strips em dashes and validates slugs', () => {
    expect(plainDashCopy('A — B')).toBe('A - B');
    expect(parseLawSlug('Brown-v-Board-of-Education')).toBe('brown-v-board-of-education');
    expect(parseLawSlug('../evil')).toBeNull();
  });

  it('carries verified canonical entity ids with no ent_seed_* placeholders', () => {
    const cra = getLawBySlug('civil-rights-act-1964');
    expect(cra?.canonicalEntityId).toBe('ent_law_civil_rights_act_1964');
    expect(
      loadLawCatalog().entries.every((entry) => !entry.canonicalEntityId?.startsWith('ent_seed_')),
    ).toBe(true);
  });
});

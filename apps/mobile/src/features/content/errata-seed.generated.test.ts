/**
 * Integrity checks for the generated errata seed module (`errata-seed.generated.ts`).
 */
import { normalizeTypedContentPage } from './content-blocks';
import { ERRATA_BODY_SECTIONS, ERRATA_PUBLISHED_AT } from './errata-seed.generated';

describe('errata-seed.generated', () => {
  it('exports all 27 curated errata entries newest first with zero em dashes', () => {
    expect(ERRATA_PUBLISHED_AT).toBe('2026-11-08');
    expect(ERRATA_BODY_SECTIONS).toHaveLength(27);
    expect(JSON.stringify(ERRATA_BODY_SECTIONS)).not.toContain('\u2014');

    const dates = ERRATA_BODY_SECTIONS.map((section) => section.heading?.slice(0, 10) ?? '');
    expect(dates[0]).toBe(ERRATA_PUBLISHED_AT);
    expect(dates).toEqual([...dates].sort((a, b) => b.localeCompare(a)));
  });

  it('round-trips cleanly through normalizeTypedContentPage with zero skipped sections', () => {
    const result = normalizeTypedContentPage({
      slug: 'errata',
      title: 'Errata log',
      dek: 'Corrections, clarifications, updates and editor’s notes, newest first.',
      publishedAt: ERRATA_PUBLISHED_AT,
      eraLabel: '',
      placeLabel: '',
      relatedEntityIds: [],
      relatedFactIds: [],
      body: ERRATA_BODY_SECTIONS,
    });
    expect(result.page).not.toBeNull();
    expect(result.skippedSections).toBe(0);
    expect(result.blocks.length).toBeGreaterThanOrEqual(54);
  });

  it('preserves multi-record affected lists for batch clarifications', () => {
    const firstness = ERRATA_BODY_SECTIONS.find((section) =>
      section.heading?.includes('first and only claims narrowed or attributed'),
    );
    expect(firstness?.paragraphs).toHaveLength(2);
    expect(firstness?.paragraphs[1]).toMatch(/^Records updated \(20\):/);
  });
});

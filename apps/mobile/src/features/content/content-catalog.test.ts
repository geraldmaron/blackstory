/**
 * Sanity/regression test: every bundled catalog entry must round-trip cleanly through the same
 * normalizer a hostile network payload would go through — catches a malformed seed-data edit
 * before it ships (e.g. an empty paragraph, an oversized field, a missing slug).
 */
import { isLegacyPath, semanticDestinationByPath } from '@repo/public-contracts/destinations';

import { normalizeTypedContentPage } from './content-blocks';
import { CONTENT_CATALOG, findCatalogEntry, listCatalogEntries } from './content-catalog';

describe('CONTENT_CATALOG', () => {
  it('has at least one entry', () => {
    expect(CONTENT_CATALOG.length).toBeGreaterThan(0);
  });

  it('every entry has a unique (section, slug) pair', () => {
    const seen = new Set<string>();
    for (const entry of CONTENT_CATALOG) {
      const key = `${entry.section}/${entry.page.slug}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });

  it('every entry normalizes with no skipped sections and at least one renderable block', () => {
    for (const entry of CONTENT_CATALOG) {
      const result = normalizeTypedContentPage(entry.page);
      expect(result.page).not.toBeNull();
      expect(result.skippedSections).toBe(0);
      expect(result.blocks.length).toBeGreaterThan(0);
    }
  });

  it('every requiresCitation entry actually carries at least one source (adversarial: missing citation on a claim-like block)', () => {
    for (const entry of CONTENT_CATALOG) {
      if (entry.requiresCitation) {
        expect(entry.sources && entry.sources.length > 0).toBe(true);
      }
    }
  });

  it('no bundled source points at a page that does not exist on blackstory.app', () => {
    // A source's href is an outward pointer readers will actually tap. If it names the web
    // origin, the path it points at must be a real destination (or a legacy alias that still
    // resolves) — not a page that was never built.
    for (const entry of CONTENT_CATALOG) {
      for (const source of entry.sources ?? []) {
        if (!source.href || !source.href.startsWith('https://blackstory.app/')) continue;
        const path = new URL(source.href).pathname;
        const isKnownDestination = Boolean(semanticDestinationByPath(path));
        const isKnownAlias = isLegacyPath(path);
        if (!isKnownDestination && !isKnownAlias) {
          throw new Error(
            `${entry.section}/${entry.page.slug} sources ${source.href}, which is neither a destination nor a legacy alias`,
          );
        }
      }
    }
  });

  it('Terms links to the real web notice, and only as a plain outward pointer', () => {
    const terms = findCatalogEntry('terms', 'terms');
    expect(terms).toBeDefined();
    // `apps/web/src/app/terms` now exists (TermsSections.tsx), so an outward source href is no
    // longer a false pointer — it is exactly the pattern privacy/methodology/faq/support already
    // use to cite their own fuller web page. The regression test above (no bundled source points
    // at a path that isn't a real destination) covers that `/terms` actually resolves.
    expect(terms?.sources?.some((source) => source.href === 'https://blackstory.app/terms')).toBe(
      true,
    );
    const bodyText = [
      terms?.page.dek ?? '',
      ...(terms?.page.body.flatMap((section) => section.paragraphs ?? []) ?? []),
    ]
      .join(' ')
      .toLowerCase();
    // What must NOT reappear is the old failure shape: the bundled copy claiming a fuller or more
    // authoritative document exists elsewhere, beyond the plain source link above. "web app" and
    // "full terms" were the old copy's own words for that claim; a link with a real destination
    // behind it is not the same thing as a body sentence promising one.
    expect(bodyText).not.toMatch(/web app/);
    expect(bodyText).not.toMatch(/full terms/);
  });

  it('findCatalogEntry finds a known entry and returns undefined for an unknown slug', () => {
    expect(findCatalogEntry('privacy', 'privacy')).toBeDefined();
    expect(findCatalogEntry('privacy', 'not-a-real-slug')).toBeUndefined();
  });

  it('carries a bundled FAQ and Support page, each with its web source attached', () => {
    // These were the two rows in native More with no screen of their own — tapping either opened
    // Safari. The condensed catalog entry is what `/faq` and `/support` now render.
    const faq = findCatalogEntry('faq', 'faq');
    const support = findCatalogEntry('support', 'support');
    expect(faq).toBeDefined();
    expect(faq?.sources?.some((source) => source.href === 'https://blackstory.app/faq')).toBe(true);
    expect(support).toBeDefined();
    expect(
      support?.sources?.some((source) => source.href === 'https://blackstory.app/support'),
    ).toBe(true);
  });

  it('listCatalogEntries returns only entries for the requested section', () => {
    const storyEntries = listCatalogEntries('stories');
    expect(storyEntries.length).toBeGreaterThan(0);
    expect(storyEntries.every((entry) => entry.section === 'stories')).toBe(true);
    // Privacy and Terms are their own sections now. "Legal" held both, and meant product policy
    // while `/law` meant historical statute — one word for two unrelated domains.
    expect(listCatalogEntries('privacy').length).toBe(1);
    expect(listCatalogEntries('terms').length).toBe(1);
    expect(listCatalogEntries('faq').length).toBe(1);
    expect(listCatalogEntries('support').length).toBe(1);
  });

  it('uses canonical gerald@blackstory.app contact across Terms, Privacy, and Support and never leaks personal email addresses', () => {
    const serialized = JSON.stringify(CONTENT_CATALOG);
    expect(serialized).not.toMatch(/me@geralddagher\.com/);

    const terms = findCatalogEntry('terms', 'terms');
    const termsText = (terms?.page.body.flatMap((s) => s.paragraphs ?? []) ?? []).join(' ');
    expect(termsText).toContain('gerald@blackstory.app');
    expect(termsText).not.toContain('corrections@blackstory.app');

    const privacy = findCatalogEntry('privacy', 'privacy');
    const privacyText = (privacy?.page.body.flatMap((s) => s.paragraphs ?? []) ?? []).join(' ');
    expect(privacyText).toContain('Gerald Dagher');
    expect(privacyText).toContain('gerald@blackstory.app');

    const support = findCatalogEntry('support', 'support');
    const supportText = (support?.page.body.flatMap((s) => s.paragraphs ?? []) ?? []).join(' ');
    expect(supportText).toContain('gerald@blackstory.app');
  });

  it('discloses December 2026 mobile privacy posture honestly, including OS geocoders and third-party hosts', () => {
    const privacy = findCatalogEntry('privacy', 'privacy');
    expect(privacy?.page.publishedAt).toBe('2026-12-27');
    const privacyText = (privacy?.page.body.flatMap((s) => s.paragraphs ?? []) ?? []).join(' ');
    expect(privacyText).toMatch(/SecureStore/);
    expect(privacyText).toMatch(/SQLite/);
    expect(privacyText).toMatch(/When In Use/);
    expect(privacyText).toMatch(/CLGeocoder/);
    expect(privacyText).toMatch(/Google Geocoder/);
    const privacyHosts = privacyText
      .split(/[\s,;:()]+/)
      .map((token) => token.replace(/\.$/, ''));
    expect(privacyHosts).toContain('tiles.openfreemap.org');
    expect(privacyHosts).toContain('u.expo.dev');
    expect(privacyHosts).toContain('api.blackstory.app');
    expect(privacyText).toMatch(/expo-image/);
    expect(privacyText).toMatch(/automated screen/i);
  });

  it('teaches canonical Grade A/B/C/Not graded scale, abuse screening, chapter verification, and 1-appeal rule in FAQ', () => {
    const faq = findCatalogEntry('faq', 'faq');
    const faqText = (faq?.page.body.flatMap((s) => s.paragraphs ?? []) ?? []).join(' ');
    expect(faqText).toContain('Grade A');
    expect(faqText).toContain('Grade B');
    expect(faqText).toContain('Grade C');
    expect(faqText).toContain('Not graded');
    expect(faqText).not.toMatch(/Established:/);
    expect(faqText).not.toMatch(/Corroborated:/);
    expect(faqText).toMatch(/automated screen/i);
    expect(faqText).toMatch(/two editorial reviews/i);
    expect(faqText).toMatch(/one appeal/i);
  });
});

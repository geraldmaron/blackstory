/**
 * Site footer markup contracts: two rows, lockup artwork, four-pillar aligned columns.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PRODUCT_NAME } from '@repo/config';
import { SiteFooter } from './SiteFooter';

void React;

describe('SiteFooter', () => {
  it('renders two rows: lockup, one sentence and aligned four-pillar link columns; then fine print', () => {
    const html = renderToStaticMarkup(<SiteFooter />);
    assert.match(html, /class="ds-shell-footer"/);
    // The lockup artwork, not the name typed as display text.
    assert.match(html, /class="ds-shell-footer__brand ds-shell-wordmark"/);
    assert.match(html, /ds-shell-wordmark__img--theme-light/);
    assert.match(html, /ds-shell-wordmark__img--theme-dark/);
    assert.match(html, new RegExp(`aria-label="${PRODUCT_NAME}, home"`));
    assert.match(html, /AI helps with the research, drafting and checking here/);
    // "How a record gets in" is an anchor on Methodology, not a page of its own: not in the footer.
    assert.doesNotMatch(html, /how-a-record-gets-in|How a record gets in/);
    assert.match(html, /aria-label="Footer"/);
    const titles = [...html.matchAll(/class="ds-shell-footer__column-title"[^>]*>([^<]*)</g)].map(
      (match) => match[1],
    );
    assert.deepEqual(titles, ['Explore &amp; Reference', 'Data &amp; Read', 'About', 'Take part']);
    for (const href of [
      '/archive',
      '/archive#map',
      '/near',
      '/law',
      '/books',
      '/data',
      '/presidents',
      '/lives',
      '/stories',
      '/memorial',
      '/about',
      '/faq',
      '/methodology',
      '/sources',
      '/errata',
      '/submit',
      '/corrections',
      '/support',
    ]) {
      assert.ok(html.includes(`href="${href}"`), `${href} missing`);
    }
    assert.match(html, />All records</);
    assert.match(html, />Atlas map</);
    assert.match(html, />Near me</);
    assert.match(html, />Data &amp; indicators</);
    assert.match(html, />Read</);
    assert.match(html, />Submit a lead</);
    assert.match(html, />Report an error</);
    assert.doesNotMatch(html, /href="\/(?:explore|records|collections)"/);
    assert.match(html, new RegExp(`© \\d{4} ${PRODUCT_NAME}<`));
    assert.match(html, /aria-label="Policies"/);
    assert.match(html, />Privacy</);
    assert.match(html, />Terms</);
    assert.match(html, /Built by/);
    // Banned books is a shipped reading room and belongs in the footer; `/banned-books` is a
    // path that has never existed and must never be linked.
    assert.match(html, />Banned books</);
    assert.doesNotMatch(html, /\/banned-books|\/journey/);
    assert.doesNotMatch(html, /href="\/chapters"|href="\/library"|href="\/history"/);
    // Every destination link except Memorial (quiet text entry per P-01) carries its catalog glyph
    // beside the word, decorative only; the legal row stays plain. No tagline, no mono caps.
    const nav = html.slice(
      html.indexOf('aria-label="Footer"'),
      html.indexOf('aria-label="Policies"'),
    );
    const links = nav.match(/<a /g)?.length ?? 0;
    const glyphs = nav.match(/<svg[^>]*aria-hidden="true"/g)?.length ?? 0;
    assert.ok(links > 0 && glyphs === links - 1, `${glyphs} glyphs for ${links} footer links`);
    assert.doesNotMatch(html.slice(html.indexOf('aria-label="Policies"')), /<svg/);
    assert.doesNotMatch(html, /People\. Places\. Evidence\. Context\./);
    assert.doesNotMatch(html, /ds-mono/);
    assert.doesNotMatch(html, /—/);
  });

  it('offers a staff sign-in handoff to the in-app admin console', () => {
    const html = renderToStaticMarkup(<SiteFooter />);
    assert.match(html, /href="\/admin\/login"/);
    assert.match(html, />Staff sign-in</);
    assert.match(html, /rel="nofollow"/);
  });
});

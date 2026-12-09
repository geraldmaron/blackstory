import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { MIN_TARGET_PX, RULE_ONLY_ROUTES, VISUAL_ROUTES } from './routes.ts';
import { collectErrors, openStable } from './page.ts';

/**
 * Rendered-page rules, run in every viewport/theme project:
 *   hard   no horizontal overflow; exactly the SEO head (title, canonical, og:title);
 *          at most one <h1>; images, tables and figures stay inside the sheet they sit on;
 *          no heading, text, link, control or image past the screen edge.
 *   ratchet  count of targets whose hit area is under 44px on touch, 24px under a mouse (inline
 *          prose links excepted, per
 *          docs/ui/experience-standard.md) per route+project may not rise above
 *          src/visual/rules-baseline.json. Update with VISUAL_UPDATE=1 after paying debt down.
 */
const BASELINE_PATH = join(dirname(fileURLToPath(import.meta.url)), 'rules-baseline.json');
const update = process.env.VISUAL_UPDATE === '1';
const baseline: Record<string, number> = existsSync(BASELINE_PATH)
  ? JSON.parse(readFileSync(BASELINE_PATH, 'utf8'))
  : {};
const measured: Record<string, number> = {};

for (const route of [...VISUAL_ROUTES, ...RULE_ONLY_ROUTES]) {
  test(`rules ${route.name}`, async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await openStable(page, testInfo, route.path);

    const facts = await page.evaluate((touchMin) => {
      // 44px where a finger does the pointing; the 24px floor of WCAG 2.5.8 under a mouse.
      const min = window.matchMedia('(pointer: coarse)').matches ? touchMin : 24;
      const rendered = (el: Element) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none';
      };
      // docs/ui/experience-standard.md section 5: a target a finger can hit is 44px; a link inside
      // a sentence is the WCAG 2.5.8 exception. Measured as the real hit area, 21px each way from
      // the center, so a compact control with a padded hit area passes and one whose padding a
      // neighbor covers does not.
      const small = [
        ...document.querySelectorAll<HTMLElement>(
          'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=tab]',
        ),
      ]
        .filter(rendered)
        .filter((el) => {
          const box = el.getBoundingClientRect();
          if (box.width >= min && box.height >= min) return false;
          const style = getComputedStyle(el);
          if (style.pointerEvents === 'none') return false;
          if (
            style.display === 'inline' &&
            el.closest('p, li, dd, figcaption, blockquote, td, cite, small')
          )
            return false;
          el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
          const r = el.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const hit = (x: number, y: number) => {
            const at = document.elementFromPoint(x, y);
            return (
              !!at &&
              (at === el ||
                el.contains(at) ||
                (at instanceof HTMLLabelElement && at.control === el))
            );
          };
          if (!hit(cx, cy)) return false; // covered at its own center: not a live target here
          const reach = min / 2 - 1;
          const wide = r.width >= min || (hit(cx - reach, cy) && hit(cx + reach, cy));
          const tall = r.height >= min || (hit(cx, cy - reach) && hit(cx, cy + reach));
          return !(wide && tall);
        })
        .map((el) => {
          const r = el.getBoundingClientRect();
          return `${el.tagName.toLowerCase()}.${el.className} ${Math.round(r.width)}x${Math.round(r.height)}`.slice(
            0,
            90,
          );
        });
      window.scrollTo(0, 0);
      // The page clips sideways overflow, so `overflow` below cannot see content that leaves its
      // sheet. A chapter photo once ran 47px past the paper at every desktop width.
      const spill = [...document.querySelectorAll('.ds-sheet')].flatMap((sheet) => {
        const edge = sheet.getBoundingClientRect();
        return [...sheet.querySelectorAll('img, video, table, pre, figure')]
          .filter(rendered)
          .filter((el) => {
            // A scroller or a cropping frame between the element and the sheet holds its overflow.
            for (let p = el.parentElement; p && p !== sheet; p = p.parentElement) {
              if (getComputedStyle(p).overflowX !== 'visible') return false;
            }
            const r = el.getBoundingClientRect();
            return r.left < edge.left - 1 || r.right > edge.right + 1;
          })
          .map((el) => `${el.tagName.toLowerCase()}.${el.className}`.slice(0, 80));
      });
      // The same clip hides a column pushed past the screen edge: the phone Stories lead cover
      // once kept its desktop columns and its title sat wholly off screen with zero `overflow`.
      const offscreen = [
        ...document.querySelectorAll<HTMLElement>('h1,h2,h3,h4,p,li,a[href],button,img,table'),
      ]
        .filter(rendered)
        .filter((el) => {
          const r = el.getBoundingClientRect();
          if (r.right <= window.innerWidth + 1 && r.left >= -1) return false;
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
            const s = getComputedStyle(p);
            // A scroller or cropping frame owns its overflow; fixed chrome is not page layout.
            if (s.overflowX !== 'visible' || s.position === 'fixed') return false;
          }
          return getComputedStyle(el).position !== 'fixed';
        })
        .map((el) => `${el.tagName.toLowerCase()}.${el.className}`.slice(0, 80));
      return {
        spill,
        offscreen: [...new Set(offscreen)],
        overflow: document.documentElement.scrollWidth - window.innerWidth,
        // Headings a reader can reach. The map page keeps the home journey mounted under
        // `visibility: hidden` for the morph back to it; that heading is outside the
        // accessibility tree and is not a second <h1>.
        h1: [...document.querySelectorAll('h1')].filter(
          (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden',
        ).length,
        title: document.title,
        canonical: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ?? '',
        ogTitle:
          document.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.content ?? '',
        canonicalCount: document.querySelectorAll('link[rel="canonical"]').length,
        titleCount: document.querySelectorAll('head > title').length,
        small,
      };
    }, MIN_TARGET_PX);

    expect(facts.overflow, 'horizontal overflow (px)').toBeLessThanOrEqual(0);
    expect(facts.spill, 'images, tables or figures outside their sheet').toEqual([]);
    expect(facts.offscreen, 'content past the screen edge').toEqual([]);
    expect(facts.title, 'document title').not.toBe('');
    expect(facts.canonical, 'canonical href').toMatch(/^https?:\/\//);
    expect(facts.canonicalCount, 'canonical count').toBe(1);
    expect(facts.titleCount, 'title count').toBe(1);
    expect(facts.ogTitle, 'og:title content').not.toBe('');
    expect(errors, 'uncaught page or console errors').toEqual([]);
    expect(facts.h1, 'h1 count').toBeLessThanOrEqual(1);

    const key = `${testInfo.project.name}:${route.name}`;
    measured[key] = facts.small.length;
    if (!update) {
      const allowed = baseline[key];
      expect(allowed, `no baseline for ${key}; run with VISUAL_UPDATE=1`).toBeDefined();
      expect(
        facts.small.length,
        `targets under ${MIN_TARGET_PX}px: ${facts.small.join(', ')}`,
      ).toBeLessThanOrEqual(allowed ?? 0);
    }
  });
}

test.afterAll(() => {
  if (update) {
    const merged = { ...baseline, ...measured };
    const sorted = Object.fromEntries(
      Object.entries(merged).sort(([a], [b]) => a.localeCompare(b)),
    );
    writeFileSync(BASELINE_PATH, `${JSON.stringify(sorted, null, 2)}\n`);
  }
});

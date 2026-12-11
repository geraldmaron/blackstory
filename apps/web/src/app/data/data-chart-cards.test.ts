/**
 * The figure contract on `/data`: every chart is a registry figure rendered by `Figure`, which
 * carries, in order, the finding as its heading, what is plotted, the view switch, the drawing in
 * an exhibit frame, and a receipt holding the sources, Cite and the limits, always visible.
 * Asserted against the source so a figure silently dropping one of them fails here rather than in
 * review.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { FIGURE_IDS } from '../../components/data/figures/figure-ids';
import {
  DATA_FIGURE_GROUPS,
  DATA_HUB_STAND_INS,
  DATA_LEGACY_ANCHORS,
  hubAnchors,
} from './data-copy';

const here = dirname(fileURLToPath(import.meta.url));
const sectionsSource = readFileSync(join(here, 'DataSections.tsx'), 'utf8');
const dataDir = join(here, '..', '..', 'components', 'data');
const bodySource = readFileSync(join(dataDir, 'figures', 'FigureBody.tsx'), 'utf8');
const chartsCss = readFileSync(join(dataDir, 'data-charts.css'), 'utf8');
const figureCss = readFileSync(join(dataDir, 'figures', 'figure.css'), 'utf8');
const pageCss = readFileSync(join(here, 'data-page.css'), 'utf8');

test('every registry figure is on the page once or has a stand-in there', () => {
  // Which figures the hub draws is an owner decision. 2026-12-10: a pair of numbers is drawn once
  // and no single-county series stands on the national page, so six figures left the hub. They
  // keep their ids, their own pages and their record embeds.
  const placed: readonly string[] = Object.values(DATA_FIGURE_GROUPS).flat();
  const moved = Object.keys(DATA_HUB_STAND_INS);
  assert.equal(FIGURE_IDS.length, 31);
  assert.deepEqual([...placed, ...moved].sort(), [...FIGURE_IDS].sort());
  assert.equal(new Set(placed).size, placed.length);
  for (const standIn of Object.values(DATA_HUB_STAND_INS)) assert.ok(placed.includes(standIn));
  for (const id of ['D-10', 'D-13']) assert.ok(moved.includes(id), `${id} is one county's series`);
  // The page draws nothing of its own: one `Figure` call renders every id.
  assert.equal((sectionsSource.match(/<Figure\b/g) ?? []).length, 1);
  assert.doesNotMatch(sectionsSource, /Chart\b|DataChartFrame|FigureFoot/);
});

test('an address a figure had before it had an id still lands on it', () => {
  // `lib/lives/world-beat-fixtures.ts` publishes `/data#justice-imprisonment`.
  assert.equal(DATA_LEGACY_ANCHORS['D-15'], 'justice-imprisonment');
  const kept = Object.values(DATA_LEGACY_ANCHORS);
  assert.equal(kept.length, 14);
  assert.equal(new Set(kept).size, 14);
  assert.match(
    sectionsSource,
    /hubAnchors\(id\)\.map\(\(anchor\) => \(\s*<span key=\{anchor\} id=\{anchor\}/,
  );
  // D-15 left the hub; its addresses land on the figure that states the same two rates.
  assert.deepEqual(hubAnchors('D-14'), ['justice-ratio-sight', 'D-15', 'justice-imprisonment']);
  // Every address a figure ever had is on the page exactly once.
  const all = Object.values(DATA_FIGURE_GROUPS)
    .flat()
    .flatMap((id) => hubAnchors(id));
  assert.equal(new Set(all).size, all.length);
  for (const anchor of [...kept, ...Object.keys(DATA_HUB_STAND_INS)])
    assert.ok(all.includes(anchor));
});

test('the figure renders the anatomy in order: finding, plotted line, switch, drawing, receipt', () => {
  const body = bodySource.slice(bodySource.lastIndexOf('return ('));
  assert.match(bodySource, /<strong>Limits\.<\/strong> \{data\.limits\}/);
  const order = [
    'ds-figure__title',
    'ds-figure__subtitle',
    '<Segmented',
    '<ExhibitFrame',
    '<Receipt',
    'ds-figure__object',
  ];
  let cursor = -1;
  for (const marker of order) {
    const at = body.indexOf(marker);
    assert.ok(at > cursor, `"${marker}" is out of order in the figure`);
    cursor = at;
  }
  // The finding is a real heading, so the page outline lists every figure.
  assert.match(bodySource, /<Heading id=\{`\$\{id\}-finding`\} className="ds-figure__title">/);
  // The figure brings its own stylesheets, so no consumer can render one unstyled.
  assert.match(bodySource, /import '\.\.\/data-charts\.css';/);
  assert.match(bodySource, /import '\.\/figure\.css';/);
});

test('sources and limits are always visible, and the old frame is gone', () => {
  // Nothing in the receipt is behind a disclosure, and the body holds no state.
  assert.doesNotMatch(bodySource, /aria-expanded|\shidden=|useState|'use client'/);
  for (const file of ['DataChartFrame.tsx', 'FigureFoot.tsx']) {
    assert.ok(!existsSync(join(dataDir, file)), `${file} was retired in phase 6b`);
  }
  assert.doesNotMatch(chartsCss + figureCss + pageCss, /ds-datafig/);
});

// A 1,200px table opened at 375px widened the whole figure past the viewport, and the shell's
// overflow clip hid the overflow instead of letting it scroll. Two halves keep it fixed: the figure
// track cannot grow to the table's min-content, and the table's scroller is reachable by keyboard.
test('a numbers table scrolls inside the figure instead of widening it', () => {
  const figureRule = figureCss.match(/\.ds-figure \{[^}]*\}/)?.[0] ?? '';
  assert.match(figureRule, /grid-template-columns:\s*minmax\(0,\s*1fr\)/);
  assert.match(chartsCss, /\.ds-figure__numbers \{[^}]*overflow-x:\s*auto/);
  const scroller = bodySource.slice(bodySource.indexOf('className="ds-figure__numbers"'));
  assert.match(scroller, /role="region"/);
  assert.match(scroller, /aria-label=\{`Numbers for figure \$\{id\}`\}/);
  assert.match(scroller, /tabIndex=\{0\}/);
});

test('copper is not a series color in any figure', () => {
  const seriesRules = chartsCss
    .split('}')
    .filter((rule) =>
      /\.ds-fig-bar|\.ds-lines__|\.ds-dot|\.ds-hbar__fill|\.ds-ratio__unit-mark/.test(rule),
    );
  for (const rule of seriesRules) assert.doesNotMatch(rule, /accent/);
});

test('no section is a color band and the page styles read night tokens, not paper ones', () => {
  assert.doesNotMatch(sectionsSource, /DisplayNumeral|BandArt|data-ground/);
  assert.doesNotMatch(pageCss, /ds-data-band|text-display/);
  assert.doesNotMatch(pageCss, /var\(--ds-(ink|ink-muted|canvas|surface[a-z-]*)\)/);
  assert.doesNotMatch(pageCss, /#[0-9a-f]{3,8}\b/i);
  for (const rule of chartsCss
    .split('}')
    .filter((rule) => /ds-ratio__value|ds-delta__value/.test(rule))) {
    assert.doesNotMatch(rule, /font-display|text-display|text-headline|text-title/);
  }
});

test("figure charts read the timeline's bar colors, hairlines and mono labels on ink", () => {
  assert.match(pageCss, /--fig-hi:\s*var\(--ds-night-ember\)/);
  assert.match(pageCss, /--fig-mid:\s*var\(--ds-night-sand\)/);
  assert.match(pageCss, /--fig-lo:\s*var\(--ds-night-light\)/);
  assert.match(pageCss, /--fig-grid:\s*var\(--night-line\)/);
  assert.match(pageCss, /\.ds-end-label[\s\S]*?font-family:\s*var\(--ds-font-mono\)/);
});

test('each section states its as-of date once, in its head, and only a stored build date', () => {
  assert.match(
    sectionsSource,
    /<Section id="counted" meta=\{`Census counts through \$\{populationThrough\}`\}>/,
  );
  assert.match(
    sectionsSource,
    /indicatorsAsOf \? \{ meta: `Indicators as of \$\{indicatorsAsOf\}` \} : \{\}/,
  );
  assert.doesNotMatch(sectionsSource, /notes=/);
  // The time rows were read is not a version of the data and is never printed as one.
  const loader = readFileSync(join(here, 'load-data-page-model.ts'), 'utf8');
  assert.match(
    loader,
    /indicators\.builtAt \? \{ indicatorsAsOf: formatAsOf\(indicators\.builtAt\) \} : \{\}/,
  );
  assert.doesNotMatch(loader, /indicators\.generatedAt/);
  const indicators = readFileSync(join(dataDir, 'figures', 'indicators.tsx'), 'utf8');
  assert.doesNotMatch(indicators, /bundle\.generatedAt/);
});

test('the page ends on its figures, with no off-ramp card and no fabricated Explore handoff', () => {
  const pageSource = readFileSync(join(here, 'page.tsx'), 'utf8');
  assert.doesNotMatch(pageSource, /WalkOffRamp|DocumentColophon/);
  assert.doesNotMatch(pageSource, /href: '\/records'/);
  assert.doesNotMatch(pageSource, /\/explore/);
  assert.doesNotMatch(sectionsSource, /id="composition"/);
});

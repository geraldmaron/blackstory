/**
 * Record and story mastheads: a photograph is never cropped or pushed aside to make room for type. Wide screens used to write the type over the photo and push a photo shown
 * whole to the right edge (`object-position: 88% center`), which left it off-centre beside an
 * empty dark field with the lede running across it.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const recordCss = read('../../record-page.css');
const articleCss = read('../../../components/story/story.css');
const commandBarCss = read('../../../components/shell/command-bar.css');

test('no masthead pushes a photo off-centre to make room for type', () => {
  assert.doesNotMatch(recordCss + articleCss, /object-position:\s*88%/);
});

test('a record photo is shown whole in the rail, never cropped behind type', () => {
  assert.match(recordCss, /\.ds-recpage__photo-img \{[^}]*object-fit:\s*contain/s);
  assert.doesNotMatch(recordCss, /ds-record-mast/);
});

test('a story hero is the whole picture under the headline: no blurred fill, scrim or text shadow', () => {
  assert.match(articleCss, /\.ds-story-mast > \.ds-story-mast__hero \{[^}]*grid-column:\s*wide/s);
  assert.doesNotMatch(articleCss, /ds-fit-photo__backdrop|text-shadow|backdrop-filter/);
});

test('the phone header shows the lockup artwork, sized down, never hidden', () => {
  const phone = commandBarCss.slice(commandBarCss.indexOf('@media (max-width: 47.9375rem)'));
  assert.match(phone, /\.ds-bar__brand \{\s*--ds-lockup-size:\s*3\.5rem/);
  assert.doesNotMatch(commandBarCss, /ds-shell-wordmark__img[^{]*\{\s*display:\s*none/);
});

test('a photograph leads the side column, and the night stage is the only map', () => {
  const page = read('./EntityRecordPage.tsx');
  const pattern = read('../../../components/patterns/RecordPage.tsx');
  assert.doesNotMatch(page + pattern, /<RecordMap|ExhibitFrame|mapExhibit/);
  assert.match(pattern, /<NightHold light=\{held\} \/>/);
  // A quiet record is held quiet whatever the feed said about its light.
  assert.match(pattern, /quiet: quiet \|\| light\.quiet/);
  // The retired looks are gone with their last caller.
  for (const source of [page, pattern, recordCss]) {
    assert.doesNotMatch(
      source,
      /RecordGround|plateMap|data-grounded|ds-recpage__(plate|wash|mast)/,
    );
    assert.doesNotMatch(source, /\bplate\b/);
  }
  assert.doesNotMatch(recordCss, /ds-recpage\[data-ground\]|counter\(beat|ds-plate/);
});

test('the side column stands beside the reading on a desktop and dissolves into one column below it', () => {
  const pattern = read('../../../components/patterns/RecordPage.tsx');
  // Summary, then what stands beside it (photograph, nearby, the way out), then the body.
  assert.match(
    pattern,
    /ds-recpage__intro[\s\S]*<div className="ds-recpage__side">[\s\S]*ds-recpage__lead[\s\S]*<RecordNearby[\s\S]*ds-recpage__more[\s\S]*<div className="ds-recpage__body">/,
  );
  assert.match(
    recordCss,
    /\.ds-recpage__grid \{[^}]*display: grid;[^}]*'intro side'\s*'body side';/s,
  );
  // One column: summary, photograph, the reading, then nearby and the way out.
  const narrow = recordCss.slice(recordCss.indexOf('@media (max-width: 63.9375rem)'));
  assert.match(narrow, /\.ds-recpage__side \{[^}]*display: contents/s);
  const order = (selector: string) =>
    Number(new RegExp(`${selector}[^{]*\\{[^}]*order: (\\d+)`, 's').exec(narrow)?.[1]);
  const sequence = [
    order('\\.ds-recpage__intro'),
    order('\\.ds-recpage__lead'),
    order('\\.ds-recpage__body'),
    order('\\.ds-recpage__near'),
  ];
  assert.ok(sequence.every(Number.isFinite), String(sequence));
  assert.deepEqual(
    sequence,
    [...sequence].sort((a, b) => a - b),
  );
});

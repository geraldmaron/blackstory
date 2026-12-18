/**
 * Clean-slate Dossier & Monograph layout contracts (`ui.css`, `RecordPage.tsx`, `StoryDetail.tsx`).
 * Replaces legacy CSS-scraping assertions on `record-page.css` and `story.css`.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const read = (path: string) => readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
const uiCss = read('../../../styles/ui.css');
const recordPage = read('../../../components/patterns/RecordPage.tsx');
const storyDetail = read('../../../components/story/StoryDetail.tsx');
const storyReader = read('../../../components/story/StoryReaderArticle.tsx');

test('RecordPage uses the clean-slate Exhibition Bento Dossier and Archive Paper Reading Folio', () => {
  const codeOnly = recordPage.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(codeOnly, /record-page\.css|NightHold|ds-night-doc__top|ds-recpage__grid/);
  assert.match(codeOnly, /bs-dossier-obsidian/);
  assert.match(codeOnly, /bs-folio/);
  assert.match(codeOnly, /<DossierMapBento /);
  assert.doesNotMatch(codeOnly, /<dl\b/, 'no <dl> metadata wall on dossier');
});

test('StoryDetail uses the clean-slate Obsidian Opener and Archive Paper Reading Folio', () => {
  const combinedCode = `${storyDetail}\n${storyReader}`.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.doesNotMatch(combinedCode, /story\.css|PageFrame/);
  assert.match(combinedCode, /bs-opener/);
  assert.match(combinedCode, /bs-folio/);
  assert.match(combinedCode, /PresidentialProfileVectors/);
});

test('ui.css enforces flat matte surfaces with zero backdrop-filter blur', () => {
  assert.doesNotMatch(uiCss, /backdrop-filter:\s*blur\(/);
  assert.match(uiCss, /\.bs-bento \{/);
  assert.match(uiCss, /\.bs-folio \{/);
  assert.match(uiCss, /\.bs-memorial \{/);
});

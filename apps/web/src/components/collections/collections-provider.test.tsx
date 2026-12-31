import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CollectionsDrawer } from '../patterns/CollectionsDrawer';
import { EMPTY_COLLECTION } from '../../lib/collections/store';
import { CollectionsProvider, SaveRecordButton } from './CollectionsProvider';

void React;

const here = dirname(fileURLToPath(import.meta.url));
const drawerSource = readFileSync(join(here, '../patterns/CollectionsDrawer.tsx'), 'utf8');
const drawerCss = readFileSync(join(here, '../patterns/collections-drawer.css'), 'utf8');
const toastCss = readFileSync(join(here, '../patterns/toast.css'), 'utf8');

test('CollectionsProvider renders children during SSR and mounts SaveRecordButton safely', () => {
  const html = renderToStaticMarkup(
    <CollectionsProvider>
      <SaveRecordButton
        record={{
          id: 'ent_test',
          name: 'Test Record',
          kind: 'place',
          place: 'Washington, D.C.',
          era: '1900s',
          grade: null,
          href: '/place/test-record',
        }}
      />
    </CollectionsProvider>,
  );
  assert.match(html, /aria-pressed="false"/);
  assert.match(html, /Save Test Record on this device/);
  assert.doesNotMatch(html, /role="dialog"/);
});

test('CollectionsDrawer empty state accurately describes local saving without em dashes', () => {
  const html = renderToStaticMarkup(
    <CollectionsDrawer
      open
      onClose={() => {}}
      collection={EMPTY_COLLECTION}
      undoClearedCount={2}
      onUndoClear={() => {}}
    />,
  );
  assert.match(html, /Choose Save on any record page to keep it on this device/);
  assert.match(html, /No account required\./);
  assert.match(html, /Cleared 2 saved records\./);
  assert.match(html, />Undo<\/button>/);
  assert.doesNotMatch(html, /results rail|<kbd|—/);
});

test('CollectionsDrawer preserves strict aria-modal trapping, wrapping names, and flat-matte contrast', () => {
  assert.match(drawerSource, /useFocusTrap\(dialogRef, open, \{ overlayRef \}\)/);
  assert.doesNotMatch(drawerSource, /inertExempt/);
  assert.match(drawerCss, /z-index:\s*900;/);
  assert.match(drawerCss, /:focus-visible/);
  assert.match(drawerCss, /overflow-wrap:\s*anywhere;/);
  assert.match(drawerCss, /\.ds-saved__action--quiet\s*\{[^}]*background:\s*transparent;/s);
  assert.match(toastCss, /z-index:\s*920;/);
  assert.doesNotMatch(toastCss, /box-shadow:|ds-shadow-float|--ds-accent-muted/);
  assert.doesNotMatch(drawerCss, /box-shadow:|backdrop-filter:/);
});

test('CollectionsDrawer renders MLA, APA, and Chicago bibliography selector for saved records', () => {
  const html = renderToStaticMarkup(
    <CollectionsDrawer
      open
      onClose={() => {}}
      collection={{
        version: 1,
        records: [
          {
            id: 'ent_dunbar_school_001',
            name: 'Paul Laurence Dunbar High School',
            kind: 'school',
            place: 'Washington, D.C.',
            era: '1870s',
            grade: null,
            href: '/place/paul-laurence-dunbar-high-school',
            savedAt: '2026-12-31T00:00:00.000Z',
          },
        ],
      }}
      citationStyle="Chicago"
      onChangeCitationStyle={() => {}}
      onCopyCitations={() => {}}
    />,
  );
  assert.match(html, /aria-label="Bibliography citation style"/);
  assert.match(html, /Copy Chicago bibliography/);
  assert.match(html, />MLA<\/button>/);
  assert.match(html, />APA<\/button>/);
  assert.match(html, />Chicago<\/button>/);
});

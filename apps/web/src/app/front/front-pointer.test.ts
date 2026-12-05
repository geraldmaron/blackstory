/**
 * Once the front page's map is live, each light opens its record, so every window-sized layer
 * over the map must pass the pointer through. The shade is one: a later rule handing the pointer
 * back to the retelling's direct children caught it, and no pin on the front page answered a click.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const css = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'front.css'), 'utf8');

test('the live retelling hands the pointer back to its children but not to the shade', () => {
  const restore = /\.ds-retelling\[data-plate='live'\]\s*>\s*:not\(([^)]*)\)/.exec(css);
  assert.ok(restore, 'front.css no longer restores the pointer to the retelling children');
  assert.match(restore[1]!, /\.ds-retelling__shade/);
});

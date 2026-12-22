import assert from 'node:assert/strict';
import test from 'node:test';
import { remindToRepublishCatalogArtifacts } from './catalog-republish-reminder.ts';

function captureConsoleLog(fn: () => void): readonly string[] {
  const lines: string[] = [];
  const original = console.log;
  console.log = (...args: unknown[]) => {
    lines.push(args.map(String).join(' '));
  };
  try {
    fn();
  } finally {
    console.log = original;
  }
  return lines;
}

test('remindToRepublishCatalogArtifacts prints the workflow dispatch when rows changed', () => {
  const lines = captureConsoleLog(() => remindToRepublishCatalogArtifacts(42));
  assert.ok(
    lines.some((line) =>
      line.includes(
        'gh workflow run publish-release-catalog-artifacts.yml --ref main -f force=true',
      ),
    ),
    'prints the forced dispatch',
  );
  assert.ok(lines.some((line) => line.includes('STALE')));
});

test('remindToRepublishCatalogArtifacts never offers a local run', () => {
  // Production reads the artifact from R2. A local run without R2 credentials uploads to Supabase
  // Storage and marks the shared watermark clean, so readers keep the old records.
  const lines = captureConsoleLog(() => remindToRepublishCatalogArtifacts(42));
  assert.ok(!lines.some((line) => line.includes('--import tsx')), 'prints no local command');
  assert.ok(lines.some((line) => line.includes('Do NOT run publish-release-catalog-artifacts.ts')));
});

test('remindToRepublishCatalogArtifacts prints nothing when nothing changed', () => {
  const lines = captureConsoleLog(() => remindToRepublishCatalogArtifacts(0));
  assert.deepEqual(lines, []);
});

test('remindToRepublishCatalogArtifacts prints nothing for a negative count (defensive)', () => {
  const lines = captureConsoleLog(() => remindToRepublishCatalogArtifacts(-1));
  assert.deepEqual(lines, []);
});

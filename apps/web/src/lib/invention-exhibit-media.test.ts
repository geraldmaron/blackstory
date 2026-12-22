import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { INVENTION_EXHIBITS } from '@repo/public-contracts/schematic-exhibits';
import { EXHIBIT_MEDIA, EXHIBIT_MEDIA_BASE } from './exhibit-media';
import { INVENTION_MEDIA } from './invention-exhibit-media';

test('every invention schematic has its three stills and a clip path that matches the source', () => {
  assert.deepEqual(
    INVENTION_EXHIBITS.map(({ id }) => id).sort(),
    Object.keys(INVENTION_MEDIA).sort(),
  );
  const records = INVENTION_EXHIBITS.flatMap(({ entityIds }) => entityIds);
  assert.equal(new Set(records).size, records.length, 'one schematic per record');
  for (const { id, steps, posterStepId, videoFile } of INVENTION_EXHIBITS) {
    assert.equal(steps.length, 3, id);
    for (const step of steps) {
      assert.ok(EXHIBIT_MEDIA.has(`${EXHIBIT_MEDIA_BASE[id]}/${step.id}.webp`), `${id}/${step.id}`);
    }
    assert.ok(
      steps.some((step) => step.id === posterStepId),
      `${id} poster`,
    );
    const clip = readFileSync(
      new URL(`../../../../docs/ui/prototypes/${id}/${videoFile}`, import.meta.url),
    );
    const digest = createHash('sha256').update(videoFile!).update(clip).digest('hex').slice(0, 12);
    assert.equal(INVENTION_MEDIA[id]!.video, `${id}-${digest}/${videoFile}`);
  }
});

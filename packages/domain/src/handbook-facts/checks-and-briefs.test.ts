import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ARGUMENT_STANCE_META,
  DISCUSSION_BRIEFS,
  PLACE_CHECKS,
  RECORD_CHECKS,
  RECORD_CHECK_TOPICS,
  VERDICT_LANE_META,
} from './checks-and-briefs.js';

test('record checks, place checks, and discussion briefs cover all stances, lanes, and topics with zero em dashes', () => {
  const configuredTopics = RECORD_CHECK_TOPICS.filter((t) => t.id !== 'all').map((t) => t.id);

  const placeIds = new Set<string>();
  for (const item of PLACE_CHECKS) {
    assert.ok(item.id, 'place check id required');
    assert.ok(!placeIds.has(item.id), `duplicate place check id: ${item.id}`);
    placeIds.add(item.id);
    assert.ok(item.source.length > 5, `source required on ${item.id}`);
    assert.ok(item.choices.includes(item.answer), `choices must include answer on ${item.id}`);
    for (const field of [item.clue, item.explanation, item.source, item.answer, ...item.choices]) {
      assert.equal(field.includes('—'), false, `em dash found in ${item.id}`);
    }
  }

  const checkIds = new Set<string>();
  const seenStances = new Set<string>();
  const seenLanes = new Set<string>();
  const seenTopics = new Set<string>();

  for (const item of RECORD_CHECKS) {
    assert.ok(item.id, 'record check id required');
    assert.ok(!checkIds.has(item.id), `duplicate record check id: ${item.id}`);
    checkIds.add(item.id);
    assert.ok(ARGUMENT_STANCE_META[item.stance], `unknown stance on ${item.id}`);
    assert.ok(VERDICT_LANE_META[item.verdictLane], `unknown verdictLane on ${item.id}`);
    assert.ok(item.source.length > 5, `source required on ${item.id}`);
    assert.ok(item.whatItDoesNotProve.length > 20, `limits note required on ${item.id}`);
    assert.ok(item.shareReceipt.length > 20, `shareReceipt required on ${item.id}`);
    assert.ok(
      !item.routeTarget?.startsWith('/memorial'),
      `record check must not link to /memorial: ${item.id}`,
    );

    seenStances.add(item.stance);
    seenLanes.add(item.verdictLane);
    seenTopics.add(item.topic);

    for (const field of [
      ARGUMENT_STANCE_META[item.stance].label,
      ARGUMENT_STANCE_META[item.stance].shortLabel,
      VERDICT_LANE_META[item.verdictLane].label,
      VERDICT_LANE_META[item.verdictLane].shortLabel,
      item.assumption,
      item.verdict,
      item.detail,
      item.whatItDoesNotProve,
      item.source,
      item.shareReceipt,
    ]) {
      assert.equal(field.includes('—'), false, `em dash found in ${item.id}`);
    }
  }

  assert.deepEqual([...seenStances].sort(), ['answer_pushback', 'back_point', 'sharpen_receipt']);
  assert.deepEqual([...seenLanes].sort(), [
    'confirmed',
    'contradicted',
    'nuanced',
    'unverified_myth',
  ]);
  assert.deepEqual([...seenTopics].sort(), [...configuredTopics].sort());

  const briefIds = new Set<string>();
  const seenBriefTopics = new Set<string>();
  for (const brief of DISCUSSION_BRIEFS) {
    assert.ok(brief.id, 'brief id required');
    assert.ok(!briefIds.has(brief.id), `duplicate brief id: ${brief.id}`);
    briefIds.add(brief.id);
    assert.ok(brief.statSource.length > 5, `statSource required on ${brief.id}`);
    assert.ok(brief.points.length > 0, `points required on ${brief.id}`);
    assert.ok(
      brief.wherePeopleTalkPastEachOther.length > 20,
      `tension note required on ${brief.id}`,
    );
    assert.ok(
      !brief.relatedRoute?.startsWith('/memorial'),
      `brief must not link to /memorial: ${brief.id}`,
    );
    seenBriefTopics.add(brief.topic);

    for (const field of [
      brief.title,
      brief.leadStat,
      brief.leadStatLabel,
      brief.statSource,
      brief.wherePeopleTalkPastEachOther,
      ...brief.points,
      ...brief.questions,
    ]) {
      assert.equal(field.includes('—'), false, `em dash found in ${brief.id}`);
    }
  }

  assert.deepEqual([...seenBriefTopics].sort(), [...configuredTopics].sort());
  assert.ok(DISCUSSION_BRIEFS.length >= 20, 'expected at least 20 discussion briefs');
});

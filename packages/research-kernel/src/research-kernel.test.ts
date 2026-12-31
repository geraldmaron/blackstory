import assert from 'node:assert/strict';
import test from 'node:test';

import {
  assertContract,
  assertIndependentApproval,
  assertModelAdmitted,
  assertSeparateRepairInvocation,
  blackHistoryProfile,
  evaluateStopping,
  isHostAllowedByProfile,
  loadResearchProfile,
  parseStructuredModelOutput,
  rankFrontierTasks,
  validateExecutionPlan,
  type FrontierTask,
  type ModelInvocation,
  type ReviewDecision,
} from './index.js';

const invocation: ModelInvocation = {
  schemaVersion: '1.0.0',
  id: 'invocation-original',
  activityId: 'activity-original',
  provider: 'openrouter',
  modelId: 'deepseek/deepseek-v3.2',
  modelFamily: 'deepseek',
  providerRoute: { provider: 'example' },
  accounting: {
    promptTokens: null,
    completionTokens: null,
    costUsd: null,
    source: null,
    incomplete: true,
  },
  priceSnapshot: { inputPerMillion: 1 },
  promptHash: 'a'.repeat(64),
  outputSchemaId: 'ResearchCase',
  outputSchemaVersion: '1.0.0',
  benchmarkVersion: 'case-extraction-1',
  rawResponse: '',
  status: 'pending',
  repairOfInvocationId: null,
};

function frontierTask(id: string, entropy: number): FrontierTask {
  return {
    schemaVersion: '1.0.0',
    id,
    caseId: 'case-1',
    taskType: 'query',
    targetId: null,
    riskWeight: 1,
    expectedEntropyReduction: entropy,
    sourceNovelty: 0,
    contradictionValue: 0,
    normalizedCost: 1,
    score: entropy,
    hop: 0,
    status: 'completed',
  };
}

test('the Black history profile is canonical, bounded, and deny-by-default', () => {
  assert.equal(blackHistoryProfile.budgets.standard.queries, 40);
  assert.equal(blackHistoryProfile.budgets.highImpact.paidModelUsd, 10);
  assert.equal(blackHistoryProfile.publication.automaticPublicPromotion, false);
  const modelIds = blackHistoryProfile.modelPolicies.flatMap((policy) => policy.modelIds);
  assert.equal(modelIds.includes('tencent/hy3:free'), false);
  assert.equal(modelIds.includes('openrouter/free'), false);
  assert.equal(modelIds.includes('anthropic/claude-opus-4.8'), false);
  assert.equal(modelIds.includes('anthropic/claude-sonnet-4.6'), false);
  const paidResearch = blackHistoryProfile.modelPolicies.find((p) => p.mode === 'paid-research');
  assert.deepEqual(paidResearch?.modelIds, [
    'deepseek/deepseek-r1-0528',
    'deepseek/deepseek-v3.2',
    'qwen/qwen3.5-122b-a10b',
  ]);
  assert.throws(
    () => assertModelAdmitted(blackHistoryProfile, 'free-batch', 'openrouter/free', true),
    /not admitted/,
  );
  assert.throws(
    () =>
      assertModelAdmitted(blackHistoryProfile, 'paid-research', 'deepseek/deepseek-v3.2', false),
    /no passing benchmark/,
  );
});

test('strict model parsing quarantines the untouched response instead of scanning braces', () => {
  const rawResponse = 'Proposed result: {"id":"case-1"}';
  const result = parseStructuredModelOutput({
    contract: 'ResearchCase',
    invocation: { ...invocation, rawResponse },
    quarantineId: 'quarantine-1',
    now: new Date('2026-07-21T00:00:00.000Z'),
    retentionDays: 90,
  });

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.quarantine.rawOutput, rawResponse);
    assert.equal(result.quarantine.retentionUntil, '2026-10-19T00:00:00.000Z');
  }
});

test('valid structured output passes the named canonical contract', () => {
  const researchCase = {
    schemaVersion: '1.0.0',
    id: 'case-1',
    profileId: 'black-history',
    title: 'A bounded question',
    riskClass: 'standard',
    status: 'open',
    createdBy: 'operator-1',
    createdAt: '2026-07-21T00:00:00.000Z',
  };
  const result = parseStructuredModelOutput({
    contract: 'ResearchCase',
    invocation: { ...invocation, rawResponse: JSON.stringify(researchCase) },
    quarantineId: 'unused',
    now: new Date('2026-07-21T00:00:00.000Z'),
    retentionDays: 90,
  });

  assert.deepEqual(result, { ok: true, value: researchCase });
  assert.deepEqual(assertContract('ResearchCase', researchCase), researchCase);
});

test('a repair must be a separate, linked activity', () => {
  const repair: ModelInvocation = {
    ...invocation,
    id: 'invocation-repair',
    activityId: 'activity-repair',
    repairOfInvocationId: invocation.id,
  };
  assert.doesNotThrow(() => assertSeparateRepairInvocation(invocation, repair));
  assert.throws(
    () =>
      assertSeparateRepairInvocation(invocation, { ...repair, activityId: invocation.activityId }),
    /separate invocation and activity/,
  );
});

test('frontier ranking and stop policy use information value, cost, and escalation', () => {
  assert.deepEqual(
    rankFrontierTasks([frontierTask('low', 0.01), frontierTask('high', 0.2)]).map(
      (task) => task.id,
    ),
    ['high', 'low'],
  );
  const lowTasks = [
    frontierTask('one', 0.01),
    frontierTask('two', 0.02),
    frontierTask('three', 0.03),
  ];
  assert.equal(
    evaluateStopping({
      profile: blackHistoryProfile,
      needs: [
        {
          schemaVersion: '1.0.0',
          id: 'counter',
          questionId: 'q',
          claimClass: 'history',
          description: 'Counterevidence search',
          mandatory: true,
          contradictionSearch: true,
          status: 'satisfied',
        },
      ],
      recentCompletedTasks: lowTasks,
      unresolvedEscalationTriggers: [],
      hardCapReached: false,
    }).decision,
    'stop',
  );
  assert.equal(
    evaluateStopping({
      profile: blackHistoryProfile,
      needs: [],
      recentCompletedTasks: lowTasks,
      unresolvedEscalationTriggers: ['material contradiction'],
      hardCapReached: true,
    }).decision,
    'escalate',
  );
});

test('review approval cannot share actor or model lineage with production', () => {
  const decision: ReviewDecision = {
    schemaVersion: '1.0.0',
    id: 'review-1',
    artifactId: 'artifact-1',
    decision: 'approve',
    reviewerActorId: 'reviewer-1',
    reviewerModelFamily: 'qwen',
    producerActorId: 'producer-1',
    producerModelFamily: 'kimi',
    findings: [],
    decidedAt: '2026-07-21T00:00:00.000Z',
  };
  assert.doesNotThrow(() =>
    assertIndependentApproval({
      ...decision,
      reviewMode: 'independent_review',
      independenceBasis:
        'Separate researcher inspected raw evidence without the draft or its conclusions.',
    }),
  );
  assert.throws(
    () => assertIndependentApproval({ ...decision, reviewerModelFamily: 'kimi' }),
    /recorded independence basis/,
  );
});

test('a required contradiction search cannot be satisfied by omitting it', () => {
  assert.equal(
    evaluateStopping({
      profile: blackHistoryProfile,
      needs: [],
      recentCompletedTasks: [frontierTask('a', 0), frontierTask('b', 0), frontierTask('c', 0)],
      unresolvedEscalationTriggers: [],
      hardCapReached: false,
    }).decision,
    'continue',
  );
});

test('nonfinite frontier values cannot bypass priority and stopping policy', () => {
  assert.throws(
    () =>
      rankFrontierTasks([
        { ...frontierTask('a', 0), normalizedCost: Infinity },
        frontierTask('b', 1),
      ]),
    /finite/,
  );
});

test('loadResearchProfile and standing capture host policy resolve declaratively', () => {
  const loaded = loadResearchProfile('black-history');
  assert.equal(loaded.id, 'black-history');
  assert.equal(isHostAllowedByProfile('https://www.loc.gov/item/123', loaded), true);
  assert.equal(isHostAllowedByProfile('https://en.wikipedia.org/wiki/Test', loaded), false);
  assert.equal(isHostAllowedByProfile('https://unknown-blog.example/post', loaded), false);
});

test('validateExecutionPlan admits benchmarked modes only when explicitly listed', () => {
  const plan = {
    schemaVersion: '1.0.0',
    budgetClass: 'standard',
    profile: blackHistoryProfile,
    run: {
      schemaVersion: '1.0.0',
      id: 'run-admit-1',
      caseId: 'case-admit-1',
      profileId: blackHistoryProfile.id,
      profileVersion: blackHistoryProfile.version,
      policyVersion: '1.0.0',
      mode: 'paid-research',
      status: 'pending',
      startedAt: '2026-12-11T00:00:00.000Z',
      completedAt: null,
      terminalReason: null,
      costUsd: 0,
      counts: {
        queries: 0,
        candidateUrls: 0,
        fullCaptures: 0,
        relationshipHops: 0,
        modelCalls: 0,
      },
    },
    questions: [
      {
        schemaVersion: '1.0.0',
        id: 'q-1',
        caseId: 'case-admit-1',
        question: 'Verify subject?',
        priority: 1,
        status: 'open',
      },
    ],
    needs: [
      {
        schemaVersion: '1.0.0',
        id: 'need-1',
        questionId: 'q-1',
        claimClass: 'standard',
        description: 'Contradiction search',
        mandatory: true,
        contradictionSearch: true,
        status: 'open',
      },
    ],
    tasks: [
      {
        evidenceNeedId: 'need-1',
        dependsOn: [],
        maxAttempts: 1,
        maxCostUsdPerAttempt: 0,
        outputContract: 'ResearchSearchResult',
        input: {
          executor: 'builtin',
          operation: 'search',
          query: 'test',
          seeking: 'contradiction',
          limit: 5,
        },
        frontier: {
          schemaVersion: '1.0.0',
          id: 'task-1',
          caseId: 'case-admit-1',
          taskType: 'contradictionSearch',
          targetId: null,
          riskWeight: 1,
          expectedEntropyReduction: 0.5,
          sourceNovelty: 0.5,
          contradictionValue: 0.5,
          normalizedCost: 1,
          score: 1.5,
          hop: 0,
          status: 'pending',
        },
      },
    ],
  };
  assert.throws(() => validateExecutionPlan(plan), /recorded benchmark admission/);
  const validated = validateExecutionPlan(plan, { admittedModes: new Set(['paid-research']) });
  assert.equal(validated.run.mode, 'paid-research');
});

test('isHostAllowedByProfile enforces http/https and rejects case/whitespace-equivalent self-approval', () => {
  const loaded = loadResearchProfile('black-history');
  assert.equal(isHostAllowedByProfile('file://www.loc.gov/etc/passwd', loaded), false);
  assert.equal(isHostAllowedByProfile('javascript://www.loc.gov/%0aalert(1)', loaded), false);
  assert.equal(isHostAllowedByProfile('https://www.loc.gov/item/1', loaded), true);

  assert.throws(
    () =>
      assertIndependentApproval({
        schemaVersion: '1.0.0',
        id: 'rev-case',
        artifactId: 'art-1',
        decision: 'approve',
        reviewerActorId: '  Operator-1 ',
        reviewerModelFamily: 'qwen',
        producerActorId: 'operator-1',
        producerModelFamily: 'kimi',
        findings: [],
        decidedAt: '2026-07-21T00:00:00.000Z',
        reviewMode: 'independent_review',
        independenceBasis: 'Separate pass',
      }),
    /different actors/,
  );
});

/**
 * Unit tests for LLM content extraction, hybrid failover, and retryable empty responses.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createHybridLlmProvider,
  createOllamaLlmProvider,
  createOpenRouterLlmProvider,
  extractMessageContent,
  openRouterModelExtraBody,
  openRouterUsesJsonObjectMode,
  stripMarkdownCodeFence,
} from './llm-provider.ts';
import { runEditorialJudge } from './editorial-run.ts';

test('extractMessageContent prefers content over reasoning', () => {
  assert.equal(
    extractMessageContent({ content: '{"ok":true}', reasoning: 'ignore me' }),
    '{"ok":true}',
  );
});

test('extractMessageContent preserves the complete reasoning payload when content is empty', () => {
  const reasoning = 'thinking… {"decision":"keep","rationale":"x"} trailing';
  assert.equal(extractMessageContent({ content: '', reasoning }), reasoning);
});

test('hybrid fails over to ollama when openrouter returns retryable error', async () => {
  let openrouterCalls = 0;
  let ollamaCalls = 0;
  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('openrouter.ai')) {
      openrouterCalls += 1;
      return new Response('rate limited', { status: 429 });
    }
    if (url.includes('/api/chat')) {
      ollamaCalls += 1;
      return Response.json({
        model: 'qwen3:8b',
        message: {
          role: 'assistant',
          content: JSON.stringify({
            decision: 'keep',
            rationale: 'ollama failover',
            confidence: 0.6,
            drafts: { publicSummary: 'A'.repeat(140) },
          }),
        },
      });
    }
    throw new Error(`unexpected fetch ${url} ${init?.method ?? ''}`);
  };

  const provider = createHybridLlmProvider({
    apiKey: 'test-key',
    fetchImpl,
    maxAttempts: 1,
    ollamaModel: 'qwen3:8b',
  });
  const result = await provider.complete({
    model: 'openai/gpt-oss-20b:free',
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.equal(result.provider, 'hybrid');
  assert.equal(result.servedBy, 'ollama');
  assert.equal(openrouterCalls, 1);
  assert.equal(ollamaCalls, 1);
  assert.match(result.content, /ollama failover/);
});

test('ollama native provider uses /api/chat', async () => {
  let hitNative = false;
  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    assert.match(url, /\/api\/chat$/);
    hitNative = true;
    return Response.json({
      model: 'qwen3:8b',
      message: { role: 'assistant', content: '{"ok":true}' },
    });
  };
  const provider = createOllamaLlmProvider({
    baseUrl: 'http://127.0.0.1:11434/v1',
    fetchImpl,
    maxAttempts: 1,
  });
  const result = await provider.complete({
    model: 'qwen3:8b',
    messages: [{ role: 'user', content: 'x' }],
  });
  assert.equal(hitNative, true);
  assert.equal(result.content, '{"ok":true}');
});

test('openRouterUsesJsonObjectMode detects GLM ids', () => {
  assert.equal(openRouterUsesJsonObjectMode('z-ai/glm-4.5-air'), true);
  assert.equal(openRouterUsesJsonObjectMode('qwen/qwen3-32b'), false);
});

test('openRouterModelExtraBody disables thinking for qwen3', () => {
  assert.deepEqual(openRouterModelExtraBody('qwen/qwen3-32b'), { enable_thinking: false });
  assert.deepEqual(openRouterModelExtraBody('z-ai/glm-4.5-air'), {});
});

test('openrouter uses json_object for GLM structured tasks', async () => {
  let responseFormat: unknown;
  let extra: Record<string, unknown> = {};
  const fetchImpl: typeof fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body)) as {
      response_format?: unknown;
      enable_thinking?: boolean;
    };
    responseFormat = body.response_format;
    extra = body;
    return Response.json({
      model: 'z-ai/glm-4.5-air',
      choices: [{ message: { role: 'assistant', content: '{"ok":true}' } }],
    });
  };
  const provider = createOpenRouterLlmProvider({ apiKey: 'test-key', fetchImpl, maxAttempts: 1 });
  await provider.complete({
    model: 'z-ai/glm-4.5-air',
    messages: [{ role: 'user', content: 'x' }],
    responseSchema: {
      name: 'verification',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['ok'],
        properties: { ok: { type: 'boolean' } },
      },
    },
  });
  assert.deepEqual(responseFormat, { type: 'json_object' });
  assert.equal(extra.enable_thinking, undefined);
});

test('openrouter receives provider-enforced JSON Schema for structured tasks', async () => {
  let responseFormat: unknown;
  const fetchImpl: typeof fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body)) as { response_format?: unknown };
    responseFormat = body.response_format;
    return Response.json({
      model: 'openai/gpt-oss-20b:free',
      choices: [{ message: { role: 'assistant', content: '{"ok":true}' } }],
    });
  };
  const provider = createOpenRouterLlmProvider({ apiKey: 'test-key', fetchImpl, maxAttempts: 1 });
  await provider.complete({
    model: 'openai/gpt-oss-20b:free',
    messages: [{ role: 'user', content: 'x' }],
    responseSchema: {
      name: 'verification',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['ok'],
        properties: { ok: { type: 'boolean' } },
      },
    },
  });
  assert.deepEqual(responseFormat, {
    type: 'json_schema',
    json_schema: {
      name: 'verification',
      strict: true,
      schema: {
        type: 'object',
        additionalProperties: false,
        required: ['ok'],
        properties: { ok: { type: 'boolean' } },
      },
    },
  });
});

test('editorial concurrency isolates per-item failures', async () => {
  let calls = 0;
  const provider = {
    id: 'flaky',
    async complete() {
      calls += 1;
      if (calls === 2) throw new Error('boom');
      return {
        content: JSON.stringify({
          decision: 'keep',
          rationale: 'ok',
          confidence: 0.7,
          drafts: { publicSummary: 'A'.repeat(140) },
        }),
        provider: 'flaky',
        modelId: 'flaky-1',
      };
    },
  };
  const result = await runEditorialJudge({
    subjects: [
      { subjectId: 'a', title: 'Alpha Place' },
      { subjectId: 'b', title: 'Beta Place' },
      { subjectId: 'c', title: 'Gamma Place' },
    ],
    catalog: [
      { id: 'a', displayName: 'Alpha Place' },
      { id: 'b', displayName: 'Beta Place' },
      { id: 'c', displayName: 'Gamma Place' },
    ],
    identity: { operatorId: 'op', sessionId: 'sess', source: 'cli' },
    nowIso: '2026-07-19T00:00:00.000Z',
    provider,
    concurrency: 3,
  });
  assert.equal(result.concurrency, 3);
  assert.equal(result.items.length, 3);
  assert.equal(result.errorCount, 1);
  assert.equal(result.keepCount, 2);
  assert.equal(result.items[1]?.packet.decision, 'needs_evidence');
  assert.match(result.items[1]?.error ?? '', /boom/);
});

test('hybrid fails over when openrouter returns non-JSON content', async () => {
  let ollamaCalls = 0;
  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes('openrouter.ai')) {
      return Response.json({
        model: 'free-bad',
        choices: [{ message: { role: 'assistant', content: 'not json at all' } }],
      });
    }
    if (url.includes('/api/chat')) {
      ollamaCalls += 1;
      return Response.json({
        model: 'qwen3:8b',
        message: {
          role: 'assistant',
          content: JSON.stringify({
            decision: 'keep',
            rationale: 'json ok',
            confidence: 0.5,
            drafts: { publicSummary: 'A'.repeat(140) },
          }),
        },
      });
    }
    throw new Error(`unexpected ${url}`);
  };
  const provider = createHybridLlmProvider({
    apiKey: 'test-key',
    fetchImpl,
    maxAttempts: 1,
  });
  const result = await provider.complete({
    model: 'openai/gpt-oss-20b:free',
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.equal(result.servedBy, 'ollama');
  assert.equal(ollamaCalls, 1);
});

test('openrouter rotates through the model roster on retryable failures', async () => {
  const attemptedModels: string[] = [];
  const fetchImpl: typeof fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body)) as { model: string };
    attemptedModels.push(body.model);
    if (attemptedModels.length < 3) {
      return new Response('rate limited', { status: 429 });
    }
    return Response.json({
      model: body.model,
      choices: [{ message: { role: 'assistant', content: '{"ok":true}' } }],
    });
  };
  const { createOpenRouterLlmProvider } = await import('./llm-provider.ts');
  const provider = createOpenRouterLlmProvider({
    apiKey: 'test-key',
    models: [
      'openai/gpt-oss-20b:free',
      'nvidia/nemotron-3-super-120b-a12b:free',
      'google/gemma-4-31b-it:free',
    ],
    fetchImpl,
  });
  const result = await provider.complete({ model: '', messages: [{ role: 'user', content: 'x' }] });
  assert.deepEqual(attemptedModels, [
    'openai/gpt-oss-20b:free',
    'nvidia/nemotron-3-super-120b-a12b:free',
    'google/gemma-4-31b-it:free',
  ]);
  assert.equal(result.modelId, 'google/gemma-4-31b-it:free');
  assert.equal(result.attempts, 3);
});

test('openrouter keeps a caller-pinned model pinned across retries', async () => {
  const attemptedModels: string[] = [];
  const fetchImpl: typeof fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body)) as { model: string };
    attemptedModels.push(body.model);
    if (attemptedModels.length < 2) {
      return new Response('overloaded', { status: 503 });
    }
    return Response.json({
      model: body.model,
      choices: [{ message: { role: 'assistant', content: '{"ok":true}' } }],
    });
  };
  const { createOpenRouterLlmProvider } = await import('./llm-provider.ts');
  const provider = createOpenRouterLlmProvider({
    apiKey: 'test-key',
    models: ['openai/gpt-oss-20b:free', 'nvidia/nemotron-3-super-120b-a12b:free'],
    fetchImpl,
  });
  const result = await provider.complete({
    model: 'openai/gpt-oss-20b:free',
    messages: [{ role: 'user', content: 'x' }],
  });
  assert.deepEqual(attemptedModels, ['openai/gpt-oss-20b:free', 'openai/gpt-oss-20b:free']);
  assert.equal(result.attempts, 2);
});

test('openrouter rotates to the next model even on a non-retryable error (e.g. 400 unsupported feature)', async () => {
  const attemptedModels: string[] = [];
  const fetchImpl: typeof fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body)) as { model: string };
    attemptedModels.push(body.model);
    if (body.model === 'openai/gpt-oss-20b:free') {
      return new Response('unsupported response_format', { status: 400 });
    }
    return Response.json({
      model: body.model,
      choices: [{ message: { role: 'assistant', content: '{"ok":true}' } }],
    });
  };
  const { createOpenRouterLlmProvider } = await import('./llm-provider.ts');
  const provider = createOpenRouterLlmProvider({
    apiKey: 'test-key',
    models: ['openai/gpt-oss-20b:free', 'nvidia/nemotron-3-super-120b-a12b:free'],
    fetchImpl,
  });
  const result = await provider.complete({ model: '', messages: [{ role: 'user', content: 'x' }] });
  assert.deepEqual(attemptedModels, [
    'openai/gpt-oss-20b:free',
    'nvidia/nemotron-3-super-120b-a12b:free',
  ]);
  assert.equal(result.modelId, 'nvidia/nemotron-3-super-120b-a12b:free');
});

test('stripMarkdownCodeFence removes a ```json fence', () => {
  const fenced = '```json\n{\n  "decision": "keep"\n}\n```';
  assert.equal(stripMarkdownCodeFence(fenced), '{\n  "decision": "keep"\n}');
});

test('stripMarkdownCodeFence removes a bare ``` fence', () => {
  assert.equal(stripMarkdownCodeFence('```\n{"a":1}\n```'), '{"a":1}');
});

test('stripMarkdownCodeFence leaves unfenced content untouched', () => {
  assert.equal(stripMarkdownCodeFence('{"a":1}'), '{"a":1}');
});

test('extractMessageContent strips a code fence so the content is usable JSON', () => {
  const fenced = '```json\n{"decision":"keep","rationale":"x"}\n```';
  assert.equal(extractMessageContent({ content: fenced }), '{"decision":"keep","rationale":"x"}');
});

test('hybrid does NOT fail over when openrouter wraps valid JSON in a code fence', async () => {
  let ollamaCalls = 0;
  const fetchImpl: typeof fetch = async (input) => {
    const url = String(input);
    if (url.includes('openrouter.ai')) {
      return Response.json({
        model: 'mistralai/mistral-small-3.2-24b-instruct',
        choices: [
          {
            message: {
              role: 'assistant',
              content:
                '```json\n{"decision":"keep","rationale":"ok","confidence":0.8,"drafts":{}}\n```',
            },
          },
        ],
      });
    }
    if (url.includes('/api/chat')) {
      ollamaCalls += 1;
      throw new Error('ollama should not be called');
    }
    throw new Error(`unexpected ${url}`);
  };
  const provider = createHybridLlmProvider({ apiKey: 'test-key', fetchImpl, maxAttempts: 1 });
  const result = await provider.complete({
    model: 'openrouter/free',
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.equal(result.servedBy, 'openrouter');
  assert.equal(ollamaCalls, 0);
  assert.equal(result.content, '{"decision":"keep","rationale":"ok","confidence":0.8,"drafts":{}}');
});

test('schema-constrained responses preserve malformed payloads and never use reasoning as data', () => {
  const raw = '```json\n{"claim":"fabricated repair"}\n```';
  assert.equal(extractMessageContent({ content: raw }, true), raw);
  assert.equal(
    extractMessageContent({ reasoning: '{"claim":"reasoning is not output"}' }, true),
    '',
  );
});

test('provider accounting preserves reported charges and rejects malformed usage', async () => {
  for (const usage of [
    undefined,
    { prompt_tokens: -1, completion_tokens: '50', cost: -2 },
    { prompt_tokens: 120, completion_tokens: 45, cost: 0 },
    { prompt_tokens: 120, completion_tokens: 45, cost: 0.00123 },
  ]) {
    const provider = createOpenRouterLlmProvider({
      apiKey: 'fixture',
      maxAttempts: 1,
      fetchImpl: async () => Response.json({ choices: [{ message: { content: '{}' } }], usage }),
    });
    const result = await provider.complete({ model: 'unlisted-model', messages: [] });
    const valid = typeof usage?.cost === 'number' && usage.cost >= 0;
    assert.equal(result.accounting?.costUsd, valid ? usage.cost : null);
    assert.equal(result.accounting?.promptTokens, valid ? 120 : null);
    assert.equal(result.accounting?.completionTokens, valid ? 45 : null);
    assert.equal(result.accounting?.incomplete, !valid);
  }
});
test('successful retry reports the known charge without concealing unaccounted attempts', async () => {
  let calls = 0;
  const provider = createOpenRouterLlmProvider({
    apiKey: 'fixture',
    maxAttempts: 2,
    models: ['a', 'b'],
    fetchImpl: async () =>
      ++calls === 1
        ? new Response('uncertain upstream error', { status: 502 })
        : Response.json({
            choices: [{ message: { content: '{}' } }],
            usage: { prompt_tokens: 10, completion_tokens: 3, cost: 0.01 },
          }),
  });
  const result = await provider.complete({ model: '', messages: [] });
  assert.equal(result.accounting?.costUsd, 0.01);
  assert.equal(result.accounting?.incomplete, true);
});

test('createLlmProvider fails closed on unknown provider names instead of falling back to mock', async () => {
  const { createLlmProvider } = await import('./llm-provider.ts');
  assert.throws(
    () => createLlmProvider({ provider: 'openroutr' as 'openrouter' }),
    /Unknown LLM provider/,
  );
});

test('openrouter fails fast on 401 without rotating the rest of the roster and redacts secrets', async () => {
  let calls = 0;
  const provider = createOpenRouterLlmProvider({
    apiKey: 'fixture',
    models: ['model/a', 'model/b', 'model/c'],
    fetchImpl: async () => {
      calls += 1;
      return new Response('bad key sk-1234567890abcdef123456', { status: 401 });
    },
  });
  await assert.rejects(
    provider.complete({ model: '', messages: [{ role: 'user', content: 'hi' }] }),
    (error: unknown) => {
      const msg = error instanceof Error ? error.message : String(error);
      assert.doesNotMatch(msg, /sk-1234567890abcdef/);
      assert.match(msg, /sk-\[REDACTED\]/);
      return true;
    },
  );
  assert.equal(calls, 1);
});

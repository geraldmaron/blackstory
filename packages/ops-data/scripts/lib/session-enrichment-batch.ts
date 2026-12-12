import { validateEnrichmentResponse, type EnrichmentSubject } from './entity-enrichment-llm.ts';

/** Validate the complete session batch before database access or any ledger writes. */
export function assertSessionEnrichmentBatch(
  answers: readonly { readonly entityId: string }[],
  refusals: readonly { readonly entityId: string }[],
): void {
  if (answers.length === 0 && refusals.length === 0) {
    throw new Error('Session batch contained no answers or refusals');
  }
  const seen = new Set<string>();
  for (const row of [...answers, ...refusals]) {
    if (!row.entityId.trim()) throw new Error('Session batch contains an empty entityId');
    if (seen.has(row.entityId)) {
      throw new Error(
        `Session batch contains duplicate or conflicting outcome for ${row.entityId}`,
      );
    }
    seen.add(row.entityId);
  }
}

/** A terminal judgment requires a current captured subject, never an absent lookup result. */
export function canRecordSignificanceRefusal(
  reason: string,
  evidenceDigest: string | null | undefined,
  reviewedEvidenceDigest: string | null | undefined,
): boolean {
  return (
    typeof evidenceDigest === 'string' &&
    evidenceDigest.trim().length > 0 &&
    evidenceDigest === reviewedEvidenceDigest &&
    !/^\s*MIS-ATTACHED\b/iu.test(reason)
  );
}

/** Sentence count for the citation floor; initials, "Jr.", "Sr." and "v." are not sentence ends. */
export function countSentences(text: string): number {
  let count = 0;
  for (const match of text.matchAll(/(\S*)([.!?])(?=\s|$)/gu)) {
    const word = (match[1] ?? '').replace(/^\W+/u, '');
    if (match[2] === '.' && /^(?:[A-Z]|Jr|Sr|v)$/u.test(word)) continue;
    count += 1;
  }
  return count;
}

type PromptRow = {
  readonly entityId?: unknown;
  readonly displayName?: unknown;
  readonly userPrompt?: unknown;
  readonly kind?: unknown;
  readonly allowedTopicIds?: unknown;
  readonly evidence?: unknown;
};

/**
 * Runs the repo's own draft validator on session answers against the prompts they answer, with no
 * database. One string per failing entry; empty when all pass. Adds the one rule the validator
 * lacks: enough summary citations for the sentence count.
 */
export function checkSessionAnswers(
  prompts: readonly PromptRow[],
  answers: readonly { readonly entityId: string; readonly rawContent: string }[],
): string[] {
  const answerById = new Map(answers.map((answer) => [answer.entityId, answer.rawContent]));
  const failures: string[] = [];
  for (const row of prompts) {
    // session-enrich-prepare.ts rows carry the payload as a JSON string in userPrompt.
    const body: PromptRow =
      typeof row.userPrompt === 'string' ? (JSON.parse(row.userPrompt) as PromptRow) : row;
    const entityId = String(row.entityId ?? body.entityId);
    const raw = answerById.get(entityId);
    if (raw === undefined) {
      failures.push(`${entityId} MISSING`);
      continue;
    }
    const subject: EnrichmentSubject = {
      entityId,
      displayName: String(row.displayName ?? body.displayName ?? entityId),
      kind: typeof body.kind === 'string' ? body.kind : undefined,
      lane: '',
      restrictedAddress: false,
      evidence: (body.evidence ?? []) as EnrichmentSubject['evidence'],
    };
    const { validation } = validateEnrichmentResponse(
      subject,
      (body.allowedTopicIds ?? []) as string[],
      raw,
    );
    const errors = validation.ok ? [] : [...validation.errors];
    if (validation.ok) {
      const sentences = countSentences(validation.draft.summary);
      const cites = validation.draft.summaryCitations.length;
      if (cites < Math.min(sentences, 12) - 1) {
        errors.push(`${sentences} summary sentences but ${cites} citations`);
      }
    }
    if (errors.length > 0) failures.push(`${entityId} ${errors.join('; ')}`);
  }
  return failures;
}

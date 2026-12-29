/**
 * Public "submit a lead" intake endpoint. Node.js runtime. Behind request-integrity
 * + rate limits, writing create-only into quarantine via the real
 * `createQuarantinedSubmission`. Nothing here writes a canonical record, opens a research
 * case, or evaluates a promotion gate — a quarantined lead only ever advances through
 * consensus review (`@repo/domain`'s `packages/domain/src/consensus-review/`), a separate,
 * human-gated step.
 */
import { NextResponse } from 'next/server';
import { clientIpFrom } from '@/lib/web-security/client-ip';
import { integritySatisfiesRateLimitGate } from '@/lib/request-integrity/server';
import { createHash } from 'node:crypto';
import { createQuarantinedSubmission, createSubmissionCampaignDetector } from '@repo/security';
import { saveQuarantinedRecord } from '@/lib/public-data/corrections-store';
import { requirePrivacyPepper } from '@/lib/web-security';
import { REQUEST_SIZE_LIMITS } from '@/lib/web-security/constants';
import { notify } from '@/lib/notify/notify';
import { createSubmitLeadRequestIntegrityGuard } from '../request-integrity-guard';
import { createSubmitLeadRateLimitGuard } from '../rate-limit-guard';
import { validateLeadSubmission, type LeadSubmissionInput } from '../lead-intake';

export const runtime = 'nodejs';

const requestIntegrityGuard = createSubmitLeadRequestIntegrityGuard();
const rateLimitGuard = createSubmitLeadRateLimitGuard();
const campaignDetector = createSubmissionCampaignDetector();

function jsonError(status: number, error: string, extra?: Record<string, unknown>): Response {
  return NextResponse.json({ error, ...extra }, { status });
}

/** Never store a raw client IP as the campaign-detector network token only a keyed hash.  */
function networkTokenFor(clientIp: string, pepper: string): string {
  return createHash('sha256').update(`${pepper}${clientIp}`).digest('hex');
}

export async function POST(request: Request): Promise<Response> {
  const clientIp = clientIpFrom(request);

  const integrityDecision = await requestIntegrityGuard({ headers: request.headers });
  if (!integrityDecision.allowed) {
    return jsonError(integrityDecision.status, 'request_integrity_required', {
      reason: integrityDecision.reason,
    });
  }

  const rateDecision = rateLimitGuard.evaluate({
    subject: 'anonymous',
    ...(clientIp ? { clientIp } : {}),
    clientAttested: integritySatisfiesRateLimitGate(integrityDecision),
  });
  if (!rateDecision.allowed) {
    const response = rateLimitGuard.formatDeniedResponse(rateDecision);
    return NextResponse.json(response.body, {
      status: response.status,
      headers: response.headers,
    });
  }

  try {
    const statedLength = Number(request.headers.get('content-length'));
    if (Number.isFinite(statedLength) && statedLength > REQUEST_SIZE_LIMITS.jsonBody) {
      return jsonError(413, 'payload_too_large');
    }

    let body: unknown;
    try {
      const raw = await request.arrayBuffer();
      if (raw.byteLength > REQUEST_SIZE_LIMITS.jsonBody) {
        return jsonError(413, 'payload_too_large');
      }
      body = JSON.parse(new TextDecoder().decode(raw)) as unknown;
    } catch {
      return jsonError(400, 'invalid_json');
    }

    const validation = validateLeadSubmission(body as LeadSubmissionInput);
    if (!validation.valid) {
      return jsonError(400, 'validation_failed', { issues: validation.issues });
    }

    const pepper = requirePrivacyPepper();
    const result = createQuarantinedSubmission(
      validation.payload,
      {
        receivedAtMs: Date.now(),
        privacyPepper: pepper,
        allowMissingSourceUrls: true,
        ...(clientIp ? { networkToken: networkTokenFor(clientIp, pepper) } : {}),
      },
      campaignDetector,
    );

    if (!result.accepted) {
      return jsonError(400, 'validation_failed', { issues: result.rejection.issues });
    }

    await saveQuarantinedRecord(result.record);
    // The form promises the email is only for a question about this lead, so only the owner hears.
    notify({
      event: 'owner.new_submission',
      to: 'owner',
      data: {
        kind: 'lead',
        headline: result.record.normalized.title.slice(0, 100),
        statement: result.record.normalized.statement,
        id: result.record.id,
      },
      idempotencyKey: `owner.new_submission:${result.record.id}`,
    });

    // 202 Accepted: this is a quarantine write, never a confirmation that the lead is public,
    // true, or will ever be researched it only confirms the lead entered the moderated queue.
    return NextResponse.json(
      {
        accepted: true,
        submissionId: result.record.id,
        moderationState: result.record.moderationState,
      },
      { status: 202 },
    );
  } finally {
    rateLimitGuard.release(rateDecision.key);
  }
}

/**
 * Testable core of `POST /support/api`. Reuses the existing quarantine submission pipeline,
 * request-integrity guard, rate-limit guard, campaign detector, and owner notification channel.
 */
import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  createQuarantinedSubmission,
  createSubmissionCampaignDetector,
  type QuarantinedSubmissionRecord,
} from '@repo/security';
import { clientIpFrom } from '@/lib/web-security/client-ip';
import { integritySatisfiesRateLimitGate } from '@/lib/request-integrity/server';
import { saveQuarantinedRecord } from '@/lib/public-data/corrections-store';
import { requirePrivacyPepper } from '@/lib/web-security';
import { REQUEST_SIZE_LIMITS } from '@/lib/web-security/constants';
import { notify as defaultNotify, type Notifier } from '@/lib/notify/notify';
import { createSubmitLeadRequestIntegrityGuard } from '../../submit/request-integrity-guard';
import { createSubmitLeadRateLimitGuard } from '../../submit/rate-limit-guard';

export type SupportRouteDependencies = {
  readonly integrityGuard: ReturnType<typeof createSubmitLeadRequestIntegrityGuard>;
  readonly rateLimitGuard: ReturnType<typeof createSubmitLeadRateLimitGuard>;
  readonly campaignDetector: ReturnType<typeof createSubmissionCampaignDetector>;
  readonly privacyPepper: string;
  readonly saveRecord?: (record: QuarantinedSubmissionRecord) => Promise<void>;
  readonly notify?: Notifier;
  readonly now?: () => number;
};

const TOPICS = new Set([
  'general',
  'feedback',
  'partnership',
  'accessibility_privacy',
  'memorial_or_record',
]);

const TOPIC_LABELS: Readonly<Record<string, string>> = {
  general: 'General question',
  feedback: 'App or site feedback',
  partnership: 'Press or partnership',
  accessibility_privacy: 'Accessibility or privacy',
  memorial_or_record: 'Suggest a name or record',
};

function isSimpleEmail(value: string): boolean {
  if (value.length === 0 || value.length > 254 || /\s/.test(value)) return false;
  const at = value.indexOf('@');
  if (at <= 0 || at !== value.lastIndexOf('@')) return false;
  const domain = value.slice(at + 1);
  const dot = domain.indexOf('.');
  return dot > 0 && dot < domain.length - 1 && !domain.endsWith('.');
}

function jsonError(status: number, error: string, detail?: string): Response {
  return NextResponse.json({ error, ...(detail ? { detail } : {}) }, { status });
}

function networkTokenFor(clientIp: string, pepper: string): string {
  return createHash('sha256').update(`${pepper}${clientIp}`).digest('hex');
}

export async function handleSupportMessageRequest(
  request: Request,
  deps: SupportRouteDependencies,
): Promise<Response> {
  const clientIp = clientIpFrom(request);

  const integrityDecision = await deps.integrityGuard({ headers: request.headers });
  if (!integrityDecision.allowed) {
    return jsonError(integrityDecision.status, 'request_integrity_required');
  }

  const rateDecision = deps.rateLimitGuard.evaluate({
    subject: 'anonymous',
    ...(clientIp ? { clientIp } : {}),
    clientAttested: integritySatisfiesRateLimitGate(integrityDecision),
  });
  if (!rateDecision.allowed) {
    const response = deps.rateLimitGuard.formatDeniedResponse(rateDecision);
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

    let rawBody: unknown;
    try {
      const raw = await request.arrayBuffer();
      if (raw.byteLength > REQUEST_SIZE_LIMITS.jsonBody) {
        return jsonError(413, 'payload_too_large');
      }
      rawBody = JSON.parse(new TextDecoder().decode(raw)) as unknown;
    } catch {
      return jsonError(400, 'invalid_json');
    }

    if (!rawBody || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
      return jsonError(400, 'validation_failed', 'Body must be a JSON object.');
    }

    const input = rawBody as Record<string, unknown>;
    const topic =
      typeof input.topic === 'string' && TOPICS.has(input.topic) ? input.topic : 'general';
    const message = typeof input.message === 'string' ? input.message.trim() : '';
    const replyEmail = typeof input.replyEmail === 'string' ? input.replyEmail.trim() : '';
    const senderName = typeof input.name === 'string' ? input.name.trim().slice(0, 120) : '';

    if (message.length < 10) {
      return jsonError(400, 'validation_failed', 'Please write at least 10 characters.');
    }
    if (message.length > 2500) {
      return jsonError(400, 'validation_failed', 'Message must be 2,500 characters or fewer.');
    }
    if (replyEmail && !isSimpleEmail(replyEmail)) {
      return jsonError(
        400,
        'validation_failed',
        'Please enter a valid email address or leave it blank.',
      );
    }

    const topicLabel = TOPIC_LABELS[topic] ?? 'General question';
    const title = `[Contact: ${topicLabel}]${senderName ? ` from ${senderName}` : ''}`.slice(
      0,
      120,
    );
    const statement = [
      senderName ? `From: ${senderName}` : undefined,
      replyEmail ? `Reply to: ${replyEmail}` : 'Reply to: (no email provided)',
      `Topic: ${topicLabel}`,
      '',
      message,
    ]
      .filter((line): line is string => line !== undefined)
      .join('\n');

    const result = createQuarantinedSubmission(
      {
        kind: 'contact',
        title,
        statement,
        sourceUrls: [],
        ...(replyEmail ? { submitterContact: replyEmail } : {}),
      },
      {
        receivedAtMs: deps.now?.() ?? Date.now(),
        privacyPepper: deps.privacyPepper,
        ...(clientIp ? { networkToken: networkTokenFor(clientIp, deps.privacyPepper) } : {}),
      },
      deps.campaignDetector,
    );

    if (!result.accepted) {
      return jsonError(400, 'validation_failed', 'Could not accept message.');
    }

    await (deps.saveRecord ?? saveQuarantinedRecord)(result.record);
    (deps.notify ?? defaultNotify)({
      event: 'owner.new_submission',
      to: 'owner',
      data: {
        kind: 'lead',
        headline: title,
        statement,
        id: result.record.id,
      },
      idempotencyKey: `owner.new_contact:${result.record.id}`,
    });

    return NextResponse.json(
      {
        accepted: true,
        messageId: result.record.id,
      },
      { status: 202 },
    );
  } finally {
    deps.rateLimitGuard.release(rateDecision.key);
  }
}

let defaultDeps: Omit<SupportRouteDependencies, 'privacyPepper'> | undefined;

export function buildDefaultSupportRouteDependencies(): SupportRouteDependencies {
  defaultDeps ??= {
    integrityGuard: createSubmitLeadRequestIntegrityGuard(),
    rateLimitGuard: createSubmitLeadRateLimitGuard(),
    campaignDetector: createSubmissionCampaignDetector(),
  };
  return {
    ...defaultDeps,
    privacyPepper: requirePrivacyPepper(),
  };
}

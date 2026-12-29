/**
 * Pure presentation helpers for the Submissions list and detail desks.
 */
import type { AdminBadgeTone } from '@repo/ui/admin';

const DAY_MS = 86_400_000;

export function submissionStatusTone(status: string): AdminBadgeTone {
  switch (status) {
    case 'quarantined':
      return 'warning';
    case 'promoted':
    case 'resolved':
      return 'success';
    case 'rejected':
      return 'danger';
    case 'spam':
      return 'muted';
    default:
      return 'default';
  }
}

export function submissionKindTone(kind: string | null | undefined): AdminBadgeTone {
  switch (kind) {
    case 'correction':
    case 'correction_request':
      return 'accent';
    case 'appeal':
      return 'warning';
    case 'abuse':
    case 'abuse_report':
      return 'danger';
    case 'lead':
    case 'contact':
    case 'research_proposal':
    case 'story_packet':
      return 'default';
    default:
      return 'muted';
  }
}

/** Wait-time urgency for open quarantined submissions: <3d muted, 3-14d warning, >14d danger. */
export function submissionWaitTone(iso: string, now: Date): AdminBadgeTone {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 'muted';
  const days = Math.max(0, Math.floor((now.getTime() - then) / DAY_MS));
  if (days < 3) return 'muted';
  if (days <= 14) return 'warning';
  return 'danger';
}

export function formatWaitAge(iso: string, now: Date): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return 'Unknown';
  const days = Math.max(0, Math.floor((now.getTime() - then) / DAY_MS));
  if (days < 1) return 'Today';
  return days === 1 ? '1d' : `${days}d`;
}

export type PayloadHighlight = {
  readonly label: string;
  readonly value: string;
  readonly mono?: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function readString(
  record: Record<string, unknown> | undefined,
  keys: readonly string[],
): string | null {
  if (!record) return null;
  for (const key of keys) {
    const raw = record[key];
    if (typeof raw === 'string' && raw.trim().length > 0) return raw.trim();
  }
  return null;
}

/** Pulls human-readable fields from varied submission payloads for quick scannability. */
export function extractPayloadHighlights(payload: unknown): readonly PayloadHighlight[] {
  const root = asRecord(payload);
  if (!root) return [];
  const normalized = asRecord(root.normalized);
  const original = asRecord(asRecord(root.original)?.payload);
  const sources = [normalized, original, root];

  const pick = (keys: readonly string[]) => {
    for (const src of sources) {
      const found = readString(src, keys);
      if (found) return found;
    }
    return null;
  };

  const out: PayloadHighlight[] = [];
  const statement = pick(['statement', 'summary', 'description', 'claim', 'message', 'body']);
  if (statement) out.push({ label: 'Statement', value: statement });

  const entityName = pick(['entityName', 'subjectName', 'targetName']);
  if (entityName) out.push({ label: 'Subject', value: entityName });

  const entityId = pick(['entityId', 'targetEntityId', 'recordId']);
  if (entityId) out.push({ label: 'Entity ID', value: entityId, mono: true });

  const location = pick(['location', 'place', 'city', 'state']);
  if (location) out.push({ label: 'Place', value: location });

  const citation = pick(['sourceCitation', 'citation', 'evidence', 'referenceUrl']);
  if (citation) out.push({ label: 'Evidence note', value: citation });

  const notes = pick(['notes', 'operatorNote', 'context', 'reason']);
  if (notes && notes !== statement) out.push({ label: 'Additional notes', value: notes });

  const closureReason = readString(root, ['closureReason']);
  if (closureReason) out.push({ label: 'Closure reason', value: closureReason, mono: true });

  return out;
}

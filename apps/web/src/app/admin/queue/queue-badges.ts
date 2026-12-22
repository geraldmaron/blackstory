/**
 * Pure badge-tone helpers for the Queue desk.
 * Wait-time urgency bands: <3 days muted, 3-14 days warning, >14 days danger.
 */
import type { AdminBadgeTone } from '@repo/ui/admin';
import type { QueueStage, QueueType } from '../../../admin/queue/queue-query';

const DAY_MS = 86_400_000;

export function waitingDaysCount(iso: string, now: Date): number | null {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  return Math.max(0, Math.floor((now.getTime() - then) / DAY_MS));
}

/** Semantic wait-time urgency: muted (<3d), warning (3-14d), danger (>14d). */
export function waitingUrgencyTone(iso: string, now: Date): AdminBadgeTone {
  const days = waitingDaysCount(iso, now);
  if (days === null || days < 3) return 'muted';
  if (days <= 14) return 'warning';
  return 'danger';
}

export function queueTypeTone(type: QueueType): AdminBadgeTone {
  switch (type) {
    case 'case':
      return 'accent';
    case 'lead':
      return 'warning';
    case 'packet':
      return 'default';
    case 'request':
      return 'muted';
  }
}

export function queueStageTone(stage: QueueStage): AdminBadgeTone {
  switch (stage) {
    case 'ready':
      return 'success';
    case 'triage':
      return 'warning';
    case 'needs_evidence':
      return 'accent';
    case 'in_research':
      return 'default';
    case 'stuck':
      return 'danger';
  }
}

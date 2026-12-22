/**
 * Pure semantic badge tone helpers for the Audit log desk.
 */
import type { AdminBadgeTone } from '@repo/ui/admin';

export function auditCategoryTone(category: string): AdminBadgeTone {
  const normalized = category.toLowerCase();
  if (
    normalized.includes('publish') ||
    normalized.includes('publication') ||
    normalized.includes('release')
  ) {
    return 'success';
  }
  if (
    normalized.includes('role') ||
    normalized.includes('security') ||
    normalized.includes('auth') ||
    normalized.includes('access') ||
    normalized.includes('switch') ||
    normalized.includes('ops')
  ) {
    return 'danger';
  }
  if (
    normalized.includes('correction') ||
    normalized.includes('intake') ||
    normalized.includes('submission')
  ) {
    return 'accent';
  }
  if (
    normalized.includes('review') ||
    normalized.includes('editorial') ||
    normalized.includes('moderation') ||
    normalized.includes('triage')
  ) {
    return 'warning';
  }
  if (
    normalized.includes('research') ||
    normalized.includes('case') ||
    normalized.includes('discovery')
  ) {
    return 'default';
  }
  return 'muted';
}

export function auditActorTypeTone(actorType: string): AdminBadgeTone {
  const normalized = actorType.toLowerCase();
  if (normalized === 'agent' || normalized === 'automation') return 'accent';
  if (normalized === 'human' || normalized === 'staff' || normalized === 'admin') return 'default';
  if (normalized === 'system' || normalized === 'cron' || normalized === 'worker') return 'muted';
  return 'muted';
}

export function formatAuditLabel(value: string): string {
  return value.replace(/[_.]/g, ' ').replace(/^./, (character) => character.toUpperCase());
}

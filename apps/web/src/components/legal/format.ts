/**
 * Presentation-only string helpers for legal landscape components.
 */
import { LAW_STATUSES, type LawStatus } from '@repo/domain/entity-status';
import { LEGAL_KIND_LABELS, LEGAL_TOPIC_LABELS } from './copy';

const LAW_STATUS_LABELS: Readonly<Record<LawStatus, string>> = {
  in_force: 'In force',
  amended: 'Amended',
  repealed: 'Repealed',
  struck_down: 'Struck down',
  enjoined: 'Enjoined',
  expired: 'Expired',
  superseded: 'Superseded',
  historical: 'Historical',
};

export function humanizeLegalKind(kind: string): string {
  return LEGAL_KIND_LABELS[kind] ?? kind;
}

export function humanizeLegalTopic(topic: string): string {
  return LEGAL_TOPIC_LABELS[topic] ?? topic;
}

/** A case is "overruled" or "narrowed", not "struck down" or "amended". */
const CASE_STATUS_LABELS: Readonly<Record<LawStatus, string>> = {
  in_force: 'Still good law',
  amended: 'Narrowed since',
  repealed: 'Superseded',
  struck_down: 'Overruled',
  enjoined: 'Enjoined',
  expired: 'Expired',
  superseded: 'Superseded',
  historical: 'Historical',
};

export function legalStatusDisplay(status: LawStatus, kind?: string): string {
  return (kind === 'landmark-case' ? CASE_STATUS_LABELS : LAW_STATUS_LABELS)[status];
}

export function isLawStatus(value: string): value is LawStatus {
  return (LAW_STATUSES as readonly string[]).includes(value);
}

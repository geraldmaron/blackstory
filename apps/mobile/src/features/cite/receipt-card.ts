/**
 * Mobile Archival Receipt Card URL builder and native Share Sheet handoff.
 *
 * Strictly honors PROTECTED-EXPERIENCES.md (P-01):
 * - Hard-excludes `/memorial`, all 54 entity IDs linked from `memorial/catalog-seed.json`, and
 *   `lynching_*` IDs (returns `undefined` and refuses to share).
 * - Shares the canonical `https://blackstory.app/receipt-card?...` URL with the reader's active
 *   light/dark theme via the OS share sheet (zero new native dependencies).
 */
import { Share } from 'react-native';

import { CANONICAL_WEB_ORIGIN } from '@/features/entity/share';
import memorialSeed from '@/features/memorial/catalog-seed.json';

export type MobileReceiptCardTheme = 'light' | 'dark';

type SeedEntry = { readonly entityId?: string | null };

export const MOBILE_MEMORIAL_ENTITY_IDS: ReadonlySet<string> = new Set(
  ((memorialSeed as { readonly names?: readonly SeedEntry[] }).names ?? [])
    .map((entry) => entry.entityId?.trim().toLowerCase())
    .filter((id): id is string => Boolean(id)),
);

export function isMemorialExcludedEntityId(id: string | undefined): boolean {
  if (!id) return false;
  const normalized = id.trim().toLowerCase();
  if (!normalized) return false;
  return MOBILE_MEMORIAL_ENTITY_IDS.has(normalized) || /^lynching_/.test(normalized);
}

export function buildEntityReceiptCardUrl(
  entityId: string,
  theme: MobileReceiptCardTheme = 'light',
): string | undefined {
  if (isMemorialExcludedEntityId(entityId)) return undefined;
  return `${CANONICAL_WEB_ORIGIN}/receipt-card?type=entity&id=${encodeURIComponent(entityId)}&theme=${theme}`;
}

export function buildHandbookReceiptCardUrl(
  entryId: string,
  theme: MobileReceiptCardTheme = 'light',
): string {
  return `${CANONICAL_WEB_ORIGIN}/receipt-card?type=handbook&id=${encodeURIComponent(entryId)}&theme=${theme}`;
}

export type ReceiptCardShareResult = 'shared' | 'dismissed' | 'blocked' | 'unavailable';

export async function shareReceiptCardLink(input: {
  readonly title: string;
  readonly cardUrl: string | undefined;
}): Promise<ReceiptCardShareResult> {
  if (!input.cardUrl || /\/memorial(?:\/|$|\?|#)/i.test(input.cardUrl)) {
    return 'blocked';
  }
  try {
    const result = await Share.share({
      title: `${input.title} · Archival Receipt`,
      message: `${input.title} · Archival Receipt: ${input.cardUrl}`,
      url: input.cardUrl,
    });
    return result.action === Share.dismissedAction ? 'dismissed' : 'shared';
  } catch {
    return 'unavailable';
  }
}

/**
 * Share action for the entity detail screen (MOB-014).
 *
 * Always shares the CANONICAL WEB URL (`https://blackstory.app/entity/{id}`), never the app's
 * own `blackstory://` deep-link scheme: a recipient who does not have the app installed must
 * still be able to open the shared link (it falls through to the web route per the universal
 * links doctrine already documented in `src/app/entity/[id].tsx`'s header comment), whereas a
 * bare custom-scheme URL would simply fail to open for that recipient. Uses React Native's own
 * `Share` API (no new dependency).
 */
import { Share } from 'react-native';
import { triggerLightImpact, triggerSuccessHaptic } from '@/lib/haptics';
import { parseEntityId } from '@/lib/route-params';

/**
 * The live public site. Every share hands this URL to someone who may not have the app.
 */
export const CANONICAL_WEB_ORIGIN = 'https://blackstory.app';

/** Builds the canonical, shareable web URL for an entity. Returns `undefined` for an id that
 * does not pass the same validation the route itself applies, so a share URL is never built from
 * an unvalidated string. */
export function buildCanonicalEntityUrl(entityId: string): string | undefined {
  const validated = parseEntityId(entityId);
  if (!validated) return undefined;
  return `${CANONICAL_WEB_ORIGIN}/entity/${validated}`;
}

export type ShareResult = 'shared' | 'dismissed' | 'unavailable' | 'invalid-id';

/** Invokes the native share sheet with the canonical URL. `message` carries the URL text too
 * (not just `url`) because Android's `Share.share` ignores the `url` field entirely and only
 * ever surfaces `message`. Uses plain, dignified text without em dashes. */
export async function shareEntity(entityId: string, displayName: string): Promise<ShareResult> {
  const url = buildCanonicalEntityUrl(entityId);
  if (!url) return 'invalid-id';
  triggerLightImpact();
  try {
    const cleanName = displayName.trim();
    const message = cleanName.length > 0 ? `${cleanName}\n${url}` : url;
    const result = await Share.share({
      message,
      url,
      title: cleanName || 'BlackStory',
    });
    if (result.action === Share.dismissedAction) return 'dismissed';
    triggerSuccessHaptic();
    return 'shared';
  } catch {
    return 'unavailable';
  }
}

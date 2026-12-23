/**
 * Whether a story's cover may be shown outside the story itself: on the Stories tab, Presidents
 * gallery, and compact chapter cards (docs/ui/DESIGN.md section 9.3, P-04).
 *
 * A cover is hidden unless it is listed here. A story about harm is often covered by a picture of
 * that harm ("The Gap That Never Closed" by a postcard of Greenwood burning), and a reader who
 * has not chosen that story should not meet it on a front screen. Inside the story the image is
 * shown as a quiet exhibit.
 *
 * Mirrors `apps/web/src/lib/stories/cover-safety.ts` until `heroImage.frontSafe` ships on the
 * public contract.
 */
import type { StoryListItemV1 } from '@repo/public-contracts/v1/story';

/** Stories whose cover was looked at and is a document with no person or harm in the frame. */
const FRONT_SAFE_SLUGS: ReadonlySet<string> = new Set([
  'the-count', // The first page of the Constitution.
  'buying-a-home', // A 1937 Home Owners' Loan Corporation map.
]);

/** Collections whose covers are all of one safe kind. */
const FRONT_SAFE_COLLECTIONS: ReadonlySet<string> = new Set([
  'presidents', // Official and painted portraits of the presidents.
]);

type Covered = Pick<StoryListItemV1, 'slug' | 'collection' | 'heroImage'>;

/** The item's cover when it may be shown on a front screen, otherwise undefined. */
export function frontSafeCover(item: Covered): Covered['heroImage'] {
  if (!item.heroImage) return undefined;
  const safe =
    FRONT_SAFE_SLUGS.has(item.slug) ||
    (item.collection !== undefined && FRONT_SAFE_COLLECTIONS.has(item.collection.id));
  return safe ? item.heroImage : undefined;
}

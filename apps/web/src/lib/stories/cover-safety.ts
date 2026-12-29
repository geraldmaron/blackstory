/**
 * Whether a story's cover may be shown outside the story itself: on `/stories`, `/presidents`,
 * the home page, and the "read next" block at the foot of another story (docs/ui/DESIGN.md
 * section 9.3, and the first row of section 17).
 *
 * A cover is hidden unless it is listed here. A story about harm is often covered by a picture of
 * that harm ("The Gap That Never Closed" by a postcard of Greenwood burning), and a reader who
 * has not chosen that story should not meet it on a front page. Inside the story the image is
 * shown, as a quiet exhibit.
 *
 * shortcut: the list is code because the story document has no field for it. Replace with
 * `heroImage.frontSafe: boolean` (default false, set in review) on `publicStoryProjectionSchema`
 * and delete this list when the published data carries it.
 */
import type { PublicStoryListItemDoc } from '@repo/schemas';

/** Stories whose cover was looked at and is a document with no person or harm in the frame. */
const FRONT_SAFE_SLUGS: ReadonlySet<string> = new Set([
  'the-count', // The first page of the Constitution.
  'buying-a-home', // A 1937 Home Owners' Loan Corporation map.
  'black-in-politics', // BlackStory architectural schematic of Black Americans in Congress (1870-2027).
  'nolan-wells-and-the-weight-of-no-foul-play', // 1892 Horn Island Light Station archival photo.
]);

/** Collections whose covers are all of one safe kind. */
const FRONT_SAFE_COLLECTIONS: ReadonlySet<string> = new Set([
  'presidents', // Official and painted portraits of the presidents.
]);

type Covered = Pick<PublicStoryListItemDoc, 'slug' | 'collection' | 'heroImage'>;
type StoryCover = NonNullable<Covered['heroImage']>;

/**
 * Curated public-domain fallback covers for front-safe stories whose release record omits
 * `heroImage`.
 */
const CURATED_FALLBACK_COVERS: Readonly<Record<string, StoryCover>> = {
  'black-in-politics': {
    url: 'https://twykhihqkcldpreuovay.supabase.co/storage/v1/object/public/public-media/public/stories/black-in-politics/black-in-politics-congress-arc.png',
    alt: 'Archival architectural schematic showing Black Americans in Congress across 80 Congresses from 1870 to 2027, including the carved 28-year void from 1901 to 1929, beside a 100-tile Senate tray and a 50-tile Governors tray.',
    credit: 'BlackStory',
    rightsStatus: 'licensed',
  },
  'nolan-wells-and-the-weight-of-no-foul-play': {
    url: 'https://upload.wikimedia.org/wikipedia/commons/5/5b/Mississippi_-_Horn_Island_-_DPLA_-_4469e64504bb2b910480a2babeb5a353.jpg',
    alt: 'Historic 1892 photograph of Horn Island Light Station along the Mississippi Gulf Coast.',
    credit:
      'Horn Island Light Station, Mississippi, 1892. U.S. government archival photograph, public domain (National Archives, via Digital Public Library of America / Wikimedia Commons).',
    rightsStatus: 'public_domain',
  },
};

/**
 * Resolves the story's header/hero image inside a story page, falling back to a curated
 * archival visual when the release record omits `heroImage`.
 */
export function resolveStoryHeroImage(
  item: Pick<Covered, 'slug' | 'heroImage'>,
): Covered['heroImage'] {
  return item.heroImage ?? CURATED_FALLBACK_COVERS[item.slug];
}

/** The item's cover when it may be shown on a front page, otherwise undefined. */
export function frontSafeCover(item: Covered): Covered['heroImage'] {
  const safe =
    FRONT_SAFE_SLUGS.has(item.slug) ||
    (item.collection !== undefined && FRONT_SAFE_COLLECTIONS.has(item.collection.id));
  if (!safe) return undefined;
  return resolveStoryHeroImage(item);
}

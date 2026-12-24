/**
 * Resized Wikimedia Commons image URLs for mobile lists, portraits, and story covers.
 *
 * Mirrors `apps/web/src/components/story/story-image.ts` + `commonsUploadThumbnailUrl`:
 * original Commons scans are often 2,000px to 7,000px and get rate-limited (429) when an
 * index fetches 45 portraits simultaneously. Snapping to Commons' accepted thumbnail steps
 * keeps portrait and cover fetches fast and lightweight, with callers falling back to the
 * original URL if a thumbnail variant fails.
 */

const COMMONS_UPLOAD_ORIGINAL =
  /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f])\/([0-9a-f]{2})\/([^/]+)$/i;

const COMMONS_STEPS = [120, 250, 330, 500, 960, 1280, 1920] as const;
const UNKNOWN_WIDTH_CEILING = 500;

function commonsThumbnailUrl(url: string, width: number): string {
  const trimmed = url.trim();
  if (trimmed.includes('/Special:FilePath/')) {
    if (/([?&])width=\d+/.test(trimmed)) {
      return trimmed.replace(/([?&])width=\d+/, `$1width=${width}`);
    }
    const joiner = trimmed.includes('?') ? '&' : '?';
    return `${trimmed}${joiner}width=${width}`;
  }
  const match = COMMONS_UPLOAD_ORIGINAL.exec(trimmed);
  if (!match) return trimmed;
  const [, shard1, shard2, filename] = match;
  const thumbName = /\.(?:tiff?|svg|pdf)$/i.test(filename) ? `${filename}.jpg` : filename;
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${shard1}/${shard2}/${filename}/${width}px-${thumbName}`;
}

/**
 * Returns the resized Commons display URL for `displayWidthPt` logical points (2x retina).
 * Non-Commons URLs pass through unchanged.
 */
export function storyDisplayImageUrl(
  url: string,
  displayWidthPt: number,
  storedWidth?: number,
): string {
  const step =
    COMMONS_STEPS.find((candidate) => candidate >= displayWidthPt * 2) ??
    COMMONS_STEPS[COMMONS_STEPS.length - 1];
  if (storedWidth !== undefined ? step >= storedWidth : step > UNKNOWN_WIDTH_CEILING) {
    return url;
  }
  return commonsThumbnailUrl(url, step);
}

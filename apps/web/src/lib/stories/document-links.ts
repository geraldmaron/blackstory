import type { PublicStoryProjectionDoc } from '@repo/schemas';
import { listedOnStories, storyHref } from './story-routes';

// Curated transitions only. A shared date, subject or similar title cannot establish a match.
const sharedDocuments = new Map([
  ['art_savannah_colloquy_1865', 'Savannah meeting minutes, 1865'],
  ['art_holc_ns_form8_area_description_1937', 'Area description form, 1937'],
]);

export type DocumentLink = {
  readonly label: string;
  readonly href: string;
  readonly chapter: string;
  readonly heading: string;
};

type Chapter = Pick<PublicStoryProjectionDoc, 'body' | 'title' | 'slug' | 'format' | 'collection'>;

export function documentLinks(current: Chapter, published: readonly Chapter[]) {
  const links = new Map<string, DocumentLink>();
  for (const source of current.body) {
    if (source.type !== 'primaryDocument') continue;
    const label = sharedDocuments.get(source.refId);
    if (!label) continue;
    for (const chapter of published) {
      if (chapter.slug === current.slug || chapter.format === 'entry' || !listedOnStories(chapter))
        continue;
      let heading = '';
      for (const block of chapter.body) {
        if (block.type === 'heading' && block.level === 2) heading = block.text;
        if (
          block.type === 'primaryDocument' &&
          block.packetId === source.packetId &&
          block.refId === source.refId &&
          heading
        ) {
          links.set(source.refId, {
            label,
            heading,
            chapter: chapter.title,
            href: storyHref(chapter) + '#document-' + source.refId,
          });
          break;
        }
      }
      if (links.has(source.refId)) break;
    }
  }
  return links;
}

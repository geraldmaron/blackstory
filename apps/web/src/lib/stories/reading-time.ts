/** Client-safe reading time & word count estimator over hydrated or raw story blocks. */
import type { StoryBodyBlockDoc } from '@repo/schemas';
import { storyInlinePlainText } from '@repo/schemas/story-inline';
import type { HydratedStoryBlock } from './hydrate';

const WORDS_PER_MINUTE = 220;

function countWords(text: string): number {
  const plain = storyInlinePlainText(text).trim();
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export type StoryReadingStats = {
  readonly words: number;
  readonly minutes: number;
  readonly label: string;
};

export function estimateStoryReadingTime(
  blocks: readonly (HydratedStoryBlock | StoryBodyBlockDoc)[],
  summary = '',
): StoryReadingStats {
  let words = countWords(summary);
  for (const block of blocks) {
    switch (block.type) {
      case 'heading':
      case 'paragraph':
      case 'pullquote':
        words += countWords(block.text);
        break;
      case 'callout':
        words += countWords(block.title ?? '') + countWords(block.text);
        break;
      case 'list':
        for (const item of block.items) words += countWords(item);
        break;
      case 'mediaText':
        words += countWords(block.heading ?? '') + countWords(block.text);
        break;
      case 'dispute':
        words +=
          countWords(block.label) + countWords(block.sideA.claim) + countWords(block.sideB.claim);
        break;
      case 'table':
        words += countWords(block.caption);
        for (const row of block.rows) {
          for (const cell of row) words += countWords(cell);
        }
        break;
      case 'audio':
        words += countWords(block.title) + countWords(block.transcript ?? '');
        break;
      case 'primaryDocument':
        if ('title' in block) words += countWords(block.title) + countWords(block.summary);
        words += countWords(block.quote ?? '');
        break;
      default:
        break;
    }
  }
  const minutes = Math.max(1, Math.round(words / WORDS_PER_MINUTE));
  return {
    words,
    minutes,
    label: `${minutes} min read`,
  };
}

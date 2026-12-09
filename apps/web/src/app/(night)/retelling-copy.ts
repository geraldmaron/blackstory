/**
 * The retelling's sentences, one per word: History, His story, Her story, Your story, Their
 * story, BlackStory.
 *
 * The web front page no longer shows these: since 2026-12-09 it says the words inside its own
 * headline (`headline-morph.tsx`). The app's opening still tells the retelling with them
 * (apps/mobile/src/features/opening), and its test reads this file to hold the two together, so
 * the file stays here until the app's opening is redone.
 *
 * Each says only what its word means. None is a claim about history, so none needs a source.
 * PROVISIONAL: first drafts, with two alternatives each in docs/ui/v13/retelling-copy.md, waiting
 * on the owner and a prose review (docs/ui/story.md, docs/content/neo-voice.md).
 */
import type { HeroHeadlinePhaseId } from '../../lib/story/hero-headline-morph';

export const RETELLING_COPY_PROVISIONAL = true;

export const RETELLING_SENTENCES: Readonly<Partial<Record<HeroHeadlinePhaseId, string>>> = {
  history: 'History is the story that got told, so keep going and watch the word change.',
  'his-story': 'His story is one man’s part of it.',
  'her-story': 'Her story is one woman’s part of it.',
  'your-story': 'Your story is the part nearest you.',
  'their-story': 'Their story is what many people made together.',
};

/** The brand line under the wordmark. Not provisional: it is the brand's own. */
export const RETELLING_TAGLINE = 'History, pinned to place.';

/** What the archive is, said under its name. `total` is a formatted count. */
export function archiveSentence(total: string): string {
  return `BlackStory is an archive of ${total} sourced records of Black history in the United States, each pinned to the place it happened.`;
}

/** The last word's line. */
export const RETELLING_CLOSING = 'It happened here.';

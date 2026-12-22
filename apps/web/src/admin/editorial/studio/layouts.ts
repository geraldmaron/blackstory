/** Presentation metadata and defaults for all 7 BlackStory publication layout templates. */
import type { StoryFormat, StoryLayout, StoryLayoutConfigDoc } from '@repo/schemas/public-stories';

export type StoryLayoutTemplate = {
  readonly id: StoryLayout;
  readonly label: string;
  readonly defaultFormat: StoryFormat;
  readonly defaultHeroStyle: NonNullable<StoryLayoutConfigDoc['coverPosture']>;
  readonly defaultAccentMode: NonNullable<StoryLayoutConfigDoc['accentMode']>;
  readonly defaultShowToc: boolean;
  readonly defaultShowReadingTime: boolean;
  readonly summary: string;
  readonly idealFor: string;
};

export const STORY_LAYOUT_TEMPLATES: readonly StoryLayoutTemplate[] = [
  {
    id: 'chapter',
    label: 'Monograph chapter',
    defaultFormat: 'chapter',
    defaultHeroStyle: 'banner',
    defaultAccentMode: 'obsidian',
    defaultShowToc: true,
    defaultShowReadingTime: true,
    summary: 'Obsidian opener dissolving into Archive Paper folio with sticky section rail.',
    idealFor: 'Flagship multi-section histories anchored to eras and themes.',
  },
  {
    id: 'article',
    label: 'Feature article',
    defaultFormat: 'chapter',
    defaultHeroStyle: 'banner',
    defaultAccentMode: 'paper',
    defaultShowToc: false,
    defaultShowReadingTime: true,
    summary: 'Direct editorial essay masthead on warm Archive Paper with clean prose rhythm.',
    idealFor: 'Focused essays, reporting, and analytical dispatches.',
  },
  {
    id: 'entry',
    label: 'Archive entry',
    defaultFormat: 'entry',
    defaultHeroStyle: 'split',
    defaultAccentMode: 'paper',
    defaultShowToc: false,
    defaultShowReadingTime: false,
    summary: 'Compact split header with right-hand portrait plate and cited call-outs.',
    idealFor: 'Collection records, companion notes, and comparative entries.',
  },
  {
    id: 'visual_essay',
    label: 'Visual essay',
    defaultFormat: 'chapter',
    defaultHeroStyle: 'banner',
    defaultAccentMode: 'obsidian',
    defaultShowToc: false,
    defaultShowReadingTime: false,
    summary: 'Centered visual masthead built around full-bleed plates and multi-up galleries.',
    idealFor: 'Photography studies, broadsides, and map-driven visual sequences.',
  },
  {
    id: 'dossier',
    label: 'Research dossier',
    defaultFormat: 'chapter',
    defaultHeroStyle: 'split',
    defaultAccentMode: 'paper',
    defaultShowToc: true,
    defaultShowReadingTime: true,
    summary: 'Structured evidence ledger with summary classification grid and sources index.',
    idealFor: 'Investigative packets, court filings, and multi-source reconstructions.',
  },
  {
    id: 'timeline',
    label: 'Chronology',
    defaultFormat: 'chapter',
    defaultHeroStyle: 'banner',
    defaultAccentMode: 'obsidian',
    defaultShowToc: true,
    defaultShowReadingTime: false,
    summary: 'Chronological progression with copper-ruled dated sections and span bar.',
    idealFor: 'Sequential legislative histories, campaigns, and era progressions.',
  },
  {
    id: 'profile',
    label: 'Subject profile',
    defaultFormat: 'entry',
    defaultHeroStyle: 'split',
    defaultAccentMode: 'paper',
    defaultShowToc: false,
    defaultShowReadingTime: false,
    summary: 'Biographic portrait header paired with place, era metadata, and cited acts.',
    idealFor: 'People, institutions, and landmark site studies.',
  },
];

export const STORY_LAYOUT_BY_ID: ReadonlyMap<StoryLayout, StoryLayoutTemplate> = new Map(
  STORY_LAYOUT_TEMPLATES.map((template) => [template.id, template]),
);

export function getStoryLayoutTemplate(layout: string | null | undefined): StoryLayoutTemplate {
  return STORY_LAYOUT_BY_ID.get(layout as StoryLayout) ?? STORY_LAYOUT_BY_ID.get('chapter')!;
}

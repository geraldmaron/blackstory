/** What the `/` menu and the + Insert button can place, and how each is placed. */
import type { Editor, JSONContent } from '@tiptap/core';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import {
  faChartColumn,
  faColumns,
  faFileLines,
  faHashtag,
  faHeading,
  faImages,
  faImage,
  faListOl,
  faListUl,
  faMapLocationDot,
  faMinus,
  faNoteSticky,
  faQuoteRight,
  faScaleBalanced,
  faTable,
  faTimeline,
  faVideo,
  faVolumeHigh,
  type IconDefinition,
} from '@fortawesome/free-solid-svg-icons';
import type { StoryBodyBlockDoc } from '@repo/schemas';
import { storyToDocument } from '../document-adapter';

export type InsertCategory = 'prose' | 'media' | 'evidence';

export type InsertEntry = {
  readonly id: string;
  readonly category: InsertCategory;
  readonly label: string;
  readonly description: string;
  readonly icon: IconDefinition;
  /** Extra words the filter matches. */
  readonly keywords: string;
  readonly separatorBefore?: boolean;
};

export const INSERT_ENTRIES: readonly InsertEntry[] = [
  {
    id: 'heading-2',
    category: 'prose',
    label: 'Heading',
    description: 'A large heading that starts a section.',
    icon: faHeading,
    keywords: 'h2 title chapter section',
  },
  {
    id: 'heading-3',
    category: 'prose',
    label: 'Subheading',
    description: 'A smaller heading inside a section.',
    icon: faHeading,
    keywords: 'h3 subtitle',
  },
  {
    id: 'bullets',
    category: 'prose',
    label: 'Bulleted list',
    description: 'Short items, each cited on its own.',
    icon: faListUl,
    keywords: 'ul bullets list',
  },
  {
    id: 'numbers',
    category: 'prose',
    label: 'Numbered list',
    description: 'Items in a fixed chronological or ordinal sequence.',
    icon: faListOl,
    keywords: 'ol ordered steps',
  },
  {
    id: 'quote',
    category: 'prose',
    label: 'Quote',
    description: 'A pulled quotation set apart from the text.',
    icon: faQuoteRight,
    keywords: 'pullquote blockquote quotation',
  },
  {
    id: 'callout',
    category: 'prose',
    label: 'Editorial callout',
    description: 'Note, historical context, content notice, or methodology box.',
    icon: faNoteSticky,
    keywords: 'callout note context methodology advisory',
  },
  {
    id: 'divider',
    category: 'prose',
    label: 'Divider',
    description: 'A rule that breaks the text between sections.',
    icon: faMinus,
    keywords: 'rule break hr line',
  },
  {
    id: 'image',
    category: 'media',
    label: 'Image',
    description: 'A photograph or archival scan with credit and rights.',
    icon: faImage,
    keywords: 'photo picture figure scan media',
    separatorBefore: true,
  },
  {
    id: 'gallery',
    category: 'media',
    label: 'Image gallery',
    description: '2-up or 3-up archival plates with individual receipts.',
    icon: faImages,
    keywords: 'gallery grid photos plates',
  },
  {
    id: 'mediaText',
    category: 'media',
    label: 'Media & text',
    description: 'Side-by-side archival image paired with narrative copy.',
    icon: faColumns,
    keywords: 'split column media text layout',
  },
  {
    id: 'audio',
    category: 'media',
    label: 'Audio / oral history',
    description: 'Recorded interview or oral history with speaker and transcript.',
    icon: faVolumeHigh,
    keywords: 'audio oral history recording interview sound',
  },
  {
    id: 'table',
    category: 'media',
    label: 'Table',
    description: 'Rows and columns of cited data with a caption.',
    icon: faTable,
    keywords: 'grid data table',
  },
  {
    id: 'video',
    category: 'media',
    label: 'Video',
    description: 'YouTube, Vimeo, Internet Archive, or Library of Congress video.',
    icon: faVideo,
    keywords: 'film youtube vimeo archive',
  },
  {
    id: 'mapInset',
    category: 'evidence',
    label: 'Record map',
    description: 'An embedded locator map pinned to an archive record.',
    icon: faMapLocationDot,
    keywords: 'place location map evidence',
    separatorBefore: true,
  },
  {
    id: 'figure',
    category: 'evidence',
    label: 'Figure',
    description: 'A registry chart or packet series drawn open on the wide track.',
    icon: faChartColumn,
    keywords: 'chart graph data packet evidence',
  },
  {
    id: 'stat',
    category: 'evidence',
    label: 'Statistic',
    description: 'A single packet-verified number set as a display callout.',
    icon: faHashtag,
    keywords: 'number metric observation data evidence',
  },
  {
    id: 'primaryDocument',
    category: 'evidence',
    label: 'Primary document',
    description: 'Transcribed exhibit from a reviewed research packet artifact.',
    icon: faFileLines,
    keywords: 'source excerpt artifact document evidence',
  },
  {
    id: 'timeline',
    category: 'evidence',
    label: 'Timeline',
    description: 'Dated archival events extracted from a research packet.',
    icon: faTimeline,
    keywords: 'dates chronology events evidence',
  },
  {
    id: 'dispute',
    category: 'evidence',
    label: 'Disputed account',
    description: 'Two primary accounts that disagree, standing side by side.',
    icon: faScaleBalanced,
    keywords: 'conflict debate sources evidence',
  },
];

export function filterInsertEntries(query: string): InsertEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return INSERT_ENTRIES.filter((entry) => {
    const haystack =
      `${entry.label} ${entry.description} ${entry.keywords} ${entry.category}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

export type InsertContext = {
  /** Fallback for minimal test schemas without an inline editorialBlock node. */
  readonly onInsertBlock: (type: StoryBodyBlockDoc['type'], index: number | null) => void;
};

/** Start of the top-level block holding the selection, or the selected block itself. */
function topLevelStart(editor: Editor): number {
  const { selection } = editor.state;
  if (selection instanceof NodeSelection && selection.$from.depth === 0) return selection.from;
  return selection.$from.before(1);
}

/** Place a block after the current one; an empty paragraph is replaced instead of left behind. */
function placeBlock(editor: Editor, node: JSONContent): number {
  const top = topLevelStart(editor);
  const current = editor.state.doc.nodeAt(top);
  const replace = current?.type.name === 'paragraph' && current.content.size === 0;
  const from = replace ? top : top + (current?.nodeSize ?? 0);
  editor
    .chain()
    .insertContentAt(replace ? { from: top, to: top + current!.nodeSize } : from, node)
    .run();
  return from;
}

const emptyTable = (): JSONContent => {
  const cells = ['', '', ''];
  return storyToDocument([
    { type: 'table', caption: '', header: true, rows: [cells, cells, cells] },
  ]).content![0]!;
};

export const newVideoBlock = (patch: Partial<StoryBodyBlockDoc> = {}): StoryBodyBlockDoc =>
  ({
    type: 'video',
    provider: 'youtube',
    videoId: '',
    title: '',
    credit: '',
    rightsStatus: 'licensed',
    ...patch,
  }) as StoryBodyBlockDoc;

export function emptyBlockForType(type: StoryBodyBlockDoc['type']): StoryBodyBlockDoc {
  switch (type) {
    case 'paragraph':
      return { type: 'paragraph', text: '' };
    case 'heading':
      return { type: 'heading', level: 2, text: '' };
    case 'list':
      return { type: 'list', style: 'bullet', items: [''] };
    case 'pullquote':
      return { type: 'pullquote', text: '' };
    case 'divider':
      return { type: 'divider' };
    case 'callout':
      return { type: 'callout', tone: 'context', title: '', text: '' };
    case 'image':
      return {
        type: 'image',
        image: { url: '', alt: '', credit: '', rightsStatus: 'public_domain' },
        caption: '',
      };
    case 'gallery':
      return {
        type: 'gallery',
        columns: 2,
        items: [
          { image: { url: '', alt: '', credit: '', rightsStatus: 'public_domain' } },
          { image: { url: '', alt: '', credit: '', rightsStatus: 'public_domain' } },
        ],
        width: 'wide',
      };
    case 'mediaText':
      return {
        type: 'mediaText',
        position: 'left',
        image: { url: '', alt: '', credit: '', rightsStatus: 'public_domain' },
        heading: '',
        text: '',
        width: 'wide',
      };
    case 'audio':
      return {
        type: 'audio',
        url: '',
        title: '',
        credit: '',
        rightsStatus: 'licensed',
      };
    case 'mapInset':
      return { type: 'mapInset', entityId: '', label: '' };
    case 'figure':
      return { type: 'figure', packetId: '', caption: '' };
    case 'stat':
      return { type: 'stat', packetId: '', kind: 'observation', refId: '', caption: '' };
    case 'primaryDocument':
      return { type: 'primaryDocument', packetId: '', refId: '', quote: '' };
    case 'timeline':
      return { type: 'timeline', packetId: '' };
    case 'dispute':
      return {
        type: 'dispute',
        label: '',
        sideA: { sourceLabel: '', claim: '' },
        sideB: { sourceLabel: '', claim: '' },
      };
    case 'table':
      return { type: 'table', caption: '', header: true, rows: [['', '']] };
    case 'video':
      return newVideoBlock();
  }
}

export function runInsert(editor: Editor, id: string, context: InsertContext): void {
  const chain = () => editor.chain().focus();
  switch (id) {
    case 'heading-2':
    case 'heading-3':
      chain()
        .setHeading({ level: id === 'heading-2' ? 2 : 3 })
        .run();
      return;
    case 'bullets':
      chain().toggleBulletList().run();
      return;
    case 'numbers':
      chain().toggleOrderedList().run();
      return;
    case 'quote':
      chain().toggleBlockquote().run();
      return;
    case 'table': {
      const at = placeBlock(editor, emptyTable());
      editor.view.dispatch(
        editor.state.tr.setSelection(TextSelection.near(editor.state.doc.resolve(at + 5))),
      );
      editor.view.focus();
      return;
    }
    case 'video': {
      const at = placeBlock(editor, { type: 'storyVideo', attrs: { storyBlock: newVideoBlock() } });
      editor.view.dispatch(
        editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, at)),
      );
      return;
    }
    case 'divider':
      placeBlock(editor, { type: 'horizontalRule' });
      editor.view.focus();
      return;
    default: {
      const blockType = id as StoryBodyBlockDoc['type'];
      if (editor.schema.nodes.editorialBlock) {
        const at = placeBlock(editor, {
          type: 'editorialBlock',
          attrs: { storyBlock: emptyBlockForType(blockType) },
        });
        editor.view.dispatch(
          editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, at)),
        );
        return;
      }
      context.onInsertBlock(blockType, editor.state.selection.$from.index(0) + 1);
    }
  }
}

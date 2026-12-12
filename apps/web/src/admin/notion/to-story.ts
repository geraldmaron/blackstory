/**
 * Notion blocks to a story body, its references and its images.
 *
 * Anything without an equivalent stops the publish. Dropping it would put a story live with a
 * hole the author never saw.
 */
import {
  parseStoryVideoUrl,
  type StoryBodyBlockDoc,
  type StoryImageDoc,
  type StoryReferenceDoc,
} from '@repo/schemas';
import {
  isSafeStoryLinkHref,
  serializeStoryInline,
  storyInlinePlainText,
  type StoryInlineNode,
} from '@repo/schemas/story-inline';
import { EditorialProblem } from '../editorial/problem';
import { plain, type NotionBlock, type NotionFile, type RichText } from './client';

export type StoryContent = {
  body: StoryBodyBlockDoc[];
  references: StoryReferenceDoc[];
  heroImage: StoryImageDoc | undefined;
  /** Images still at Notion. Each `image` sits in the body or is the hero; its url is filled later. */
  images: { image: StoryImageDoc; file: NotionFile }[];
};

const RIGHTS: Record<string, StoryImageDoc['rightsStatus']> = {
  'public domain': 'public_domain',
  licensed: 'licensed',
  'fair use': 'fair_use',
};
const LISTS: Record<string, 'bullet' | 'number'> = {
  bulleted_list_item: 'bullet',
  numbered_list_item: 'number',
};
const short = (text: string) => (text.length > 40 ? `${text.slice(0, 40)}...` : text);

function safeHref(part: RichText): string {
  const href = part.href!;
  // Notion links to its own pages as `/<id>` or a notion address; readers cannot open either.
  if (href.startsWith('/') || /^https?:\/\/([^/]+\.)?notion\.(so|com)(\/|$)/i.test(href))
    throw new EditorialProblem(
      `"${short(part.plain_text)}" links to a Notion page, which readers cannot open. Use a public link or remove it.`,
    );
  if (!isSafeStoryLinkHref(href))
    throw new EditorialProblem(`The link on "${short(part.plain_text)}" must start with https://.`);
  return href;
}

export function toStory(blocks: NotionBlock[]): StoryContent {
  const at = blocks.findIndex(
    (block) =>
      /^heading_\d$/.test(block.type) &&
      /^(sources|references)$/i.test(plain(block.data.rich_text)),
  );
  if (at < 0)
    throw new EditorialProblem(
      'End the page with a "Sources" heading and a numbered list of linked sources.',
    );
  const written = blocks.slice(0, at);
  const references = [...blocks[at]!.children, ...blocks.slice(at + 1)].flatMap(
    (block): Omit<StoryReferenceDoc, 'id'>[] => {
      const label = plain(block.data.rich_text);
      if (block.type === 'paragraph' && !label && !block.children.length) return [];
      const linked = (block.data.rich_text ?? []).filter((part) => part.href);
      const urls = new Set(linked.map(safeHref));
      if (!LISTS[block.type] || block.children.length || urls.size !== 1)
        throw new EditorialProblem(
          `Under Sources, use one list item per source, each with one link ("${short(label) || block.type.replaceAll('_', ' ')}").`,
        );
      if (label.length > 240)
        throw new EditorialProblem(`Shorten the source "${short(label)}" to 240 characters.`);
      return [{ label, url: [...urls][0]! }];
    },
  );

  /** `[2]` or `[1, 3]` cites the sources by number. Years such as `[1865]` stay as written. */
  const withCitations = (text: string): StoryInlineNode[] =>
    text.split(/(\[\d{1,2}(?:,\s*\d{1,2})*\])/).flatMap((piece, index): StoryInlineNode[] => {
      if (index % 2 === 0) return piece ? [{ type: 'text', text: piece }] : [];
      return piece.match(/\d+/g)!.map((number) => {
        if (!references[Number(number) - 1])
          throw new EditorialProblem(
            `The text cites [${number}], but Sources has no item ${number}.`,
          );
        return { type: 'cite', refId: `source-${Number(number)}` };
      });
    });

  const inline = (parts: RichText[] = []): string => {
    const nodes = parts.flatMap((part): StoryInlineNode[] => {
      const { bold, italic, strikethrough, underline, code } = part.annotations;
      if (part.type === 'equation' || strikethrough || underline || code)
        throw new EditorialProblem(
          `Stories show bold, italic and links only. Remove the other formatting on "${short(part.plain_text)}".`,
        );
      // A mark cannot start or end with a space in the story format, so spaces move outside it.
      const [, before, core, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(part.plain_text)!;
      if (!core) return [{ type: 'text', text: part.plain_text }];
      let inner: StoryInlineNode[] = part.href
        ? [{ type: 'text', text: core }]
        : withCitations(core);
      if (italic) inner = [{ type: 'em', children: inner }];
      if (bold) inner = [{ type: 'strong', children: inner }];
      if (part.href) inner = [{ type: 'link', href: safeHref(part), children: inner }];
      return [{ type: 'text', text: before! }, ...inner, { type: 'text', text: after! }];
    });
    const text = serializeStoryInline(nodes).trim();
    // Compare what readers will see with what was written, ignoring citations and spacing.
    const visible = (value: string) => value.replace(/\[\d{1,2}(?:,\s*\d{1,2})*\]|\s/g, '');
    if (visible(storyInlinePlainText(text)) !== visible(plain(parts)))
      throw new EditorialProblem(
        `The formatting in "${short(plain(parts))}" cannot be kept. Use bold or italic on whole words.`,
      );
    return text;
  };

  /** Caption lines such as `Credit: Library of Congress`. Unlabelled lines are the caption. */
  const details = (caption: RichText[] | undefined, what: 'image' | 'video') => {
    const found: Record<string, string> = {};
    const rest: string[] = [];
    for (const line of plain(caption).split(/\n|\s\|\s/)) {
      const match = /^\s*(alt|title|credit|rights)\s*:\s*(.+?)\s*$/i.exec(line);
      if (match) found[match[1]!.toLowerCase()] = match[2]!;
      else if (line.trim()) rest.push(line.trim());
    }
    const name = what === 'image' ? 'alt' : 'title';
    const rightsStatus = RIGHTS[(found.rights ?? '').toLowerCase()];
    if (!found[name] || !found.credit || !rightsStatus)
      throw new EditorialProblem(
        `Each ${what} needs these lines in its caption: "${name === 'alt' ? 'Alt' : 'Title'}: ...", "Credit: ..." and "Rights: public domain", "licensed" or "fair use".`,
      );
    const text = serializeStoryInline(withCitations(rest.join(' ')));
    return {
      name: found[name]!,
      credit: found.credit,
      rightsStatus,
      ...(text ? { caption: text } : {}),
    };
  };

  const images: StoryContent['images'] = [];
  const toImage = (block: NotionBlock) => {
    const { name, credit, rightsStatus, caption } = details(block.data.caption, 'image');
    const image: StoryImageDoc = { url: '', alt: name, credit, rightsStatus };
    images.push({ image, file: block.data as NotionFile });
    return { image, ...(caption ? { caption } : {}) };
  };

  // The title is the only h1, so a page that uses Heading 1 moves down a level.
  const top = written.some((block) => block.type === 'heading_1') ? 1 : 2;

  const convertAll = (list: NotionBlock[]): StoryBodyBlockDoc[] => {
    const out: StoryBodyBlockDoc[] = [];
    list.forEach((block, index) => {
      const style = LISTS[block.type];
      if (!style) return out.push(...convert(block));
      if (block.children.length)
        throw new EditorialProblem(
          `Lists cannot be nested ("${short(plain(block.data.rich_text))}").`,
        );
      const item = inline(block.data.rich_text);
      const last = out.at(-1);
      // Notion has no list block, only runs of items.
      if (last?.type === 'list' && list[index - 1]?.type === block.type) last.items.push(item);
      else out.push({ type: 'list', style, items: [item] });
    });
    return out;
  };

  const convert = (block: NotionBlock): StoryBodyBlockDoc[] => {
    const heading = /^heading_(\d)$/.exec(block.type);
    if (heading) {
      const text = plain(block.data.rich_text);
      const level = Number(heading[1]) <= top ? 2 : 3;
      return [
        ...(text ? [{ type: 'heading' as const, level: level as 2 | 3, text }] : []),
        ...convertAll(block.children),
      ];
    }
    switch (block.type) {
      case 'paragraph': {
        const text = inline(block.data.rich_text);
        return [
          ...(text ? [{ type: 'paragraph' as const, text }] : []),
          ...convertAll(block.children),
        ];
      }
      case 'divider':
        return [{ type: 'divider' }];
      case 'image':
        return [{ type: 'image', ...toImage(block) }];
      case 'video': {
        const video = parseStoryVideoUrl(block.data.external?.url ?? '');
        if (!video)
          throw new EditorialProblem(
            'Videos must be YouTube, Vimeo, Internet Archive or Library of Congress links.',
          );
        const { name, ...rest } = details(block.data.caption, 'video');
        return [{ type: 'video', ...video, title: name, ...rest }];
      }
      case 'quote':
        throw new EditorialProblem(
          `Pull quotes need reviewed evidence, which is attached in the Blackstory studio. Put "${short(plain(block.data.rich_text))}" in a normal paragraph with its source number.`,
        );
      default:
        throw new EditorialProblem(
          `Stories cannot show a Notion "${block.type.replaceAll('_', ' ')}" block. Remove it or replace it with text.`,
        );
    }
  };

  const lead = written[0]?.type === 'image' ? toImage(written[0]) : undefined;
  if (lead?.caption)
    throw new EditorialProblem(
      'The image at the top is the lead image, which has no caption. Keep only its Alt, Credit and Rights lines.',
    );
  return {
    body: convertAll(lead ? written.slice(1) : written),
    references: references.map((reference, index) => ({ id: `source-${index + 1}`, ...reference })),
    heroImage: lead?.image,
    images,
  };
}

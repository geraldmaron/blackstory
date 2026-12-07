/** Notion-shaped content for tests. */
import type { NotionBlock, RichText } from './client';

export const text = (
  plain_text: string,
  { href = null, ...marks }: Partial<RichText['annotations']> & { href?: string | null } = {},
): RichText => ({
  type: 'text',
  plain_text,
  href,
  annotations: {
    bold: false,
    italic: false,
    strikethrough: false,
    underline: false,
    code: false,
    ...marks,
  },
});
export const block = (type: string, rich_text: RichText[] = [], data = {}): NotionBlock => ({
  type,
  data: { rich_text, ...data },
  children: [],
});

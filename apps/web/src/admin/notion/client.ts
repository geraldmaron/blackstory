/** The few Notion calls publishing needs. The token is limited to the Posts database. */

/** The Posts database. Not a secret: reading it still needs the token. */
const POSTS_DATA_SOURCE = '0dc118cf-3fcb-4e96-b7d7-b67ff00b71d8';
const VERSION = '2026-12-01';

export type RichText = {
  plain_text: string;
  type: string;
  href: string | null;
  annotations: {
    bold: boolean;
    italic: boolean;
    strikethrough: boolean;
    underline: boolean;
    code: boolean;
  };
};
export type NotionFile = { type: string; file?: { url: string }; external?: { url: string } };
type BlockData = Partial<NotionFile> & { rich_text?: RichText[]; caption?: RichText[] };
/** `data` is what Notion keeps under the block's type name. */
export type NotionBlock = { type: string; data: BlockData; children: NotionBlock[] };
type Property = {
  title?: RichText[];
  rich_text?: RichText[];
  select?: { name: string } | null;
  multi_select?: { name: string }[];
  date?: { start: string } | null;
};
export type NotionPage = {
  id: string;
  in_trash?: boolean;
  properties: Record<string, Property | undefined>;
};
type List<T> = { results: T[]; has_more: boolean; next_cursor: string | null };

async function notion<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch(`https://api.notion.com/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.NOTION_PUBLISH_TOKEN}`,
      'Notion-Version': VERSION,
      'Content-Type': 'application/json',
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });
  // The response body can quote private page text, so it never reaches the logs.
  if (!response.ok)
    throw new Error(`Notion answered ${response.status} for ${method} ${path.split('?')[0]}`);
  return response.json() as Promise<T>;
}

/** Ids of every row the author has set to Publish for this site. */
export async function listApproved(channel: string): Promise<string[]> {
  const ids: string[] = [];
  let cursor: string | null = null;
  do {
    const page: List<{ id: string }> = await notion(
      `data_sources/${POSTS_DATA_SOURCE}/query`,
      'POST',
      {
        filter: {
          and: [
            { property: 'Status', select: { equals: 'Publish' } },
            { property: 'Channel', multi_select: { contains: channel } },
            { property: 'Archived', checkbox: { equals: false } },
            { property: 'Is Template', checkbox: { equals: false } },
          ],
        },
        ...(cursor ? { start_cursor: cursor } : {}),
      },
    );
    ids.push(...page.results.map((row) => row.id));
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return ids;
}

export const readPage = (id: string) => notion<NotionPage>(`pages/${id}`);

export async function readBlocks(id: string): Promise<NotionBlock[]> {
  type Raw = { id: string; type: string; has_children: boolean } & Record<string, unknown>;
  const blocks: NotionBlock[] = [];
  let cursor: string | null = null;
  do {
    const page: List<Raw> = await notion(
      `blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${cursor}` : ''}`,
    );
    // One at a time: the API allows about three requests a second.
    for (const raw of page.results) {
      // A child page is its own document, so its contents are never read here.
      const nested = raw.has_children && !raw.type.startsWith('child_');
      blocks.push({
        type: raw.type,
        data: (raw[raw.type] ?? {}) as BlockData,
        children: nested ? await readBlocks(raw.id) : [],
      });
    }
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return blocks;
}

export async function updatePage(id: string, properties: Record<string, unknown>): Promise<void> {
  await notion(`pages/${id}`, 'PATCH', { properties });
}

export const textValue = (value: string) => ({
  rich_text: value ? [{ type: 'text', text: { content: value.slice(0, 2000) } }] : [],
});
export const plain = (value: RichText[] | undefined) =>
  (value ?? [])
    .map((part) => part.plain_text)
    .join('')
    .trim();

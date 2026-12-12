/**
 * Publishes the stories marked Publish in Notion through the same save, review and signed
 * release steps the studio uses. Nothing here relaxes a check.
 */
import { ZodError, type StoryDraft } from '@repo/schemas';
import { slugFromName } from '../editorial/contributor-slug';
import { uploadEditorialMedia } from '../editorial/media';
import { EditorialProblem } from '../editorial/problem';
import { publishStory } from '../editorial/publish';
import {
  EditorialConflict,
  readStory,
  reviewStory,
  saveStory,
  type Actor,
} from '../editorial/store';
import { queryPostgres } from '../lib/canonical-postgres-client';
import {
  listApproved,
  plain,
  readBlocks,
  readPage,
  textValue,
  updatePage,
  type NotionFile,
  type NotionPage,
} from './client';
import { toStory } from './to-story';

const CHANNEL = 'blackstory.app';
const SITE = 'https://blackstory.app';
/** Also how a later run knows the current revision came from here and not from the studio. */
const SAVE_REASON = 'Saved from Notion for publication';
/** Typed into Site Version by the author to replace a copy that was edited in the studio. */
const OVERWRITE = 'overwrite';
// shortcut: every Notion story is credited to Gerald, add an author field when someone else writes there.
const AUTHOR = 'gerald-dagher';
const CHECKS = ['Facts', 'Rights', 'Prose'];
const MAX_IMAGE_BYTES = 5_242_880;

const today = () => new Date().toISOString().slice(0, 10);

/** The account whose approval is recorded. It must still be allowed to publish. */
async function publishingActor(): Promise<Actor> {
  const uid = process.env.NOTION_PUBLISH_ACTOR_ID ?? '';
  const rows = await queryPostgres<{ allowed: boolean }>(
    'SELECT research.management_owner_can_publish($1::uuid) AS allowed',
    [uid],
  );
  if (!rows[0]?.allowed) throw new Error('NOTION_PUBLISH_ACTOR_ID cannot publish');
  return { uid, email: '', role: 'admin' };
}

async function download(file: NotionFile): Promise<File> {
  if (file.type !== 'file' || !file.file)
    throw new EditorialProblem('Upload images into Notion instead of linking to them.');
  const response = await fetch(file.file.url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`Notion answered ${response.status} for an image`);
  if (Number(response.headers.get('content-length')) > MAX_IMAGE_BYTES) {
    await response.body?.cancel();
    throw new EditorialProblem('Choose a PNG, JPEG or WebP image up to 5 MB.');
  }
  const type = response.headers.get('content-type')?.split(';')[0] ?? '';
  return new File([await response.arrayBuffer()], 'image', { type });
}

function required(page: NotionPage, name: string): string {
  const property = page.properties[name];
  const value = plain(property?.title ?? property?.rich_text);
  if (!value) throw new EditorialProblem(`Fill in ${name}.`);
  return value;
}

async function saveFromNotion(actor: Actor, page: NotionPage) {
  const format = page.properties.Format?.select?.name;
  if (format !== 'Blackstory chapter' && format !== 'Blackstory entry')
    throw new EditorialProblem('Set Format to Blackstory chapter or Blackstory entry.');
  const title = required(page, 'Title');
  const fields = {
    format: format === 'Blackstory entry' ? ('entry' as const) : ('chapter' as const),
    title,
    summary: required(page, 'Summary'),
    eraLabel: required(page, 'Era'),
    placeLabel: required(page, 'Place'),
  };
  const { images, ...content } = toStory(await readBlocks(page.id));

  // The id comes from the Notion page, so a page can only ever write its own story.
  const id = `story_notion_${page.id.replaceAll('-', '')}`;
  const existing = await readStory(id);
  if (existing?.archivedAt)
    throw new EditorialProblem('This story is archived in the studio. Restore it there first.');
  if (
    existing &&
    existing.history[0]?.reason !== SAVE_REASON &&
    plain(page.properties['Site Version']?.rich_text).toLowerCase() !== OVERWRITE
  )
    throw new EditorialProblem(
      `This story was edited in the Blackstory studio since it was last sent from here. Publish it there, or copy those edits into Notion, type "${OVERWRITE}" in Site Version and publish again. Overwriting removes charts and other evidence blocks added in the studio.`,
    );

  const { heroImage: _previousHero, ...kept } = existing?.draft ?? {
    id,
    slug: slugFromName(title),
    publishedAt: page.properties['Published Date']?.date?.start.slice(0, 10) ?? today(),
    tags: [],
    relatedEntityIds: [],
    contributors: [
      { id: AUTHOR, name: AUTHOR, kind: 'person' as const, roles: ['author' as const] },
    ],
  };
  if (!existing) {
    if (!kept.slug || kept.slug === 'new')
      throw new EditorialProblem('Use a title with more letters or numbers in it.');
    if (await readStory(kept.slug))
      throw new EditorialProblem(
        `Blackstory already has a different story at /stories/${kept.slug}. Change this title.`,
      );
  }
  // The address stays the same when a title changes, so existing links keep working.
  const draft = (): StoryDraft => ({
    ...kept,
    ...(existing?.publication ? { updatedAt: today() } : {}),
    ...fields,
    body: content.body,
    references: content.references,
    ...(content.heroImage ? { heroImage: content.heroImage } : {}),
  });

  let revision = existing?.revision ?? 0;
  // An image can only be attached to a saved story.
  if (!existing && images.length)
    revision = (await saveStory(actor, draft(), revision, SAVE_REASON)).revision;
  for (const { image, file } of images)
    image.url = (
      await uploadEditorialMedia(actor, id, await download(file), image.credit, image.rightsStatus)
    ).url;
  return saveStory(actor, draft(), revision, SAVE_REASON);
}

async function publishPage(
  actor: Actor,
  pageId: string,
): Promise<'published' | 'waiting' | 'failed'> {
  try {
    const page = await readPage(pageId);
    // The list can be minutes old; the author may have taken it back.
    if (page.in_trash || page.properties.Status?.select?.name !== 'Publish') return 'waiting';
    // A future date waits on Publish until the daily run reaches it.
    if ((page.properties['Published Date']?.date?.start ?? '').slice(0, 10) > today())
      return 'waiting';
    const names = (property: string) =>
      (page.properties[property]?.multi_select ?? []).map((option) => option.name);
    if (names('Channel').includes('geralddagher.com'))
      throw new EditorialProblem(
        'Choose one site in Channel. Make a separate row for the other version.',
      );
    const missing = CHECKS.filter((check) => !names('Review Checks').includes(check));
    if (missing.length)
      throw new EditorialProblem(
        `Confirm your review in Review Checks before publishing: ${missing.join(', ')}.`,
      );

    const saved = await saveFromNotion(actor, page);
    const reason = `Approved in Notion (page ${pageId})`;
    await reviewStory(actor, saved.id, saved.revision, 'approved', reason, {
      facts: true,
      rights: true,
      prose: true,
    });
    await publishStory(actor, saved.id, saved.revision, reason);
    const live = (await readStory(saved.id))!;
    await updatePage(pageId, {
      Status: { select: { name: 'Published' } },
      'Published URL': { url: `${SITE}/stories/${saved.slug}` },
      'Published Date': { date: { start: live.draft.publishedAt } },
      'Site Version': textValue(`revision ${saved.revision}`),
      // Each version needs its own review.
      'Review Checks': { multi_select: [] },
      'Publish Problem': textValue(''),
    });
    return 'published';
  } catch (error) {
    // Another run or a studio edit got there first. The next run sees the settled story.
    if (error instanceof EditorialConflict) return 'waiting';
    const message =
      error instanceof EditorialProblem
        ? error.message
        : error instanceof ZodError
          ? error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('\n')
          : null;
    if (!message)
      console.error(
        '[notion] publish failed',
        pageId,
        error instanceof Error ? error.message : 'unknown error',
      );
    // A fixable problem goes back to review. Anything else stays on Publish for the daily retry.
    await updatePage(
      pageId,
      message
        ? { Status: { select: { name: 'In Review' } }, 'Publish Problem': textValue(message) }
        : {
            'Publish Problem': textValue(
              'Blackstory had an error. It will try again within a day, or set Publish again.',
            ),
          },
    );
    return 'failed';
  }
}

/** Publishes every row marked Publish for this site. Safe to run at any time, any number of times. */
export async function publishApproved() {
  const result = { published: 0, waiting: 0, failed: 0 };
  const pages = await listApproved(CHANNEL);
  if (!pages.length) return result;
  const actor = await publishingActor();
  for (const id of pages) {
    const outcome = await publishPage(actor, id).catch((error: unknown) => {
      console.error(
        '[notion] could not report to Notion',
        id,
        error instanceof Error ? error.message : 'unknown error',
      );
      return 'failed' as const;
    });
    result[outcome] += 1;
  }
  return result;
}

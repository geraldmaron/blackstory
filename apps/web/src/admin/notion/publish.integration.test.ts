/** The whole path against a local database and storage. Only Notion itself is simulated. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { seedActiveRelease } from '../editorial/release-fixture';
import { readStory, saveContributor, saveStory } from '../editorial/store';
import { __resetPostgresPoolForTests, getPostgresPool } from '../lib/canonical-postgres-client';
import type { NotionBlock, NotionPage, RichText } from './client';
import { block, text } from './fixtures';
import { publishApproved } from './publish';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  'base64',
);

test(
  'a story approved in Notion goes live, updates, and never overwrites studio edits',
  { skip: !process.env.BLACKSTORY_TEST_DATABASE_URL },
  async () => {
    const pool = getPostgresPool();
    const uid = randomUUID();
    const actor = { uid, email: 'notion-test@example.test', role: 'admin' as const };
    const pageId = randomUUID();
    const storyId = `story_notion_${pageId.replaceAll('-', '')}`;
    const title = `Notion fixture ${pageId}`;
    const rich = (value: string) => ({ rich_text: [text(value)] as RichText[] });
    const page: NotionPage = {
      id: pageId,
      properties: {
        Title: { title: [text(title)] },
        Summary: rich('A controlled fixture. It makes no historical claim.'),
        Status: { select: { name: 'Publish' } },
        Channel: { multi_select: [{ name: 'blackstory.app' }] },
        Format: { select: { name: 'Blackstory entry' } },
        Era: rich('Test era'),
        Place: rich('Test place'),
        'Published Date': { date: null },
        'Review Checks': { multi_select: [] },
        'Site Version': rich(''),
        'Publish Problem': rich(''),
      },
    };
    const image = {
      type: 'file',
      file: { url: 'https://notion-files.test/a.png' },
      caption: [text('Alt: One pixel\nCredit: Controlled test image\nRights: public domain')],
    };
    let blocks: NotionBlock[] = [
      block('image', [], image),
      block('paragraph', [text('This controlled fixture checks publishing. [1]')]),
      block('heading_2', [text('Sources')]),
      block('numbered_list_item', [text('Library of Congress', { href: 'https://www.loc.gov/' })]),
    ];

    const realFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const url = String(input instanceof Request ? input.url : input);
      if (url === image.file.url)
        return new Response(PNG, {
          headers: { 'content-type': 'image/png', 'content-length': String(PNG.length) },
        });
      if (url.startsWith('https://www.loc.gov/')) return new Response('ok');
      if (!url.startsWith('https://api.notion.com/')) return realFetch(input, init);
      const list = (results: unknown[]) =>
        Response.json({ results, has_more: false, next_cursor: null });
      if (url.endsWith('/query'))
        return list(page.properties.Status!.select!.name === 'Publish' ? [{ id: pageId }] : []);
      if (url.includes('/blocks/'))
        return list(
          blocks.map((item) => ({
            id: 'b',
            type: item.type,
            has_children: false,
            [item.type]: item.data,
          })),
        );
      if (init?.method === 'PATCH') {
        const sent = JSON.parse(String(init.body)).properties as NotionPage['properties'];
        for (const [name, value] of Object.entries(sent)) {
          const written = value!.rich_text as { text?: { content: string } }[] | undefined;
          page.properties[name] = written ? rich(written[0]?.text?.content ?? '') : value;
        }
      }
      return Response.json(page);
    };
    const value = (name: string) =>
      page.properties[name]?.select?.name ?? page.properties[name]?.rich_text?.[0]?.plain_text;
    const approve = () => {
      page.properties.Status = { select: { name: 'Publish' } };
      page.properties['Review Checks'] = {
        multi_select: [{ name: 'Facts' }, { name: 'Rights' }, { name: 'Prose' }],
      };
    };
    const livePayload = async () =>
      (
        await pool.query(
          "SELECT s.payload FROM published.release_stories s JOIN published.active_release a ON a.release_id=s.release_id AND a.id='active' WHERE s.story_id=$1",
          [storyId],
        )
      ).rows[0]?.payload;

    try {
      process.env.NOTION_PUBLISH_TOKEN = 'test';
      process.env.NOTION_PUBLISH_ACTOR_ID = uid;
      await pool.query(
        'INSERT INTO auth.users(id,raw_app_meta_data) VALUES($1,\'{"app_role":"research"}\')',
        [uid],
      );
      // An account that may not publish stops everything before a draft is saved.
      await assert.rejects(publishApproved(), /cannot publish/);
      await pool.query(
        'UPDATE auth.users SET raw_app_meta_data=\'{"app_role":"admin"}\' WHERE id=$1',
        [uid],
      );
      await saveContributor(
        actor,
        { id: 'gerald-dagher', name: 'Gerald Dagher', kind: 'person', biography: '' },
        'Test author',
      );
      await seedActiveRelease(pool);

      // Status alone is not a review.
      assert.deepEqual(await publishApproved(), { published: 0, waiting: 0, failed: 1 });
      assert.equal(value('Status'), 'In Review');
      assert.match(value('Publish Problem')!, /Facts, Rights, Prose/);
      assert.equal(await readStory(storyId), null);

      // A future date waits.
      approve();
      page.properties['Published Date'] = { date: { start: '2999-01-01' } };
      assert.deepEqual(await publishApproved(), { published: 0, waiting: 1, failed: 0 });
      assert.equal(value('Status'), 'Publish');
      page.properties['Published Date'] = { date: null };

      // A check the publishing system makes is reported in Notion, and fixing it there is enough.
      const good = blocks;
      blocks = [
        ...good,
        block('numbered_list_item', [text('Never cited', { href: 'https://www.loc.gov/b' })]),
      ];
      await publishApproved();
      assert.equal(value('Status'), 'In Review');
      assert.match(value('Publish Problem')!, /never cited/);
      assert.equal(await livePayload(), undefined);
      blocks = good;

      approve();
      assert.deepEqual(await publishApproved(), { published: 1, waiting: 0, failed: 0 });
      assert.equal(value('Status'), 'Published');
      assert.equal(value('Publish Problem'), '');
      assert.deepEqual(page.properties['Review Checks'], { multi_select: [] });
      const first = await livePayload();
      assert.equal(first.title, title);
      assert.equal(first.contributors[0].name, 'Gerald Dagher');
      assert.equal(first.body[0].text, 'This controlled fixture checks publishing. [ref:source-1]');
      assert.deepEqual(
        Buffer.from(await (await realFetch(first.heroImage.url)).arrayBuffer()),
        PNG,
      );

      const before = (await readStory(storyId))!;
      assert.equal(before.review!.reviewerId, uid);

      // A new title and text update the same story at the same address.
      approve();
      page.properties.Title = { title: [text('A corrected title')] };
      await publishApproved();
      assert.equal(value('Status'), 'Published');
      const second = await livePayload();
      assert.equal(second.title, 'A corrected title');
      assert.equal(second.slug, first.slug);
      assert.equal((await readStory(storyId))!.draft.heroImage!.url, before.draft.heroImage!.url);

      // A studio edit is never replaced without the author saying so.
      const current = (await readStory(storyId))!;
      await saveStory(
        actor,
        { ...current.draft, tags: ['studio'], title: 'Studio title' },
        current.revision,
        'Studio edit',
      );
      approve();
      await publishApproved();
      assert.equal(value('Status'), 'In Review');
      assert.match(value('Publish Problem')!, /edited in the Blackstory studio/);
      assert.equal((await readStory(storyId))!.draft.title, 'Studio title');
      approve();
      page.properties['Site Version'] = rich('overwrite');
      await publishApproved();
      assert.equal(value('Status'), 'Published');
      const third = await livePayload();
      assert.equal(third.title, 'A corrected title');
      assert.deepEqual(third.tags, ['studio']);

      // A site failure keeps the approval so the daily run can retry.
      approve();
      page.properties.Title = { title: [text('A later title')] };
      const trusted = process.env.EXPECTED_RELEASE_SIGNING_PUBLIC_KEY_SHA256;
      process.env.EXPECTED_RELEASE_SIGNING_PUBLIC_KEY_SHA256 = 'invalid';
      await publishApproved();
      process.env.EXPECTED_RELEASE_SIGNING_PUBLIC_KEY_SHA256 = trusted;
      assert.equal(value('Status'), 'Publish');
      assert.equal((await livePayload()).title, 'A corrected title');
      // Two calls at once still end in one live story.
      await Promise.all([publishApproved(), publishApproved()]);
      assert.equal((await livePayload()).title, 'A later title');
      assert.equal(value('Status'), 'Published');
    } finally {
      globalThis.fetch = realFetch;
      await __resetPostgresPoolForTests();
    }
  },
);

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assertStoryCitationIntegrity, publicStoryProjectionSchema } from '@repo/schemas';
import { block, text } from './fixtures';
import { toStory } from './to-story';

const sources = [
  block('heading_2', [text('Sources')]),
  block('numbered_list_item', [
    text('Freedmen’s Bureau field office records', { href: 'https://www.archives.gov/research' }),
    text(', National Archives'),
  ]),
  block('numbered_list_item', [text('https://www.loc.gov/', { href: 'https://www.loc.gov/' })]),
];
const caption = [
  text(
    'A street in 1921. [2]\nAlt: A brick street\nCredit: Library of Congress\nRights: Public domain',
  ),
];
const file = { type: 'file', file: { url: 'https://files.example/a.png' } };

test('a realistic page becomes a valid, fully cited story', () => {
  const story = toStory([
    block('image', [], { ...file, caption: [text('Alt: Lead | Credit: LOC | Rights: licensed')] }),
    block('paragraph', [
      text('The '),
      text('bureau ', { bold: true }),
      text('opened [sic] in [1865]. [1, 2] See '),
      text('the act', { italic: true, href: 'https://www.congress.gov/' }),
      text(' and snake_case.'),
    ]),
    block('paragraph', []),
    block('heading_2', [text('After the war')]),
    block('heading_3', [text('Schools')]),
    block('bulleted_list_item', [text('First school [1]')]),
    block('bulleted_list_item', [text('Second school [2]')]),
    block('numbered_list_item', [text('A step')]),
    block('divider'),
    block('image', [], { ...file, caption }),
    block('video', [], {
      type: 'external',
      external: { url: 'https://youtu.be/dQw4w9WgXcQ' },
      caption: [text('Title: A film\nCredit: The maker\nRights: fair use')],
    }),
    ...sources,
  ]);
  assert.equal(
    (story.body[0] as { text: string }).text,
    'The **bureau** opened [sic] in [1865]. [ref:source-1][ref:source-2] See [_the act_](https://www.congress.gov/) and snake_case.',
  );
  assert.deepEqual(
    story.body.map((item) => item.type),
    ['paragraph', 'heading', 'heading', 'list', 'list', 'divider', 'image', 'video'],
  );
  assert.equal((story.body[6] as { caption: string }).caption, 'A street in 1921. [ref:source-2]');
  assert.equal(
    story.references[0]!.label,
    'Freedmen’s Bureau field office records, National Archives',
  );
  assert.equal(story.images.length, 2);
  for (const { image } of story.images) image.url = 'https://blackstory.app/admin/stories/media/a';
  assert.equal(story.heroImage!.url, 'https://blackstory.app/admin/stories/media/a');

  assertStoryCitationIntegrity(story);
  publicStoryProjectionSchema.parse({
    ...story,
    id: 'a',
    releaseId: 'r',
    slug: 'a',
    title: 'A',
    summary: 'A',
    publishedAt: '2026-12-07',
    eraLabel: 'A',
    placeLabel: 'A',
  });
});

const refused: [string, Parameters<typeof toStory>[0], RegExp][] = [
  ['no sources', [block('paragraph', [text('Hello')])], /Sources/],
  [
    'a source without a link',
    [...sources, block('numbered_list_item', [text('A book')])],
    /one link/,
  ],
  [
    'notes after the sources',
    [...sources, block('paragraph', [text('Private note')])],
    /one list item/,
  ],
  ['an unknown source number', [block('paragraph', [text('Claim [3]')]), ...sources], /no item 3/],
  ['source zero', [block('paragraph', [text('Claim [0]')]), ...sources], /no item 0/],
  [
    'a private Notion link',
    [block('paragraph', [text('x', { href: '/abc' })]), ...sources],
    /Notion page/,
  ],
  [
    'a full Notion address',
    [block('paragraph', [text('x', { href: 'https://app.notion.com/p/a' })]), ...sources],
    /Notion page/,
  ],
  [
    'an insecure link',
    [block('paragraph', [text('x', { href: 'http://a.test' })]), ...sources],
    /https/,
  ],
  [
    'struck-out text',
    [block('paragraph', [text('x', { strikethrough: true })]), ...sources],
    /formatting/,
  ],
  [
    'italics inside a word',
    [block('paragraph', [text('un'), text('believ', { italic: true }), text('able')]), ...sources],
    /whole words/,
  ],
  [
    'an image without rights',
    [
      block('paragraph', [text('a')]),
      block('image', [], { ...file, caption: [text('A photo')] }),
      ...sources,
    ],
    /Credit/,
  ],
  ['a quote block', [block('quote', [text('Said so')]), ...sources], /reviewed evidence/],
  [
    'a nested list',
    [
      { ...block('bulleted_list_item', [text('a')]), children: [block('paragraph', [text('b')])] },
      ...sources,
    ],
    /nested/,
  ],
  ['an unsupported block', [block('child_page'), ...sources], /child page/],
];
for (const [name, page, message] of refused)
  test(`${name} stops the publish`, () => {
    assert.throws(() => toStory(page), message);
  });

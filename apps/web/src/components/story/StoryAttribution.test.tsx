/**
 * Topic link contract: story topic pills and author coverage tags point directly at
 * `/stories?tag=...` rather than the retired `/topics/[slug]` route.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StoryTopicPills } from './StoryAttribution';

void React;

const here = dirname(fileURLToPath(import.meta.url));

test('StoryTopicPills links tags to /stories?tag= rather than /topics/', () => {
  const html = renderToStaticMarkup(
    <StoryTopicPills
      tags={['Civil Rights', 'Housing & Land']}
      publicTags={[
        {
          id: 'tag_civil_rights',
          slug: 'civil-rights',
          label: 'Civil Rights',
          category: 'subject',
          description: '',
          aliases: [],
          featured: true,
        },
        {
          id: 'tag_housing_land',
          slug: 'housing-land',
          label: 'Housing & Land',
          category: 'subject',
          description: '',
          aliases: [],
          featured: false,
        },
      ]}
    />,
  );
  assert.match(html, /href="\/stories\?tag=civil-rights"/);
  assert.match(html, /href="\/stories\?tag=housing-land"/);
  assert.doesNotMatch(html, /href="\/topics\//);
});

test('author profile pages link coverage tags to /stories?tag= rather than /topics/', () => {
  const authorPage = readFileSync(join(here, '../../app/authors/[slug]/page.tsx'), 'utf8');
  assert.match(authorPage, /href=\{`\/stories\?tag=\$\{encodeURIComponent\(tag\.slug\)\}`\}/);
  assert.doesNotMatch(authorPage, /href=\{`\/topics\//);
});

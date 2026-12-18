import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { test } from 'node:test';
import { STORY_LAYOUTS, type PublicStoryProjectionDoc } from '@repo/schemas/public-stories';
import { hydrateStory } from '../../lib/stories/hydrate';
import { StoryReaderArticle } from './StoryReaderArticle';

void React;

function buildSampleDoc(
  overrides: Partial<PublicStoryProjectionDoc> = {},
): PublicStoryProjectionDoc {
  return {
    id: 'story-test',
    releaseId: 'rel_test',
    slug: 'sample-layout-test',
    format: 'chapter',
    layout: 'chapter',
    title: 'How Deed Covenants Shaped Housing Access',
    summary: 'Primary municipal records trace exclusion across three decades.',
    publishedAt: '2026-12-01',
    eraLabel: '1920–1950',
    placeLabel: 'Detroit, MI',
    tags: ['Housing', 'Covenants'],
    relatedEntityIds: ['ent_a'],
    contributors: [
      { id: 'gerald-dagher', name: 'Gerald Dagher', kind: 'person', roles: ['author'] },
      { id: 'ada-okafor', name: 'Ada Okafor', kind: 'person', roles: ['author', 'researcher'] },
    ],
    references: [{ id: 'fha-1', label: 'FHA Manual (1938)', url: 'https://example.org/fha' }],
    heroImage: {
      url: 'https://example.org/cover.jpg',
      alt: 'Survey map of neighborhood',
      credit: 'Public Archive',
      rightsStatus: 'public_domain',
    },
    body: [
      { type: 'heading', level: 2, text: '1938 Baseline' },
      {
        type: 'paragraph',
        text: 'Recorded covenants restricted sales across multiple blocks [ref:fha-1].',
      },
      {
        type: 'callout',
        tone: 'context',
        title: 'Archival scope',
        text: 'Deed books cover 1924 to 1948 [ref:fha-1].',
        width: 'wide',
      },
      {
        type: 'mediaText',
        position: 'right',
        image: {
          url: 'https://example.org/plate-1.jpg',
          alt: 'Plat map',
          credit: 'City Archives',
          rightsStatus: 'public_domain',
        },
        heading: 'Boundary Shift',
        text: 'Plats demarcated parcel exclusions [ref:fha-1].',
        width: 'wide',
      },
      {
        type: 'gallery',
        columns: 2,
        items: [
          {
            image: {
              url: 'https://example.org/g1.jpg',
              alt: 'Plate A',
              credit: 'Library of Congress',
              rightsStatus: 'public_domain',
            },
          },
          {
            image: {
              url: 'https://example.org/g2.jpg',
              alt: 'Plate B',
              credit: 'Library of Congress',
              rightsStatus: 'public_domain',
            },
          },
        ],
        width: 'full',
      },
      {
        type: 'audio',
        url: 'https://example.org/oral.mp3',
        title: 'Neighborhood oral history interview',
        speaker: 'Elder M. Carter',
        durationLabel: '03:45',
        transcript: 'We knew which streets closed after 1939.',
        credit: 'Oral History Archive',
        rightsStatus: 'licensed',
      },
    ],
    ...overrides,
  };
}

test('StoryReaderArticle renders all 7 presentation layouts cleanly with distinct layout attributes', () => {
  for (const layout of STORY_LAYOUTS) {
    const doc = buildSampleDoc({
      layout,
      format: layout === 'entry' || layout === 'profile' ? 'entry' : 'chapter',
    });
    const hydrated = hydrateStory(doc, [], []);
    const markup = renderToStaticMarkup(
      <StoryReaderArticle story={hydrated} publicContributors={new Map()} publicTags={[]} />,
    );
    assert.match(markup, new RegExp(`data-story-layout="${layout}"`));
    assert.match(markup, /Editorial scope|Archival scope/);
    assert.match(markup, /bs-story-gallery--cols-2/);
    assert.match(markup, /bs-story-media-text--right/);
    assert.match(markup, /bs-story-audio__player/);
    assert.match(markup, /Elder M\. Carter/);
    assert.doesNotMatch(markup, /<details/);
  }
});

test('StoryReaderArticle respects layoutConfig overrides (accentMode, heroStyle none, showReadingTime, showToc)', () => {
  const doc = buildSampleDoc({
    layout: 'chapter',
    layoutConfig: {
      heroStyle: 'none',
      accentMode: 'paper',
      showToc: false,
      showReadingTime: true,
    },
  });
  const hydrated = hydrateStory(doc, [], []);
  const markup = renderToStaticMarkup(
    <StoryReaderArticle story={hydrated} publicContributors={new Map()} publicTags={[]} />,
  );
  assert.match(markup, /data-accent-mode="paper"/);
  assert.match(markup, /data-hero-style="none"/);
  assert.doesNotMatch(markup, /https:\/\/example\.org\/cover\.jpg/);
  assert.doesNotMatch(markup, /aria-label="Contents"/);
  assert.match(markup, /min read/);
});

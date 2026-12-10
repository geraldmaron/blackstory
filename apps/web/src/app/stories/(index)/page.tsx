/**
 * Stories index at `/stories`: authored pieces with an argument, from era-spanning chapters to
 * single-subject features. Collections of uniform entries (the presidents) are not listed here;
 * they live at their own path.
 *
 * A night document (redesign-2026-12.md section 8): a caption card over the map band with the
 * count and its freshness, then the sheet on ink. Bare `/stories` is a front: the chapters, newest first and set large, each with its
 * cover as an exhibit when that cover is safe on a front page (`lib/stories/cover-safety.ts`) and
 * as text when it is not, then everything else as one ruled list under one toolbar. Any choice
 * in the toolbar (format, sort) or a narrowing that arrives by link (collection, era, tag, place,
 * an old `q`) turns the page into the flat list of what matches. Every control is a link, so a
 * view is bookmarkable and works with JavaScript off.
 */
import type { Metadata } from 'next';
import { buildStaticPageMetadata } from '../../../lib/seo/metadata-builders';
import { listPublicStoryListItems } from '../../../lib/stories/source';
import { listedOnStories } from '../../../lib/stories/story-routes';
import React from 'react';
import { Chip, Notice } from '@repo/ui';
import {
  buildStoriesFront,
  filterItems,
  hasActiveNarrowing,
  paginateStories,
  parseStoriesQuery,
  showsFront,
  sortItems,
  storiesFreshness,
  storiesHref,
  storiesNotice,
  STORY_SORT_KEYS,
  STORY_SORT_LABELS,
} from '../stories-index';
import { NightPlace } from '../../../components/night/NightPlace';
import { NightHold } from '../../../components/night/NightHold';
import { ChapterCover, StoriesToolbar, StoryRow } from '../StoriesIndexParts';
import '../stories.css';

void React;

// A story's date is a calendar day with no zone; read it as UTC so every reader sees the same day.
const ADDED_DAY = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/stories',
  title: 'Stories',
  description:
    'Evidence-led long-form stories from the BlackStory archive: history pinned to place and record, with every figure and claim cited inline.',
});

type StoriesPageProps = {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function StoriesIndexPage({ searchParams }: StoriesPageProps) {
  const query = parseStoriesQuery(await searchParams);
  const all = await listPublicStoryListItems();
  const { source } = all;
  const items = all.items.filter(listedOnStories);
  const filtered = sortItems(filterItems(items, query), query.sort);
  const notice = storiesNotice(source, items.length, filtered.length);

  const front = source === 'live' && showsFront(query) ? buildStoriesFront(filtered) : undefined;
  const pager = paginateStories(front ? front.rest : filtered, query);

  // A collection arrives from a story's masthead by its id; echo it by the label readers saw.
  const collectionLabel =
    items.find((item) => item.collection?.id === query.collection)?.collection?.label ??
    query.collection.replace(/[-_]+/g, ' ');
  const echoes = (
    [
      ['q', query.q, `“${query.q}”`],
      ['collection', query.collection, collectionLabel],
      ['tag', query.tag, query.tag],
      ['era', query.era, query.era],
      ['place', query.place, query.place],
    ] as const
  )
    .filter(([, value]) => value.length > 0)
    .map(([key, , label]) => ({ key, label, href: storiesHref({ ...query, [key]: '', page: 1 }) }));

  const sort = STORY_SORT_KEYS.map((key) => ({
    key,
    label: STORY_SORT_LABELS[key],
    href: storiesHref({ ...query, sort: key, page: 1 }),
    current: query.sort === key,
  }));

  const toolbar = source === 'live' && items.length > 0 ? <StoriesToolbar sort={sort} /> : null;

  const total = filtered.length;
  const fresh = source === 'live' ? storiesFreshness(filtered, new Date()) : null;
  const lastAdded = fresh ? new Date(`${fresh.last}T00:00:00Z`) : null;

  return (
    <main className="ds-night-main ds-night-doc ds-stories" id="main" data-band="short">
      <NightHold />
      <header className="ds-night-doc__top">
        <div className="ds-night-card ds-night-glass ds-night-lit">
          <div className="ds-night-card__in">
            <h1>Stories</h1>
            {source === 'live' ? (
              <p className="ds-night-tally">
                <strong>{total.toLocaleString('en-US')}</strong> {total === 1 ? 'story' : 'stories'}
              </p>
            ) : null}
            {fresh && lastAdded ? (
              <p className="ds-night-delta">
                {fresh.week > 0
                  ? `${fresh.week.toLocaleString('en-US')} added in the last 7 days, latest `
                  : 'Last added '}
                <time dateTime={fresh.last}>{ADDED_DAY.format(lastAdded)}</time>
              </p>
            ) : null}
            <NightPlace />
          </div>
        </div>
      </header>

      <div className="ds-night-doc__sheet">
        <div className="ds-stories__wrap">
          {front?.lead ? (
            <section className="ds-stories-covers" aria-label="Chapters">
              <ChapterCover item={front.lead} lead />
              {front.covers.map((item) => (
                <ChapterCover key={item.slug} item={item} />
              ))}
            </section>
          ) : null}

          {front && pager.rows.length === 0 ? null : (
            <section
              className="ds-stories-browse"
              data-first={front ? undefined : 'true'}
              {...(front
                ? { 'aria-labelledby': 'stories-list-title' }
                : { 'aria-label': 'All stories' })}
            >
              {front ? (
                <header className="ds-stories-head">
                  <h2 className="ds-stories-head__title" id="stories-list-title">
                    More stories
                  </h2>
                </header>
              ) : null}
              {toolbar}
              {echoes.length > 0 ? (
                <div className="ds-stories-echoes">
                  {echoes.map((echo) => (
                    <Chip key={echo.key} href={echo.href} removable label={echo.label}>
                      {echo.label}
                    </Chip>
                  ))}
                  {hasActiveNarrowing(query) ? (
                    <a className="ds-stories-echoes__clear" href="/stories">
                      Clear all
                    </a>
                  ) : null}
                </div>
              ) : null}

              <div className="ds-stories-paper">
                {notice.body.length > 0 ? (
                  <div className="ds-stories-notice">
                    <Notice
                      tone={source === 'unavailable' ? 'warning' : 'note'}
                      title={notice.title}
                    >
                      {notice.body}
                    </Notice>
                    {source === 'live' && items.length > 0 ? (
                      <a className="ds-night-btn is-primary" href="/stories">
                        Show all stories
                      </a>
                    ) : null}
                  </div>
                ) : (
                  <ul className="ds-stories-list">
                    {pager.rows.map((item) => (
                      <StoryRow key={item.slug} item={item} />
                    ))}
                  </ul>
                )}
              </div>

              {pager.pageCount > 1 ? (
                <nav className="ds-stories-pager" aria-label="Stories pages">
                  {pager.previousHref === undefined ? (
                    <span />
                  ) : (
                    <a className="ds-night-btn" href={pager.previousHref} rel="prev">
                      Previous
                    </a>
                  )}
                  <span className="ds-stories-pager__at">{`Page ${pager.page} of ${pager.pageCount}`}</span>
                  {pager.nextHref === undefined ? (
                    <span />
                  ) : (
                    <a className="ds-night-btn" href={pager.nextHref} rel="next">
                      Next
                    </a>
                  )}
                </nav>
              ) : null}
            </section>
          )}
        </div>
      </div>
    </main>
  );
}

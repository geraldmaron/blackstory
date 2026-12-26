/**
 * Stories index at `/stories`: ground-up Archive Paper Monograph index.
 * Obsidian editorial opener dissolving into textured Archive Paper chapter gallery & ruled ledger.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faBookOpen, faXmark } from '@fortawesome/free-solid-svg-icons';
import { Notice } from '@repo/ui';
import { buildStaticPageMetadata } from '../../../lib/seo/metadata-builders';
import { listPublicStoryListItems } from '../../../lib/stories/source';
import {
  listPublicTags,
  resolvePublicTagSlug,
  slugifyPublicTag,
} from '../../../lib/editorial/public-taxonomy';
import '../../../components/story/story-attribution.css';
import { listedOnStories, storyHref } from '../../../lib/stories/story-routes';
import { frontSafeCover } from '../../../lib/stories/cover-safety';
import {
  buildStoriesFront,
  filterItems,
  hasActiveNarrowing,
  paginateStories,
  parseStoriesQuery,
  showsFront,
  sortItems,
  storiesHref,
  storiesNotice,
  STORY_SORT_KEYS,
  STORY_SORT_LABELS,
} from '../stories-index';

void React;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/stories',
  title: 'Stories',
  description:
    'Evidence-led long-form stories from the BlackStory archive: history pinned to place and record, with every figure and claim cited inline.',
});

type StoriesPageProps = {
  readonly searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type StoryListItem = Awaited<ReturnType<typeof listPublicStoryListItems>>['items'][number];

function ChapterCard({
  item,
  lead = false,
}: {
  readonly item: StoryListItem;
  readonly lead?: boolean;
}) {
  const safeCover = frontSafeCover(item);
  const showCover = Boolean(safeCover);
  return (
    <Link
      href={storyHref(item)}
      prefetch={false}
      className={
        lead && showCover
          ? 'bs-story-card bs-story-card--lead bs-story-card--lead-cover'
          : lead
            ? 'bs-story-card bs-story-card--lead'
            : 'bs-story-card'
      }
      style={{
        background: 'var(--bs-folio-surface)',
        border: '1px solid var(--bs-folio-rule-strong)',
        borderTop: lead ? '3px solid var(--bs-copper)' : '1px solid var(--bs-folio-rule-strong)',
        padding: lead ? 28 : 22,
        textDecoration: 'none',
        color: 'inherit',
        gridColumn: lead ? '1 / -1' : undefined,
      }}
    >
      {safeCover ? (
        <div
          style={{
            aspectRatio: lead ? '16 / 10' : '16 / 9',
            overflow: 'hidden',
            background: 'var(--bs-ink)',
            border: '1px solid var(--bs-folio-rule)',
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- external archival image; avoids Vercel Image Optimization spend */}
          <img
            src={safeCover.url}
            alt={safeCover.alt || item.title}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </div>
      ) : null}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 14,
        }}
      >
        <div>
          <p className="bs-kicker bs-kicker--light" style={{ marginBottom: 8 }}>
            <span>{item.eraLabel || 'Chapter'}</span>
            {item.placeLabel ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.placeLabel}</span>
              </>
            ) : null}
          </p>
          <h2
            style={{
              margin: '0 0 10px',
              fontFamily: 'var(--ds-font-display), system-ui, sans-serif',
              fontSize: lead ? 'var(--ds-text-display-2)' : 'var(--ds-text-title)',
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: '-0.02em',
              color: 'var(--bs-folio-text)',
            }}
          >
            {item.title}
          </h2>
          <p
            className={lead ? undefined : 'bs-story-card__summary--clamped'}
            style={{
              margin: 0,
              fontFamily: 'var(--ds-font-editorial), Georgia, serif',
              fontSize: lead ? 'var(--ds-text-editorial)' : 'var(--ds-text-body-sm)',
              lineHeight: 1.55,
              color: 'var(--bs-folio-muted)',
            }}
          >
            {item.summary}
          </p>
          {(item.tags ?? []).length > 0 ? (
            <div className="bs-tag-list" style={{ marginTop: 12 }} aria-label="Story topics">
              {(item.tags ?? []).slice(0, 3).map((tag) => (
                <span key={tag} className="bs-tag-pill bs-tag-pill--static">
                  {tag}
                </span>
              ))}
            </div>
          ) : null}
        </div>
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            fontFamily: 'var(--ds-font-mono), monospace',
            fontSize: 'var(--ds-text-micro)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'var(--bs-folio-accent)',
          }}
        >
          <span>Read chapter</span>
          <FontAwesomeIcon icon={faArrowRight} className="bs-ico" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export default async function StoriesIndexPage({ searchParams }: StoriesPageProps) {
  const query = parseStoriesQuery(await searchParams);
  const [all, publicTags] = await Promise.all([listPublicStoryListItems(), listPublicTags()]);
  const { source } = all;
  const items = all.items.filter(listedOnStories);
  const filtered = sortItems(filterItems(items, query), query.sort);
  const notice = storiesNotice(source, items.length, filtered.length);

  // Build browsable topic filter chips from published stories (ordered by frequency then label).
  const topicCounts = new Map<string, { label: string; slug: string; count: number }>();
  for (const item of items) {
    for (const rawTag of item.tags ?? []) {
      const slug = resolvePublicTagSlug(rawTag, publicTags);
      if (!slug) continue;
      const existing = topicCounts.get(slug);
      if (existing) {
        existing.count += 1;
      } else {
        const canonical = publicTags.find((t) => t.slug === slug);
        topicCounts.set(slug, { label: canonical?.label ?? rawTag, slug, count: 1 });
      }
    }
  }
  const browsableTopics = [...topicCounts.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, 12);
  const activeTagSlug = query.tag ? resolvePublicTagSlug(query.tag, publicTags) : '';

  const front = source === 'live' && showsFront(query) ? buildStoriesFront(filtered) : undefined;
  const pager = paginateStories(front ? front.rest : filtered, query);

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

  return (
    <main id="main" className="bs-surface bs-surface--obsidian">
      <header className="bs-opener">
        <div className="bs-opener__inner">
          <p className="bs-kicker">
            <FontAwesomeIcon
              icon={faBookOpen}
              className="bs-ico bs-ico--copper"
              aria-hidden="true"
            />
            <span>Reading · Essays & Chapters</span>
          </p>
          <h1 className="bs-opener__title">Stories</h1>
          <p className="bs-opener__lede">
            A record can tell you a school stood on a corner from 1921 to 1967. It takes a story to
            explain why it closed, or who decided. Every chapter here is written from the archive
            with its sources cited inline.
          </p>
          <div className="bs-opener__meta">
            <span>{items.length} published pieces</span>
            <span>
              <Link
                href="/presidents"
                style={{ color: 'var(--bs-sand)', textDecoration: 'underline' }}
              >
                Presidents series
              </Link>
            </span>
          </div>
        </div>
      </header>
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__layout bs-folio__layout--wide">
          <div>
            {source === 'live' && browsableTopics.length > 0 ? (
              <nav className="bs-topic-bar" aria-label="Filter stories by topic">
                <span className="bs-topic-bar__label">Topics</span>
                <Link
                  href={storiesHref({ ...query, tag: '', page: 1 })}
                  prefetch={false}
                  className={`bs-tag-pill ${!activeTagSlug ? 'bs-tag-pill--active' : 'bs-tag-pill--light'}`}
                >
                  All stories
                </Link>
                {browsableTopics.map((topic) => {
                  const isActive =
                    activeTagSlug === topic.slug || slugifyPublicTag(query.tag) === topic.slug;
                  return (
                    <Link
                      key={topic.slug}
                      href={storiesHref({
                        ...query,
                        tag: isActive ? '' : topic.slug,
                        page: 1,
                      })}
                      prefetch={false}
                      className={`bs-tag-pill ${isActive ? 'bs-tag-pill--active' : 'bs-tag-pill--light'}`}
                      aria-current={isActive ? 'true' : undefined}
                    >
                      {topic.label} ({topic.count})
                    </Link>
                  );
                })}
                {activeTagSlug ? (
                  <Link
                    href={`/topics/${activeTagSlug}`}
                    prefetch={false}
                    className="bs-btn bs-btn--sm bs-btn--light"
                    style={{ marginLeft: 'auto' }}
                  >
                    View full topic hub
                  </Link>
                ) : null}
              </nav>
            ) : null}

            {front?.lead ? (
              <section className="bs-section" aria-label="Featured chapters">
                <div className="bs-section__head">
                  <h2 className="bs-section__title">Featured chapters</h2>
                  <span className="bs-section__meta">Longform stories</span>
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                    gap: 20,
                  }}
                >
                  <ChapterCard item={front.lead} lead />
                  {front.covers.map((item) => (
                    <ChapterCard key={item.slug} item={item} />
                  ))}
                </div>
              </section>
            ) : null}

            {front && pager.rows.length === 0 ? null : (
              <section className="bs-section" aria-label="All stories">
                <div className="bs-section__head">
                  <h2 className="bs-section__title">{front ? 'More stories' : 'All stories'}</h2>
                  {source === 'live' && items.length > 0 ? (
                    <nav
                      aria-label="Sort stories"
                      style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}
                    >
                      {sort.map((option) => (
                        <Link
                          key={option.key}
                          href={option.href}
                          prefetch={false}
                          className={`bs-btn bs-btn--sm ${option.current ? 'bs-btn--primary' : 'bs-btn--light'}`}
                          aria-current={option.current ? 'true' : undefined}
                        >
                          {option.label}
                        </Link>
                      ))}
                    </nav>
                  ) : null}
                </div>

                {echoes.length > 0 ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 20 }}>
                    {echoes.map((echo) => (
                      <Link
                        key={echo.key}
                        href={echo.href}
                        className="bs-btn bs-btn--sm bs-btn--light"
                      >
                        <span>{echo.label}</span>
                        <FontAwesomeIcon icon={faXmark} className="bs-ico" aria-hidden="true" />
                      </Link>
                    ))}
                    {hasActiveNarrowing(query) ? (
                      <Link href="/stories" className="bs-btn bs-btn--sm bs-btn--primary">
                        Clear all
                      </Link>
                    ) : null}
                  </div>
                ) : null}

                {notice.body.length > 0 ? (
                  <Notice tone={source === 'unavailable' ? 'warning' : 'note'} title={notice.title}>
                    <p>{notice.body}</p>
                    {source === 'live' && hasActiveNarrowing(query) ? (
                      <p style={{ marginTop: 12 }}>
                        <Link className="bs-btn bs-btn--primary" href="/stories">
                          Show every story
                        </Link>
                      </p>
                    ) : null}
                  </Notice>
                ) : (
                  <>
                    <ul className="bs-ledger-list">
                      {pager.rows.map((item) => (
                        <li key={item.slug} className="bs-ledger-item">
                          <Link href={storyHref(item)} prefetch={false} className="bs-ledger-link">
                            <span className="bs-ledger-title">{item.title}</span>
                            <span className="bs-ledger-meta">
                              {[item.eraLabel, item.placeLabel].filter(Boolean).join(' · ')}
                            </span>
                            <p className="bs-ledger-summary">{item.summary}</p>
                            {(item.tags ?? []).length > 0 ? (
                              <span
                                className="bs-tag-list"
                                style={{ marginTop: 8 }}
                                aria-label="Story topics"
                              >
                                {(item.tags ?? []).slice(0, 3).map((tag) => (
                                  <span key={tag} className="bs-tag-pill bs-tag-pill--static">
                                    {tag}
                                  </span>
                                ))}
                              </span>
                            ) : null}
                          </Link>
                        </li>
                      ))}
                    </ul>

                    {pager.pageCount > 1 ? (
                      <nav
                        aria-label="Stories pagination"
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginTop: 28,
                          gap: 12,
                        }}
                      >
                        {pager.previousHref ? (
                          <Link
                            className="bs-btn bs-btn--light"
                            href={pager.previousHref}
                            rel="prev"
                          >
                            Previous
                          </Link>
                        ) : (
                          <span />
                        )}
                        <span className="bs-section__meta">
                          Page {pager.page} of {pager.pageCount}
                        </span>
                        {pager.nextHref ? (
                          <Link className="bs-btn bs-btn--light" href={pager.nextHref} rel="next">
                            Next
                          </Link>
                        ) : (
                          <span />
                        )}
                      </nav>
                    ) : null}
                  </>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

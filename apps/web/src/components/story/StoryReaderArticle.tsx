/**
 * Shared client-safe reader presentation for all 7 story layouts (`article`, `chapter`, `entry`,
 * `visual_essay`, `dossier`, `timeline`, `profile`) and `layoutConfig` options (`heroStyle`/
 * `coverPosture`, `showToc`, `showReadingTime`, `accentMode`).
 *
 * Used identically on:
 * - Public SSR `/stories/[slug]` and `/presidents/[slug]` (with server `FigureEmbed`, `MapInsetMoment`, JSON-LD, and `StoryEnd`)
 * - Time-boxed public preview `/stories/preview/[token]`
 * - Admin revision preview `/admin/stories/[slug]/preview`
 * - Instant client-side Studio Live Preview (in-memory draft rendering as you type)
 */
import React from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faBookOpen,
  faCalendarDay,
  faClock,
  faLocationDot,
  faPenToSquare,
} from '@fortawesome/free-solid-svg-icons';
import {
  resolveStoryHeroStyle,
  resolveStoryLayout,
  type PublicContributorProjectionDoc,
  type PublicTagProjectionDoc,
  type StoryLayout,
  type StoryLayoutConfigDoc,
} from '@repo/schemas/public-stories';
import type { DocumentLink } from '../../lib/stories/document-links';
import type { HydratedStory } from '../../lib/stories/hydrate';
import { extractChapterHeadings } from '../../lib/stories/heading-anchors';
import { estimateStoryReadingTime } from '../../lib/stories/reading-time';
import { resolveStoryHeroImage } from '../../lib/stories/cover-safety';
import { COLLECTION_ROUTES } from '../../lib/stories/story-routes';
import { splitLede } from './story-text';
import { StoryBody, type StoryFigureRenderer, type StoryMapInsetRenderer } from './StoryBody';
import { StoryFigure } from './StoryFigure';
import { StoryReferences } from './StoryReferences';
import { StoryAuthorCards, StoryBylineLinks, StoryTopicPills } from './StoryAttribution';
import './story-layouts.css';

void React;

const LAYOUT_DISPLAY_LABEL: Record<StoryLayout, string> = {
  article: 'Feature article',
  chapter: 'Monograph chapter',
  entry: 'Archive entry',
  visual_essay: 'Visual essay',
  dossier: 'Research dossier',
  timeline: 'Chronology',
  profile: 'Subject profile',
};

export type StoryReaderArticleProps = {
  readonly story: HydratedStory;
  readonly base?: string;
  readonly publicContributors: ReadonlyMap<string, PublicContributorProjectionDoc>;
  readonly publicTags: readonly PublicTagProjectionDoc[];
  readonly documentLinks?: ReadonlyMap<string, DocumentLink> | undefined;
  readonly renderFigure?: StoryFigureRenderer;
  readonly renderMapInset?: StoryMapInsetRenderer;
  readonly isPresident?: boolean;
  readonly openerExtras?: React.ReactNode;
  readonly openerActions?: React.ReactNode;
  readonly mainPrefix?: React.ReactNode;
  readonly tocPrefix?: React.ReactNode;
  readonly endSection?: React.ReactNode;
  readonly previewBanner?: React.ReactNode;
};

function formatDate(iso: string): string {
  const date = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        timeZone: 'UTC',
      });
}

function resolveAccentSurface(
  layout: StoryLayout,
  config: StoryLayoutConfigDoc | undefined,
  isPresident: boolean,
): 'obsidian' | 'paper' {
  if (isPresident) return 'obsidian';
  if (config?.accentMode === 'obsidian') return 'obsidian';
  if (config?.accentMode === 'paper') return 'paper';
  if (layout === 'entry' || layout === 'article' || layout === 'dossier' || layout === 'profile') {
    return 'paper';
  }
  return 'obsidian';
}

function resolveTocDefault(layout: StoryLayout, config: StoryLayoutConfigDoc | undefined): boolean {
  if (typeof config?.showToc === 'boolean') return config.showToc;
  return layout === 'chapter' || layout === 'dossier' || layout === 'timeline';
}

function resolveReadingTimeVisible(
  layout: StoryLayout,
  config: StoryLayoutConfigDoc | undefined,
): boolean {
  if (typeof config?.showReadingTime === 'boolean') return config.showReadingTime;
  return layout === 'article' || layout === 'chapter' || layout === 'dossier';
}

export function StoryReaderArticle({
  story,
  base = '/stories',
  publicContributors,
  publicTags,
  documentLinks,
  renderFigure,
  renderMapInset,
  isPresident = false,
  openerExtras,
  openerActions,
  mainPrefix,
  tocPrefix,
  endSection,
  previewBanner,
}: StoryReaderArticleProps) {
  const { doc } = story;
  const layout = isPresident ? 'profile' : resolveStoryLayout(doc);
  const layoutConfig = doc.layoutConfig;
  const accentSurface = resolveAccentSurface(layout, layoutConfig, isPresident);
  const heroStyle =
    isPresident && doc.format === 'entry' ? 'split' : resolveStoryHeroStyle(layout, layoutConfig);
  const noun = doc.format === 'entry' ? 'entry' : 'chapter';
  const isEntry = noun === 'entry';

  const headings = extractChapterHeadings(story.blocks);
  const hasSources = story.references.length > 0;
  const wantsToc = resolveTocDefault(layout, layoutConfig);
  const showTocRail =
    wantsToc && (headings.length > 0 || Boolean(tocPrefix) || (layout === 'dossier' && hasSources));
  const readingStats = estimateStoryReadingTime(story.blocks, doc.summary);
  const showReadingTime = resolveReadingTimeVisible(layout, layoutConfig);
  const lede = splitLede(doc.summary);
  const hero = heroStyle === 'none' ? undefined : resolveStoryHeroImage(doc);
  const collection = doc.collection;

  const backHref = collection
    ? (COLLECTION_ROUTES[collection.id] ??
      `/stories?collection=${encodeURIComponent(collection.id)}`)
    : '/stories';

  const heroFigure = hero ? (
    heroStyle === 'split' || heroStyle === 'inset' ? (
      <div
        className={heroStyle === 'inset' ? 'bs-opener__inset-frame' : 'bs-opener__portrait-frame'}
      >
        <StoryFigure image={hero} width={heroStyle === 'inset' ? 240 : 480} eager />
      </div>
    ) : (
      <div className="bs-story-hero-banner">
        <StoryFigure image={hero} eager />
      </div>
    )
  ) : null;

  return (
    <div
      className={`bs-surface ${accentSurface === 'obsidian' ? 'bs-surface--obsidian' : 'bs-surface--paper'} bs-story-presentation`}
      data-story-layout={layout}
      data-accent-mode={accentSurface}
      data-hero-style={heroStyle}
    >
      {previewBanner}

      <article>
        <header
          className={accentSurface === 'obsidian' ? 'bs-opener' : 'bs-opener bs-opener--paper'}
        >
          <div className="bs-opener__inner">
            <nav className="bs-dossier-crumb" aria-label="Breadcrumb">
              <Link href={backHref} prefetch={false}>
                <FontAwesomeIcon
                  icon={faArrowLeft}
                  className="bs-ico"
                  style={{ marginRight: 6 }}
                  aria-hidden="true"
                />
                {collection ? collection.label : 'Reading'}
              </Link>
              {collection?.positionLabel ? (
                <>
                  <span aria-hidden="true">/</span>
                  <span>{collection.positionLabel}</span>
                </>
              ) : null}
              {!isEntry && doc.placeLabel ? (
                <>
                  <span aria-hidden="true">/</span>
                  <span>
                    <FontAwesomeIcon
                      icon={faLocationDot}
                      className="bs-ico bs-ico--copper"
                      style={{ marginRight: 5 }}
                      aria-hidden="true"
                    />
                    {doc.placeLabel}
                  </span>
                </>
              ) : null}
              {layout === 'dossier' || layout === 'timeline' || layout === 'visual_essay' ? (
                <>
                  <span aria-hidden="true">/</span>
                  <span>{LAYOUT_DISPLAY_LABEL[layout]}</span>
                </>
              ) : null}
            </nav>

            <div
              className={
                hero && (heroStyle === 'split' || heroStyle === 'inset')
                  ? heroStyle === 'inset'
                    ? 'bs-opener__split bs-opener__split--inset'
                    : 'bs-opener__split'
                  : layout === 'visual_essay'
                    ? 'bs-opener__essay-head'
                    : undefined
              }
            >
              <div>
                {doc.eraLabel ? (
                  <p
                    className={
                      accentSurface === 'paper' ? 'bs-kicker bs-kicker--light' : 'bs-kicker'
                    }
                  >
                    {!isPresident ? (
                      <FontAwesomeIcon
                        icon={faCalendarDay}
                        className="bs-ico bs-ico--copper"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span>{doc.eraLabel}</span>
                  </p>
                ) : null}
                <h1 className="bs-opener__title">{doc.title || 'Untitled story'}</h1>
                {lede.dek ? <p className="bs-opener__lede">{lede.dek}</p> : null}
                {lede.rest ? <p className="bs-opener__sublede">{lede.rest}</p> : null}

                {layout === 'dossier' ? (
                  <dl className="bs-dossier-grid" aria-label="Dossier profile">
                    <div>
                      <dt>Period</dt>
                      <dd>{doc.eraLabel || 'Unassigned'}</dd>
                    </div>
                    <div>
                      <dt>Place</dt>
                      <dd>{doc.placeLabel || 'Unassigned'}</dd>
                    </div>
                    <div>
                      <dt>Sources</dt>
                      <dd>{story.references.length}</dd>
                    </div>
                    <div>
                      <dt>Linked records</dt>
                      <dd>{doc.relatedEntityIds.length}</dd>
                    </div>
                  </dl>
                ) : null}

                {layout === 'profile' && (doc.placeLabel || doc.eraLabel) ? (
                  <dl className="bs-dossier-grid bs-profile-grid" aria-label="Subject summary">
                    {doc.eraLabel ? (
                      <div>
                        <dt>Dates</dt>
                        <dd>{doc.eraLabel}</dd>
                      </div>
                    ) : null}
                    {doc.placeLabel ? (
                      <div>
                        <dt>Location</dt>
                        <dd>{doc.placeLabel}</dd>
                      </div>
                    ) : null}
                    <div>
                      <dt>Classification</dt>
                      <dd>{LAYOUT_DISPLAY_LABEL.profile}</dd>
                    </div>
                  </dl>
                ) : null}
              </div>

              {hero && (heroStyle === 'split' || heroStyle === 'inset') ? heroFigure : null}
            </div>

            {openerExtras}

            <div
              className="bs-opener__meta"
              style={{ justifyContent: 'space-between', alignItems: 'center' }}
            >
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: '10px 22px',
                  alignItems: 'center',
                }}
              >
                {hasSources ? (
                  <a href="#sources" className="bs-opener__meta-link">
                    <FontAwesomeIcon
                      icon={faBookOpen}
                      className="bs-ico"
                      style={{ marginRight: 6 }}
                      aria-hidden="true"
                    />
                    {story.references.length}{' '}
                    {story.references.length === 1 ? 'cited source' : 'cited sources'}
                  </a>
                ) : null}
                {showReadingTime ? (
                  <span className="bs-opener__reading-time">
                    <FontAwesomeIcon
                      icon={faClock}
                      className="bs-ico"
                      style={{ marginRight: 6 }}
                      aria-hidden="true"
                    />
                    {readingStats.label}
                  </span>
                ) : null}
                {!isPresident || doc.contributors.length > 0 ? (
                  <StoryBylineLinks contributors={doc.contributors} profiles={publicContributors} />
                ) : null}
                {doc.publishedAt ? (
                  <span>
                    Updated{' '}
                    <time dateTime={doc.updatedAt ?? doc.publishedAt}>
                      {formatDate(doc.updatedAt ?? doc.publishedAt)}
                    </time>
                  </span>
                ) : null}
              </div>

              <div className="bs-opener__actions">
                {openerActions}
                {base === '/stories' || base === '/presidents' ? (
                  <Link href="/corrections" className="bs-btn bs-btn--sm">
                    <FontAwesomeIcon icon={faPenToSquare} className="bs-ico" aria-hidden="true" />
                    <span>Report an error</span>
                  </Link>
                ) : null}
              </div>
            </div>

            <StoryTopicPills
              tags={doc.tags}
              publicTags={publicTags}
              surface={accentSurface === 'obsidian' ? 'dark' : 'light'}
            />

            {hero && heroStyle === 'banner' ? heroFigure : null}
          </div>
        </header>

        {accentSurface === 'obsidian' ? <div className="bs-dissolve" aria-hidden="true" /> : null}

        <div className="bs-folio">
          <div className="bs-folio__bar">
            <span className="bs-kicker bs-kicker--light" style={{ margin: 0 }}>
              {isPresident ? 'Presidential record & reading folio' : LAYOUT_DISPLAY_LABEL[layout]}
            </span>
            {!isPresident ? (
              <div className="bs-folio__bar-meta">
                {doc.eraLabel ? <span>{doc.eraLabel}</span> : null}
                {doc.eraLabel && showReadingTime ? <span aria-hidden="true">·</span> : null}
                {showReadingTime ? <span>{readingStats.label}</span> : null}
                {(doc.eraLabel || showReadingTime) && hasSources ? (
                  <span aria-hidden="true">·</span>
                ) : null}
                {hasSources ? (
                  <span>
                    {story.references.length}{' '}
                    {story.references.length === 1 ? 'cited source' : 'cited sources'}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>

          <div
            className={
              showTocRail ? 'bs-folio__layout' : 'bs-folio__layout bs-folio__layout--single'
            }
          >
            <div className="bs-folio__main">
              {mainPrefix}
              <div className="bs-prose">
                <StoryBody
                  story={story}
                  documentLinks={documentLinks}
                  numerals={layout === 'chapter' || layout === 'timeline'}
                  {...(renderFigure ? { renderFigure } : {})}
                  {...(renderMapInset ? { renderMapInset } : {})}
                />

                {hasSources ? (
                  <section className="bs-section" id="sources">
                    <div className="bs-section__head">
                      <h2 className="bs-section__title" id="sources-heading">
                        Sources
                      </h2>
                      <span className="bs-section__meta">
                        {story.references.length}{' '}
                        {story.references.length === 1 ? 'reference' : 'references'}
                      </span>
                    </div>
                    <StoryReferences references={story.references} headingId="sources-heading" />
                  </section>
                ) : null}

                <StoryAuthorCards contributors={doc.contributors} profiles={publicContributors} />

                {endSection ? <div className="bs-section">{endSection}</div> : null}
              </div>
            </div>

            {showTocRail ? (
              <aside className="bs-folio__rail" aria-label="Contents">
                <div className="bs-folio__card">
                  <p className="bs-folio__card-title">
                    {layout === 'timeline'
                      ? 'Chronology'
                      : layout === 'dossier'
                        ? 'Dossier contents'
                        : `In this ${noun}`}
                  </p>
                  <ol className="bs-folio__toc">
                    {tocPrefix}
                    {headings.map((heading) => (
                      <li key={heading.id}>
                        <a href={`#${heading.id}`} className="bs-folio__toc-link">
                          {heading.text}
                        </a>
                      </li>
                    ))}
                    {hasSources ? (
                      <li className="bs-folio__toc-footer">
                        <a href="#sources" className="bs-folio__toc-sources">
                          Sources ({story.references.length})
                        </a>
                      </li>
                    ) : null}
                  </ol>
                  {documentLinks?.size ? (
                    <div className="bs-folio__toc-footer">
                      <p className="bs-folio__card-title">Shared documents</p>
                      {[...documentLinks].map(([id, link]) => (
                        <a key={id} className="bs-folio__toc-link" href={'#document-' + id}>
                          {link.label}
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              </aside>
            ) : null}
          </div>
        </div>
      </article>
    </div>
  );
}

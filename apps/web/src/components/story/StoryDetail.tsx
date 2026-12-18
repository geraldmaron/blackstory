/**
 * Ground-up Editorial Monograph layout for `/stories/[slug]` and `/presidents/[slug]`.
 * Obsidian opener (with native Presidential Vectors on `/presidents/[slug]`) dissolving
 * seamlessly into textured Archive Paper reading folio with 68ch Newsreader measure,
 * sticky chapter rail, inline figures, numbered sources, and cited archive records.
 * Emits schema.org Article JSON-LD only.
 */
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faBookOpen,
  faCalendarDay,
  faLocationDot,
  faPenToSquare,
} from '@fortawesome/free-solid-svg-icons';
import { assertNeverClaimReview } from '@repo/domain';
import { Notice } from '@repo/ui';
import { FigureEmbed } from '../data/figures/FigureEmbed';
import { isFigureId } from '../data/figures/figure-ids';
import { RecordCite } from '../patterns/RecordCite';
import { PresidentialProfileVectors } from '../presidents/PresidentialProfileVectors';
import '../presidents/presidents-profile.css';
import { buildPresidentialEraContext } from '../../lib/presidents/presidential-context';
import { getPresidentialScoreBreakdown } from '../../lib/presidents/presidential-scorecards';
import { formatSignedScore } from '../../lib/presidents/presidential-scoring';
import { StoryBody } from './StoryBody';
import { StoryEnd } from './StoryEnd';
import { StoryFigure } from './StoryFigure';
import { StoryReferences } from './StoryReferences';
import { StoryRecords } from './story-records';
import { splitLede } from './story-text';
import type { HydratedStory } from '../../lib/stories/hydrate';
import { extractChapterHeadings } from '../../lib/stories/heading-anchors';
import {
  resolveStory,
  listPublicStoryListItems,
  sharedDocumentLinks,
} from '../../lib/stories/source';
import { nextInCollection, prevInCollection, sortItems } from '../../app/stories/stories-index';
import { storyCitedEntities } from '../../lib/release/build-cites-edge';
import { listPublicEntityViewsByIds } from '../../lib/public-data/source';
import { IMPLICIT_AUTHOR_NAME } from '../../lib/stories/byline';
import { listPublicContributors, listPublicTags } from '../../lib/editorial/public-taxonomy';
import { StoryAuthorCards, StoryBylineLinks, StoryTopicPills } from './StoryAttribution';
import { absolutePublicUrl } from '../../lib/seo/metadata-builders';
import { COLLECTION_ROUTES, storyBasePath, storyHref } from '../../lib/stories/story-routes';

export type StoryRouteBase = string;

export async function storyMetadata(slug: string) {
  const result = await resolveStory(slug);
  if (!result.story) return { title: 'Story not found' };
  const { doc } = result.story;
  return {
    title: doc.title,
    description: doc.summary,
    alternates: { canonical: storyHref(doc) },
  };
}

export async function storySlugsUnder(base: StoryRouteBase): Promise<readonly string[]> {
  const { items } = await listPublicStoryListItems();
  return items.filter((item) => storyBasePath(item) === base).map((item) => item.slug);
}

function buildStoryJsonLd(story: HydratedStory) {
  const { doc } = story;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: doc.title,
    description: doc.summary,
    datePublished: doc.publishedAt,
    ...(doc.updatedAt ? { dateModified: doc.updatedAt } : {}),
    '@id': absolutePublicUrl(storyHref(doc)),
    url: absolutePublicUrl(storyHref(doc)),
    mainEntityOfPage: absolutePublicUrl(storyHref(doc)),
    ...(doc.collection
      ? { isPartOf: { '@type': 'CreativeWorkSeries', name: doc.collection.label } }
      : {}),
    author: doc.contributors.some((c) => c.roles.includes('author'))
      ? doc.contributors
          .filter((c) => c.roles.includes('author'))
          .map((c) => ({
            '@type': c.kind === 'person' ? 'Person' : 'Organization',
            name: c.name,
            url: absolutePublicUrl(`/authors/${c.id}`),
          }))
      : [
          {
            '@type': 'Organization',
            name: IMPLICIT_AUTHOR_NAME,
            url: absolutePublicUrl('/authors/neo'),
          },
        ],
    ...(doc.heroImage ? { image: doc.heroImage.url } : {}),
  };
  assertNeverClaimReview(jsonLd);
  return jsonLd;
}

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

export async function StoryDetail({
  slug,
  base,
}: {
  readonly slug: string;
  readonly base: StoryRouteBase;
}) {
  const result = await resolveStory(slug);

  if (result.source === 'unavailable') {
    return (
      <main id="main" className="bs-surface bs-surface--paper">
        <div className="bs-folio">
          <div className="bs-folio__layout bs-folio__layout--single">
            <Notice tone="warning" title="This story is unavailable">
              The live record could not be reached, so this story cannot be shown right now. Reload
              to try again, or <Link href={base}>go back to the list</Link>.
            </Notice>
          </div>
        </div>
      </main>
    );
  }

  if (!result.story) notFound();
  const story = result.story;
  const { doc } = story;
  const home = storyBasePath(doc);
  if (home !== base) {
    if (base === '/stories') permanentRedirect(storyHref(doc));
    notFound();
  }
  const jsonLd = buildStoryJsonLd(story);

  const noun = doc.format === 'entry' ? 'entry' : 'chapter';
  const isEntry = noun === 'entry';
  const headings = extractChapterHeadings(story.blocks);

  const [{ items }, publicContributors, publicTags] = await Promise.all([
    listPublicStoryListItems(),
    listPublicContributors(),
    listPublicTags(),
  ]);
  const contributorMap = new Map(publicContributors.map((c) => [c.id, c] as const));
  const links = !isEntry && base === '/stories' ? await sharedDocumentLinks(story) : undefined;
  const collection = doc.collection;
  const next = collection ? nextInCollection(items, collection.id, collection.position) : undefined;
  const previous = collection
    ? prevInCollection(items, collection.id, collection.position)
    : undefined;
  const members = collection
    ? sortItems(
        items.filter((item) => item.collection?.id === collection.id),
        'collection',
      )
    : [];
  const nextIndex = next ? members.findIndex((item) => item.slug === next.slug) : -1;
  const chapters = sortItems(
    items.filter((item) => (item.format ?? 'chapter') === 'chapter' && item.slug !== doc.slug),
    'newest',
  ).slice(0, 2);

  const linkedRecords = storyCitedEntities(doc);
  const citedRead =
    linkedRecords.size > 0
      ? await listPublicEntityViewsByIds([...linkedRecords.keys()]).catch(() => ({
          data: [],
          source: 'failed' as const,
        }))
      : { data: [], source: 'none' as const };

  const lede = splitLede(doc.summary);
  const hero = doc.heroImage;
  const hasSources = story.references.length > 0;

  const isPresident = base === '/presidents';
  const presidentEntry = isPresident
    ? (buildPresidentialEraContext([story], 1789, new Date().getFullYear()).entries[0] ?? null)
    : null;
  const presidentScorecard = presidentEntry
    ? getPresidentialScoreBreakdown(presidentEntry.slug)
    : undefined;
  const presidentEntityId = isPresident ? `ent_${doc.slug.replace(/-/g, '_')}_001` : null;
  const presidentArchiveRecord = presidentEntityId
    ? (await listPublicEntityViewsByIds([presidentEntityId])).data[0]
    : undefined;

  const backHref = collection
    ? (COLLECTION_ROUTES[collection.id] ??
      `/stories?collection=${encodeURIComponent(collection.id)}`)
    : '/stories';

  return (
    <main id="main" className="bs-surface bs-surface--obsidian">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

      <article>
        {/* Obsidian Monograph Opener */}
        <header className="bs-opener">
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
            </nav>

            <div className={hero && isEntry ? 'bs-opener__split' : undefined}>
              <div>
                {doc.eraLabel ? (
                  <p className="bs-kicker">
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
                <h1 className="bs-opener__title">{doc.title}</h1>
                <p className="bs-opener__lede">{lede.dek}</p>
                {lede.rest ? <p className="bs-opener__sublede">{lede.rest}</p> : null}
              </div>

              {hero && isEntry ? (
                <div className="bs-opener__portrait-frame">
                  <StoryFigure image={hero} width={240} eager />
                </div>
              ) : null}
            </div>

            {presidentScorecard ? (
              <div className="bs-pres-opener-strip" aria-label="Presidential impact summary">
                <div className="bs-pres-opener-strip__score">
                  <span className="bs-pres-opener-strip__label">Impact score</span>
                  <strong className="bs-pres-opener-strip__val">
                    {formatSignedScore(presidentScorecard.netIndex)}
                  </strong>
                  <span className="bs-pres-opener-strip__split">
                    +{presidentScorecard.advances} advances / -{presidentScorecard.harms} harms
                    across {presidentScorecard.eraApplicableCount} era areas
                  </span>
                </div>
                {presidentScorecard.enslavementFlag === 'enslaved_in_office' ||
                presidentScorecard.enslavementFlag === 'enslaved_before_office' ? (
                  <span className="bs-pres-opener-strip__flag">
                    {presidentScorecard.enslavementFlag === 'enslaved_in_office'
                      ? 'Enslaved people while in office'
                      : 'Enslaved people prior to office'}
                  </span>
                ) : null}
                <a href="#impact-scorecard" className="bs-pres-opener-strip__link">
                  Inspect 12-area scorecard
                </a>
                {presidentArchiveRecord ? (
                  <Link
                    href={`/entity/${presidentArchiveRecord.id}`}
                    className="bs-pres-opener-strip__link"
                  >
                    Archive record
                  </Link>
                ) : null}
              </div>
            ) : null}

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
                  <a href="#sources" style={{ color: 'var(--bs-sand)', textDecoration: 'none' }}>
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
                {!isPresident || doc.contributors.length > 0 ? (
                  <StoryBylineLinks contributors={doc.contributors} profiles={contributorMap} />
                ) : null}
                <span>
                  Updated{' '}
                  <time dateTime={doc.updatedAt ?? doc.publishedAt}>
                    {formatDate(doc.updatedAt ?? doc.publishedAt)}
                  </time>
                </span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                <RecordCite
                  title={doc.title}
                  url={absolutePublicUrl(storyHref(doc))}
                  published={doc.updatedAt ?? doc.publishedAt}
                  accessed={new Date().toISOString()}
                />
                <Link href="/corrections" className="bs-btn">
                  <FontAwesomeIcon icon={faPenToSquare} className="bs-ico" aria-hidden="true" />
                  <span>Report an error</span>
                </Link>
              </div>
            </div>

            <StoryTopicPills tags={doc.tags} publicTags={publicTags} surface="dark" />

            {hero && !isEntry ? (
              <div style={{ marginTop: 32, border: '1px solid var(--bs-rule-dark)' }}>
                <StoryFigure image={hero} eager />
              </div>
            ) : null}
          </div>
        </header>

        {/* Smooth Tonal Dissolve into Textured Archive Paper Reading Folio */}
        <div className="bs-dissolve" aria-hidden="true" />
        <div className="bs-folio">
          <div className="bs-folio__bar">
            <span className="bs-kicker bs-kicker--light" style={{ margin: 0 }}>
              {isPresident ? 'Presidential record & reading folio' : 'Story'}
            </span>
            {!isPresident ? (
              <div className="bs-folio__bar-meta">
                {doc.eraLabel ? <span>{doc.eraLabel}</span> : null}
                {doc.eraLabel && hasSources ? <span aria-hidden="true">·</span> : null}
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
              headings.length > 0 || presidentEntry
                ? 'bs-folio__layout'
                : 'bs-folio__layout bs-folio__layout--single'
            }
          >
            <div className="bs-folio__main">
              {presidentEntry ? <PresidentialProfileVectors entry={presidentEntry} /> : null}
              <div className="bs-prose">
                <StoryBody
                  story={story}
                  documentLinks={links}
                  numerals
                  renderFigure={({ figureId, writtenAsOf, fallback }) =>
                    isFigureId(figureId) ? (
                      <FigureEmbed
                        id={figureId}
                        fallback={fallback}
                        {...(writtenAsOf ? { writtenAsOf } : {})}
                      />
                    ) : undefined
                  }
                />

                {hasSources ? (
                  <section className="bs-section" id="sources">
                    <div className="bs-section__head">
                      <h2 className="bs-section__title" id="sources-heading">
                        Sources
                      </h2>
                      <span className="bs-section__meta">{story.references.length} references</span>
                    </div>
                    <StoryReferences references={story.references} headingId="sources-heading" />
                  </section>
                ) : null}

                <StoryAuthorCards contributors={doc.contributors} profiles={contributorMap} />

                <div className="bs-section">
                  <StoryEnd
                    next={next}
                    previous={previous}
                    collectionLabel={collection?.label}
                    nextPosition={
                      nextIndex >= 0 ? `${nextIndex + 1} of ${members.length}` : undefined
                    }
                    chapters={chapters}
                    records={
                      <StoryRecords
                        noun={noun}
                        slug={doc.slug}
                        linked={linkedRecords}
                        records={citedRead.data}
                        source={citedRead.source}
                      />
                    }
                  />
                </div>
              </div>
            </div>

            {headings.length > 0 || presidentEntry ? (
              <aside className="bs-folio__rail" aria-label="Contents">
                <div className="bs-folio__card">
                  <p className="bs-folio__card-title">In this {noun}</p>
                  <ol className="bs-folio__toc">
                    {presidentEntry ? (
                      <li>
                        <a href="#impact-scorecard" className="bs-folio__toc-link">
                          12-area impact scorecard
                        </a>
                      </li>
                    ) : null}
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
                  {links?.size ? (
                    <div className="bs-folio__toc-footer">
                      <p className="bs-folio__card-title">Shared documents</p>
                      {[...links].map(([id, link]) => (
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
    </main>
  );
}

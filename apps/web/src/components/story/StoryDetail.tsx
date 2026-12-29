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
import { faPen } from '@fortawesome/free-solid-svg-icons';
import { brandOpenGraph, PRODUCT_NAME } from '@repo/config';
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
import { StoryEnd } from './StoryEnd';
import { StoryReaderArticle } from './StoryReaderArticle';
import { renderServerMapInset } from './render-server-embeds';
import { StoryRecords } from './story-records';
import type { HydratedStory } from '../../lib/stories/hydrate';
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
import { absolutePublicUrl } from '../../lib/seo/metadata-builders';
import { frontSafeCover, resolveStoryHeroImage } from '../../lib/stories/cover-safety';
import { storyBasePath, storyHref } from '../../lib/stories/story-routes';

export type StoryRouteBase = string;

export async function storyMetadata(slug: string) {
  const result = await resolveStory(slug);
  if (!result.story) return { title: 'Story not found' };
  const { doc } = result.story;
  const canonical = storyHref(doc);
  const cover = frontSafeCover(doc);
  const ogImage = cover?.url ?? brandOpenGraph('dark');
  const ogAlt = cover?.alt ?? `${doc.title} · ${PRODUCT_NAME}`;
  return {
    title: doc.title,
    description: doc.summary,
    alternates: { canonical },
    openGraph: {
      type: 'article' as const,
      siteName: PRODUCT_NAME,
      title: doc.title,
      description: doc.summary,
      url: absolutePublicUrl(canonical),
      images: [{ url: ogImage, alt: ogAlt }],
    },
    twitter: {
      card: 'summary_large_image' as const,
      title: doc.title,
      description: doc.summary,
      images: [ogImage],
    },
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
    ...(resolveStoryHeroImage(doc) ? { image: resolveStoryHeroImage(doc)!.url } : {}),
  };
  assertNeverClaimReview(jsonLd);
  return jsonLd;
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

  return (
    <main id="main">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
      <StoryReaderArticle
        story={story}
        base={base}
        publicContributors={contributorMap}
        publicTags={publicTags}
        documentLinks={links}
        isPresident={isPresident}
        renderMapInset={renderServerMapInset}
        renderFigure={({ figureId, writtenAsOf, fallback }) =>
          isFigureId(figureId) ? (
            <FigureEmbed
              id={figureId}
              fallback={fallback}
              {...(writtenAsOf ? { writtenAsOf } : {})}
            />
          ) : undefined
        }
        openerExtras={
          presidentScorecard ? (
            <div className="bs-pres-opener-strip" aria-label="Presidential impact summary">
              <div className="bs-pres-opener-strip__score">
                <span className="bs-pres-opener-strip__label">Structural score</span>
                <strong className="bs-pres-opener-strip__val">
                  {formatSignedScore(presidentScorecard.structural.netIndex)}
                </strong>
                <span className="bs-pres-opener-strip__split">
                  +{presidentScorecard.structural.advances} adv / -
                  {presidentScorecard.structural.harms} harm · {presidentScorecard.documentedCount}/
                  {presidentScorecard.eraApplicableCount} areas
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
                Impact scorecard
              </a>
              {presidentArchiveRecord ? (
                <Link
                  href={`/entity/${presidentArchiveRecord.id}`}
                  className="bs-pres-opener-strip__link"
                >
                  <FontAwesomeIcon icon={faPen} className="bs-ico" aria-hidden="true" /> Archive
                  record
                </Link>
              ) : null}
            </div>
          ) : null
        }
        openerActions={
          <RecordCite
            title={doc.title}
            url={absolutePublicUrl(storyHref(doc))}
            published={doc.updatedAt ?? doc.publishedAt}
            accessed={new Date().toISOString()}
          />
        }
        mainPrefix={presidentEntry ? <PresidentialProfileVectors entry={presidentEntry} /> : null}
        tocPrefix={
          presidentEntry ? (
            <li>
              <a href="#impact-scorecard" className="bs-folio__toc-link">
                12-area impact scorecard
              </a>
            </li>
          ) : null
        }
        endSection={
          <StoryEnd
            next={next}
            previous={previous}
            collectionLabel={collection?.label}
            nextPosition={nextIndex >= 0 ? `${nextIndex + 1} of ${members.length}` : undefined}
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
        }
      />
    </main>
  );
}

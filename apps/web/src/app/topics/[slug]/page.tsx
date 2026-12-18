/**
 * Unified Public Topic & Tag Hub (`/topics/[slug]`).
 * Unites tagged Stories and Archive Records under one canonical subject label.
 * Enforces PROTECTED-EXPERIENCES.md P-02: explicitly states that shared filing labels
 * never imply a historical relationship between separate records.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft, faTag } from '@fortawesome/free-solid-svg-icons';
import { getTopicLabel, isValidTopicId } from '@repo/domain/taxonomy/topics';
import {
  listPublicTags,
  resolvePublicTopic,
  slugifyPublicTag,
} from '../../../lib/editorial/public-taxonomy';
import { listPublicEntityViewsByIds } from '../../../lib/public-data/source';
import { listPublicStoryListItems } from '../../../lib/stories/source';
import { storyHref } from '../../../lib/stories/story-routes';
import { storiesHref } from '../../stories/stories-index';
import '../../../components/story/story-attribution.css';

export const dynamic = 'force-dynamic';

type TopicPageProps = {
  readonly params: Promise<{ slug: string }>;
};

async function loadTopicHub(rawSlug: string) {
  const cleanSlug = slugifyPublicTag(rawSlug);
  if (!cleanSlug) return null;

  const [resolved, allTags, { items: allStories }] = await Promise.all([
    resolvePublicTopic(cleanSlug),
    listPublicTags(),
    listPublicStoryListItems(),
  ]);

  const registryTopicId = cleanSlug.replace(/-/g, '_');
  const isRegistryTopic = isValidTopicId(registryTopicId);
  const registryLabel = isRegistryTopic ? getTopicLabel(registryTopicId) : undefined;

  const matchedStories = allStories.filter((story) => {
    if (resolved?.storyIds.includes(story.id)) return true;
    return (story.tags ?? []).some((tagLabel) => {
      const tagSlug = slugifyPublicTag(tagLabel);
      if (tagSlug === cleanSlug) return true;
      if (resolved) {
        if (tagSlug === resolved.tag.slug) return true;
        if (resolved.tag.aliases.some((alias) => slugifyPublicTag(alias) === tagSlug)) return true;
      }
      return false;
    });
  });

  if (!resolved && matchedStories.length === 0 && !isRegistryTopic) {
    return null;
  }

  const label =
    resolved?.tag.label ??
    registryLabel ??
    matchedStories.flatMap((s) => s.tags ?? []).find((t) => slugifyPublicTag(t) === cleanSlug) ??
    cleanSlug.replace(/-/g, ' ');

  const entityIds = resolved?.entityIds.slice(0, 60) ?? [];
  const entitiesRead =
    entityIds.length > 0
      ? await listPublicEntityViewsByIds(entityIds).catch(() => ({ data: [] }))
      : { data: [] };

  const featuredTopics = allTags
    .filter((tag) => tag.slug !== (resolved?.tag.slug ?? cleanSlug) && tag.featured)
    .slice(0, 10);

  return {
    slug: resolved?.tag.slug ?? cleanSlug,
    label,
    category: resolved?.tag.category ?? 'subject',
    description: resolved?.tag.description ?? '',
    aliases: resolved?.tag.aliases ?? [],
    stories: matchedStories,
    entities: entitiesRead.data,
    totalEntities: resolved?.entityIds.length ?? 0,
    registryTopicId: isRegistryTopic ? registryTopicId : null,
    featuredTopics,
  };
}

export async function generateMetadata({ params }: TopicPageProps): Promise<Metadata> {
  const { slug } = await params;
  const hub = await loadTopicHub(slug);
  if (!hub) return { title: 'Topic not found' };
  return {
    title: `${hub.label} · Topic`,
    description:
      hub.description || `Stories and archive records filed under ${hub.label} on BlackStory.`,
    alternates: { canonical: `/topics/${hub.slug}` },
  };
}

export default async function TopicHubPage({ params }: TopicPageProps) {
  const { slug } = await params;
  const hub = await loadTopicHub(slug);
  if (!hub) notFound();

  return (
    <main id="main" className="bs-surface bs-surface--obsidian">
      <header className="bs-opener">
        <div className="bs-opener__inner">
          <nav className="bs-dossier-crumb" aria-label="Breadcrumb">
            <Link href="/stories" prefetch={false}>
              <FontAwesomeIcon
                icon={faArrowLeft}
                className="bs-ico"
                style={{ marginRight: 6 }}
                aria-hidden="true"
              />
              Stories
            </Link>
            <span aria-hidden="true">/</span>
            <span>Topics</span>
            <span aria-hidden="true">/</span>
            <span>{hub.label}</span>
          </nav>

          <p className="bs-kicker">
            <FontAwesomeIcon icon={faTag} className="bs-ico bs-ico--copper" aria-hidden="true" />
            <span>{hub.category.replaceAll('_', ' ')}</span>
          </p>
          <h1 className="bs-opener__title">{hub.label}</h1>
          {hub.description ? <p className="bs-opener__lede">{hub.description}</p> : null}

          <div className="bs-opener__meta" style={{ marginTop: 18 }}>
            <span>
              {hub.stories.length} {hub.stories.length === 1 ? 'story' : 'stories'}
            </span>
            <span>
              {hub.totalEntities.toLocaleString()} archive{' '}
              {hub.totalEntities === 1 ? 'record' : 'records'}
            </span>
            {hub.aliases.length > 0 ? <span>Also filed as: {hub.aliases.join(', ')}</span> : null}
          </div>
        </div>
      </header>

      <div className="bs-dissolve" aria-hidden="true" />

      <div className="bs-folio">
        <div className="bs-folio__layout bs-folio__layout--wide">
          <div>
            <p className="bs-filing-note">
              <strong>Subject filing label.</strong> Stories and records grouped here share a
              catalog topic for browsing. Sharing a tag does not imply a historical relationship
              between separate entries.
            </p>

            <section className="bs-section" aria-labelledby="topic-stories-heading">
              <div className="bs-section__head">
                <h2 className="bs-section__title" id="topic-stories-heading">
                  Stories
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="bs-section__meta">
                    {hub.stories.length} {hub.stories.length === 1 ? 'story' : 'stories'}
                  </span>
                  {hub.stories.length > 0 ? (
                    <Link
                      href={storiesHref({ tag: hub.slug })}
                      prefetch={false}
                      className="bs-btn bs-btn--sm bs-btn--light"
                    >
                      Filter in Stories
                    </Link>
                  ) : null}
                </div>
              </div>

              {hub.stories.length === 0 ? (
                <p style={{ color: 'var(--bs-folio-muted)', margin: 0 }}>
                  No published stories carry this topic yet.
                </p>
              ) : (
                <ul className="bs-ledger-list">
                  {hub.stories.map((story) => (
                    <li key={story.slug} className="bs-ledger-item">
                      <Link href={storyHref(story)} prefetch={false} className="bs-ledger-link">
                        <span className="bs-ledger-title">{story.title}</span>
                        <span className="bs-ledger-meta">
                          {[story.eraLabel, story.placeLabel].filter(Boolean).join(' · ')}
                        </span>
                        <p className="bs-ledger-summary">{story.summary}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bs-section" aria-labelledby="topic-records-heading">
              <div className="bs-section__head">
                <h2 className="bs-section__title" id="topic-records-heading">
                  Archive records
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="bs-section__meta">
                    {hub.totalEntities > hub.entities.length
                      ? `Showing ${hub.entities.length} of ${hub.totalEntities.toLocaleString()}`
                      : `${hub.entities.length} ${hub.entities.length === 1 ? 'record' : 'records'}`}
                  </span>
                  {hub.registryTopicId ? (
                    <Link
                      href={`/records?topic=${encodeURIComponent(hub.registryTopicId)}`}
                      prefetch={false}
                      className="bs-btn bs-btn--sm bs-btn--light"
                    >
                      Open in Records index
                    </Link>
                  ) : null}
                </div>
              </div>

              {hub.entities.length === 0 ? (
                <p style={{ color: 'var(--bs-folio-muted)', margin: 0 }}>
                  {hub.registryTopicId ? (
                    <>
                      Browse records tagged with this topic in the{' '}
                      <Link href={`/records?topic=${encodeURIComponent(hub.registryTopicId)}`}>
                        Records index
                      </Link>
                      .
                    </>
                  ) : (
                    'No archive records are linked to this topic in the current release yet.'
                  )}
                </p>
              ) : (
                <ul className="bs-ledger-list">
                  {hub.entities.map((entity) => (
                    <li key={entity.id} className="bs-ledger-item">
                      <Link
                        href={`/entity/${entity.id}`}
                        prefetch={false}
                        className="bs-ledger-link"
                      >
                        <span className="bs-ledger-title">{entity.displayName}</span>
                        <span className="bs-ledger-meta">
                          {[
                            String(entity.kind).replaceAll('_', ' '),
                            entity.locationLabel || entity.jurisdictionLabel,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        {entity.summary ? (
                          <p className="bs-ledger-summary">{entity.summary}</p>
                        ) : null}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {hub.featuredTopics.length > 0 ? (
              <section className="bs-section" aria-labelledby="more-topics-heading">
                <div className="bs-section__head">
                  <h2 className="bs-section__title" id="more-topics-heading">
                    Featured topics
                  </h2>
                </div>
                <ul className="bs-tag-list">
                  {hub.featuredTopics.map((topic) => (
                    <li key={topic.slug}>
                      <Link
                        href={`/topics/${topic.slug}`}
                        prefetch={false}
                        className="bs-tag-pill bs-tag-pill--light"
                      >
                        {topic.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}

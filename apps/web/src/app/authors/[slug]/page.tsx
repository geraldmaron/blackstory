/**
 * Public Author & Contributor Profile (`/authors/[slug]`).
 * Obsidian opener dissolving into textured Archive Paper reading folio.
 * Emits schema.org Person (or Organization for editorial identities) JSON-LD only.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowLeft,
  faArrowUpRightFromSquare,
  faLocationDot,
} from '@fortawesome/free-solid-svg-icons';
import { assertNeverClaimReview } from '@repo/domain';
import {
  fallbackContributorProfile,
  resolvePublicContributor,
  storiesForContributor,
} from '../../../lib/editorial/public-taxonomy';
import { absolutePublicUrl } from '../../../lib/seo/metadata-builders';
import { listPublicStoryListItems } from '../../../lib/stories/source';
import { storyHref } from '../../../lib/stories/story-routes';
import '../../../components/story/story-attribution.css';

export const dynamic = 'force-dynamic';

type AuthorPageProps = {
  readonly params: Promise<{ slug: string }>;
};

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BS';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

async function loadAuthorPageData(slug: string) {
  const [profile, { items: stories }] = await Promise.all([
    resolvePublicContributor(slug),
    listPublicStoryListItems(),
  ]);
  const credits = storiesForContributor(slug, stories);

  if (profile) {
    return { profile, credits };
  }

  // If the author is credited on a published story before release_contributors is populated,
  // build a safe public profile from the story's released credit snapshot.
  const creditMatch = stories
    .flatMap((story) => story.contributors)
    .find((contributor) => contributor.id === slug);
  if (creditMatch) {
    return { profile: fallbackContributorProfile(creditMatch), credits };
  }
  if (slug === 'neo' && credits.length > 0) {
    return {
      profile: fallbackContributorProfile({ id: 'neo', name: 'Neo', kind: 'editorial' }),
      credits,
    };
  }
  return null;
}

export async function generateMetadata({ params }: AuthorPageProps): Promise<Metadata> {
  const { slug } = await params;
  const data = await loadAuthorPageData(slug);
  if (!data) return { title: 'Author not found' };
  const { profile } = data;
  const description =
    profile.shortBio.trim() ||
    profile.biography.trim().slice(0, 160) ||
    `Published stories and editorial contributions by ${profile.name} on BlackStory.`;
  return {
    title: profile.name,
    description,
    alternates: { canonical: `/authors/${profile.id}` },
  };
}

export default async function AuthorProfilePage({ params }: AuthorPageProps) {
  const { slug } = await params;
  const data = await loadAuthorPageData(slug);
  if (!data) notFound();

  const { profile, credits } = data;
  const bioParagraphs = (profile.biography || profile.shortBio)
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': profile.kind === 'person' ? 'Person' : 'Organization',
    name: profile.name,
    url: absolutePublicUrl(`/authors/${profile.id}`),
    ...(profile.displayTitle ? { jobTitle: profile.displayTitle } : {}),
    ...(profile.shortBio || profile.biography
      ? { description: profile.shortBio || profile.biography }
      : {}),
    ...(profile.avatar ? { image: profile.avatar.url } : {}),
    ...(profile.links.length > 0 ? { sameAs: profile.links.map((link) => link.url) } : {}),
  };
  assertNeverClaimReview(jsonLd);

  const coauthoredCount = credits.filter((c) => c.isCoauthored).length;

  return (
    <main id="main" className="bs-surface bs-surface--obsidian">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />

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
            <span>Authors</span>
            <span aria-hidden="true">/</span>
            <span>{profile.name}</span>
          </nav>

          <div className="bs-author-hero">
            <div className="bs-author-hero__avatar" aria-hidden="true">
              {profile.avatar ? (
                /* eslint-disable-next-line @next/next/no-img-element -- released archival portrait */
                <img src={profile.avatar.url} alt="" />
              ) : (
                initialsOf(profile.name)
              )}
            </div>
            <div>
              <p className="bs-kicker">
                <span>
                  {profile.kind === 'editorial'
                    ? 'BlackStory Editorial Identity'
                    : 'BlackStory Contributor'}
                </span>
                {profile.location ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      <FontAwesomeIcon
                        icon={faLocationDot}
                        className="bs-ico bs-ico--copper"
                        style={{ marginRight: 5 }}
                        aria-hidden="true"
                      />
                      {profile.location}
                    </span>
                  </>
                ) : null}
              </p>
              <h1 className="bs-opener__title">{profile.name}</h1>
              {profile.displayTitle ? (
                <p className="bs-opener__lede" style={{ marginBottom: 10 }}>
                  {profile.displayTitle}
                </p>
              ) : null}
              {profile.shortBio ? <p className="bs-opener__sublede">{profile.shortBio}</p> : null}

              <div className="bs-opener__meta" style={{ marginTop: 18 }}>
                <span>
                  {credits.length} published {credits.length === 1 ? 'piece' : 'pieces'}
                </span>
                {coauthoredCount > 0 ? <span>{coauthoredCount} co-authored</span> : null}
                {profile.links.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      color: 'var(--bs-sand)',
                      textDecoration: 'underline',
                    }}
                  >
                    <span>{link.label}</span>
                    <FontAwesomeIcon
                      icon={faArrowUpRightFromSquare}
                      className="bs-ico"
                      aria-hidden="true"
                    />
                  </a>
                ))}
              </div>

              {profile.expertiseTags.length > 0 ? (
                <nav aria-label="Areas of coverage" style={{ marginTop: 16 }}>
                  <ul className="bs-tag-list">
                    {profile.expertiseTags.map((tag) => (
                      <li key={tag.slug}>
                        <Link
                          href={`/topics/${tag.slug}`}
                          className="bs-tag-pill bs-tag-pill--dark"
                          prefetch={false}
                        >
                          {tag.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <div className="bs-dissolve" aria-hidden="true" />

      <div className="bs-folio">
        <div className="bs-folio__layout bs-folio__layout--wide">
          <div>
            {bioParagraphs.length > 0 ? (
              <section className="bs-section" aria-labelledby="author-bio-heading">
                <div className="bs-section__head">
                  <h2 className="bs-section__title" id="author-bio-heading">
                    Biography
                  </h2>
                </div>
                <div style={{ maxWidth: '68ch' }}>
                  {bioParagraphs.map((paragraph, index) => (
                    <p
                      key={index}
                      style={{
                        margin: index === 0 ? '0 0 14px' : '14px 0',
                        fontFamily: 'var(--ds-font-editorial), Georgia, serif',
                        fontSize: 17.5,
                        lineHeight: 1.65,
                        color: 'var(--bs-folio-text)',
                      }}
                    >
                      {paragraph}
                    </p>
                  ))}
                </div>
              </section>
            ) : null}

            <section className="bs-section" aria-labelledby="author-work-heading">
              <div className="bs-section__head">
                <h2 className="bs-section__title" id="author-work-heading">
                  Published work
                </h2>
                <span className="bs-section__meta">
                  {credits.length} {credits.length === 1 ? 'contribution' : 'contributions'}
                </span>
              </div>

              {credits.length === 0 ? (
                <p style={{ color: 'var(--bs-folio-muted)', margin: 0 }}>
                  No published stories carry this byline in the current release yet.
                </p>
              ) : (
                <ul className="bs-ledger-list">
                  {credits.map(({ story, roleLabels }) => (
                    <li key={story.slug} className="bs-ledger-item">
                      <Link href={storyHref(story)} prefetch={false} className="bs-ledger-link">
                        <span className="bs-ledger-title">{story.title}</span>
                        <span className="bs-ledger-meta">
                          {[roleLabels.join(' & '), story.eraLabel, story.placeLabel]
                            .filter(Boolean)
                            .join(' · ')}
                        </span>
                        <p className="bs-ledger-summary">{story.summary}</p>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

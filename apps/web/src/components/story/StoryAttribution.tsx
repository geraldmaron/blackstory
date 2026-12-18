import React from 'react';
import Link from 'next/link';
import type {
  PublicContributorProjectionDoc,
  PublicTagProjectionDoc,
  StoryContributorDoc,
  StoryContributorRole,
} from '@repo/schemas';
import {
  contributorRoleLabels,
  fallbackContributorProfile,
  resolvePublicTagSlug,
} from '../../lib/editorial/taxonomy-helpers';
import { IMPLICIT_AUTHOR_NAME } from '../../lib/stories/byline';
import './story-attribution.css';

void React;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'BS';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ''}${parts[parts.length - 1]![0] ?? ''}`.toUpperCase();
}

function LinkedContributors({
  people,
  profiles,
  showAvatar = false,
}: {
  readonly people: readonly StoryContributorDoc[];
  readonly profiles: ReadonlyMap<string, PublicContributorProjectionDoc>;
  readonly showAvatar?: boolean;
}) {
  return (
    <>
      {people.map((person, index) => {
        const profile = profiles.get(person.id);
        const sep = index === 0 ? null : index === people.length - 1 ? ' and ' : ', ';
        return (
          <React.Fragment key={person.id}>
            {sep}
            <Link href={`/authors/${person.id}`} className="bs-byline__link" prefetch={false}>
              {showAvatar ? (
                <span className="bs-byline__avatar" aria-hidden="true">
                  {profile?.avatar ? (
                    /* eslint-disable-next-line @next/next/no-img-element -- released archival portrait */
                    <img src={profile.avatar.url} alt="" />
                  ) : (
                    initials(person.name)
                  )}
                </span>
              ) : null}
              <span>{person.name}</span>
            </Link>
          </React.Fragment>
        );
      })}
    </>
  );
}

const SECONDARY_ROLES: readonly { readonly role: StoryContributorRole; readonly prefix: string }[] =
  [
    { role: 'researcher', prefix: 'Research by' },
    { role: 'editor', prefix: 'Edited by' },
    { role: 'fact_checker', prefix: 'Fact-checked by' },
    { role: 'visual_editor', prefix: 'Visuals by' },
  ];

export function StoryBylineLinks({
  contributors,
  profiles,
}: {
  readonly contributors: readonly StoryContributorDoc[];
  readonly profiles: ReadonlyMap<string, PublicContributorProjectionDoc>;
}) {
  const authors = contributors.filter((c) => c.roles.includes('author'));
  const displayAuthors: StoryContributorDoc[] =
    authors.length > 0
      ? authors
      : [{ id: 'neo', name: IMPLICIT_AUTHOR_NAME, kind: 'editorial', roles: ['author'] }];

  const secondaryGroups = SECONDARY_ROLES.map(({ role, prefix }) => ({
    role,
    prefix,
    people: contributors.filter((c) => c.roles.includes(role)),
  })).filter((group) => group.people.length > 0);

  return (
    <span className="bs-byline">
      <span className="bs-byline__group">
        <span>By</span>
        <LinkedContributors people={displayAuthors} profiles={profiles} showAvatar />
      </span>
      {secondaryGroups.map((group) => (
        <span key={group.role} className="bs-byline__group">
          <span aria-hidden="true">·</span>
          <span>{group.prefix}</span>
          <LinkedContributors people={group.people} profiles={profiles} />
        </span>
      ))}
    </span>
  );
}

export function StoryTopicPills({
  tags,
  publicTags,
  surface = 'dark',
}: {
  readonly tags: readonly string[];
  readonly publicTags: readonly PublicTagProjectionDoc[];
  readonly surface?: 'dark' | 'light';
}) {
  if (tags.length === 0) return null;
  const pillClass =
    surface === 'dark' ? 'bs-tag-pill bs-tag-pill--dark' : 'bs-tag-pill bs-tag-pill--light';
  return (
    <nav aria-label="Story topics" style={{ marginTop: surface === 'dark' ? 16 : 0 }}>
      <ul className="bs-tag-list">
        {tags.map((label) => {
          const slug = resolvePublicTagSlug(label, publicTags);
          if (!slug) return null;
          return (
            <li key={`${slug}-${label}`}>
              <Link href={`/topics/${slug}`} className={pillClass} prefetch={false}>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

export function StoryAuthorCards({
  contributors,
  profiles,
}: {
  readonly contributors: readonly StoryContributorDoc[];
  readonly profiles: ReadonlyMap<string, PublicContributorProjectionDoc>;
}) {
  const effective: StoryContributorDoc[] =
    contributors.length > 0
      ? [...contributors]
      : [{ id: 'neo', name: IMPLICIT_AUTHOR_NAME, kind: 'editorial', roles: ['author'] }];
  const authorsCount = effective.filter((c) => c.roles.includes('author')).length;
  const heading = effective.length === 1 ? 'About the author' : 'About the contributors';

  return (
    <section className="bs-section" aria-labelledby="story-authors-heading">
      <div className="bs-section__head">
        <h2 className="bs-section__title" id="story-authors-heading">
          {heading}
        </h2>
        <span className="bs-section__meta">
          {authorsCount > 1 ? `Co-authored by ${authorsCount} writers` : 'Attribution'}
        </span>
      </div>

      <div className="bs-author-cards">
        {effective.map((credit) => {
          const profile = profiles.get(credit.id) ?? fallbackContributorProfile(credit);
          const roleLabels = contributorRoleLabels(credit, authorsCount);
          const bioText = profile.shortBio.trim() || profile.biography.trim();
          return (
            <div key={credit.id} className="bs-author-card">
              <div className="bs-author-card__avatar" aria-hidden="true">
                {profile.avatar ? (
                  /* eslint-disable-next-line @next/next/no-img-element -- released archival portrait */
                  <img src={profile.avatar.url} alt="" />
                ) : (
                  initials(profile.name)
                )}
              </div>
              <div>
                <div className="bs-author-card__head">
                  <Link
                    href={`/authors/${profile.id}`}
                    className="bs-author-card__name"
                    prefetch={false}
                  >
                    {profile.name}
                  </Link>
                  <span className="bs-author-card__role">{roleLabels.join(' · ')}</span>
                </div>
                {profile.displayTitle || profile.location ? (
                  <p className="bs-author-card__title">
                    {[profile.displayTitle, profile.location].filter(Boolean).join(' · ')}
                  </p>
                ) : null}
                {bioText ? (
                  <p className="bs-author-card__bio">{bioText}</p>
                ) : (
                  <p className="bs-author-card__title" style={{ marginBottom: 0 }}>
                    View published work and credits on{' '}
                    <Link href={`/authors/${profile.id}`} prefetch={false}>
                      {profile.name}&rsquo;s author page
                    </Link>
                    .
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

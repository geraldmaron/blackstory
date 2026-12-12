/**
 * `/presidents`: Ground-up Presidential Exhibition & 12-Vector Impact Scorecard.
 * Ordered most recent to oldest (Donald Trump 45th & 47th first, Joe Biden 46th second,
 * down to George Washington 1st) with transparent, inspectable calculus and primary sources.
 */
import type { Metadata } from 'next';
import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faBuildingColumns } from '@fortawesome/free-solid-svg-icons';
import { Notice } from '@repo/ui';
import { buildStaticPageMetadata } from '../../../lib/seo/metadata-builders';
import { resolveStoryCollection } from '../../../lib/stories/source';
import { buildPresidentialEraContext } from '../../../lib/presidents/presidential-context';
import {
  IMPACT_VECTORS,
  sortPresidentsNewestFirst,
} from '../../../lib/presidents/presidential-scoring';
import {
  PRESIDENTIAL_SCORECARDS,
  getPresidentialScoreBreakdown,
} from '../../../lib/presidents/presidential-scorecards';
import { PresidentsGallery } from './PresidentsGallery';

void React;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/presidents',
  title: 'Presidents',
  description:
    'Every U.S. president, ordered from most recent to oldest, evaluated across 12 documented impact vectors on Black Americans with transparent scoring calculus and primary sources.',
});

export default async function PresidentsPage() {
  const stories = await resolveStoryCollection('presidents', { hydrateLinkedData: false });
  const thisYear = new Date().getFullYear();
  const context = buildPresidentialEraContext(stories, 1789, thisYear);
  const newestFirst = sortPresidentsNewestFirst(context.entries);

  const items = newestFirst.map((entry) => ({
    entry,
    scorecard: getPresidentialScoreBreakdown(entry.slug),
  }));

  const inOfficeEnslavers = PRESIDENTIAL_SCORECARDS.filter(
    (c) => c.enslavementFlag === 'enslaved_in_office',
  ).length;
  const totalEnslavers = PRESIDENTIAL_SCORECARDS.filter(
    (c) =>
      c.enslavementFlag === 'enslaved_in_office' || c.enslavementFlag === 'enslaved_before_office',
  ).length;
  const totalCitedActs = PRESIDENTIAL_SCORECARDS.reduce(
    (sum, card) => sum + card.assessments.length,
    0,
  );

  return (
    <main id="main" className="bs-surface bs-surface--obsidian">
      <header className="bs-opener">
        <div className="bs-opener__inner">
          <p className="bs-kicker">
            <FontAwesomeIcon
              icon={faBuildingColumns}
              className="bs-ico bs-ico--copper"
              aria-hidden="true"
            />
            <span>Presidential Archive · Most Recent to Oldest</span>
          </p>
          <h1 className="bs-opener__title">Presidents</h1>
          <p className="bs-opener__lede">
            Every U.S. president evaluated across 12 documented impact vectors affecting Black
            Americans: freedom, voting, civil rights, policing and incarceration, courts, housing
            and land, education and HBCUs, labor, federal funding, military protection, executive
            representation, and health. Every score is transparent, un-cancelled, and linked to
            primary sources.
          </p>
          <div className="bs-opener__meta">
            <span>{items.length} documented presidents</span>
            <span>{IMPACT_VECTORS.length} impact vectors</span>
            <span>{totalCitedActs} sourced vector assessments</span>
            <span>
              {totalEnslavers} enslaved people ({inOfficeEnslavers} in office)
            </span>
          </div>
        </div>
      </header>
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__bar">
          <span className="bs-kicker bs-kicker--light" style={{ margin: 0 }}>
            Presidential Impact Index
          </span>
          <div className="bs-folio__bar-meta">
            <span>Most recent first</span>
            <span aria-hidden="true">·</span>
            <span>{items.length} presidents</span>
          </div>
        </div>

        <div className="bs-folio__layout bs-folio__layout--wide">
          {items.length === 0 ? (
            <Notice tone="note" title="No president entries are available right now">
              The live presidential archive could not be loaded. Reload to try again.
            </Notice>
          ) : (
            <PresidentsGallery items={items} />
          )}
        </div>
      </div>
    </main>
  );
}

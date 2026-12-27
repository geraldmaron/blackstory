/**
 * `/lives`: single consolidated Archive Paper surface for Lives across the decades, combining
 * the milestone-led guided reader and the regional/decade evidence appendix (`#appendix`).
 */
import type { Metadata } from 'next';
import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClockRotateLeft } from '@fortawesome/free-solid-svg-icons';
import { LIVES_AREAS, LIVES_NATIONAL, LIVES_REGIONS } from '@repo/domain/statistics/lives';
import { absolutePublicUrl, buildStaticPageMetadata } from '../../lib/seo/metadata-builders';
import { emptyLivesAreaBundle, loadLivesAreaView } from '../../lib/lives/lives-source';
import {
  DEFAULT_LIVES_VIEW,
  buildLivesHref,
  type RawLivesSearchParams,
} from '../../lib/lives/lives-url-state';
import { parseLivesMilestone } from '../../lib/lives/lives-milestones';
import { LivesSourceNotice } from '../../components/lives/LivesSourceNotice';
import { LivesMilestoneExperience } from '../../components/lives/LivesMilestoneExperience';
import { resolveStoryCollection } from '../../lib/stories/source';
import {
  livesNarrativeSeriesId,
  mapLivesNarrativesToEras,
  renumberLivesNarrativeReferences,
} from '../../lib/lives/lives-narratives';
import { LivesFolioTabs, type LivesAreaEntry } from './LivesFolioTabs';
import './lives.css';

void React;

const DESCRIPTION =
  'How published counts described Black, white and Hispanic lives across regions and decades, with sourced voices, places, laws, and the limits of the record.';

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/lives',
  title: 'Lives across the decades',
  description: DESCRIPTION,
});

export default async function LivesIndexPage({
  searchParams,
}: {
  readonly searchParams: Promise<RawLivesSearchParams>;
}) {
  const raw = await searchParams;
  const milestone = parseLivesMilestone(raw.milestone);
  const [loadedAreas, storyCollection] = await Promise.all([
    Promise.all(LIVES_AREAS.map((area) => loadLivesAreaView(area.slug))),
    resolveStoryCollection(livesNarrativeSeriesId(milestone.key)),
  ]);

  const areas: LivesAreaEntry[] = LIVES_AREAS.map((area, index) => {
    const loaded = loadedAreas[index];
    return {
      slug: area.slug,
      bundle: loaded?.bundle ?? emptyLivesAreaBundle(area),
      source: loaded?.source ?? 'unreadable',
    };
  });
  const national = areas.find((entry) => entry.slug === LIVES_NATIONAL.slug) ?? areas[0]!;
  const mapping = mapLivesNarrativesToEras(storyCollection);
  for (const problem of mapping.problems) console.warn(`[lives] narrative: ${problem}`);
  const narratives = renumberLivesNarrativeReferences(mapping.byEraId);
  const frame = {
    origin: absolutePublicUrl('/').replace(/\/$/, ''),
    accessed: new Date().toISOString(),
  };

  return (
    <main id="main" className="bs-surface bs-surface--obsidian">
      <header className="bs-opener">
        <div className="bs-opener__inner">
          <p className="bs-kicker">
            <FontAwesomeIcon
              icon={faClockRotateLeft}
              className="bs-ico bs-ico--copper"
              aria-hidden="true"
            />
            <span>Timeline · Data & Voices</span>
          </p>
          <h1 className="bs-opener__title">Lives across the decades</h1>
          <p className="bs-opener__lede">
            One ordinary question, followed through the census, the rules in force, and the words of
            the people who lived it.
          </p>
          <nav
            aria-label="By region"
            style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 22 }}
          >
            {LIVES_REGIONS.map((region) => (
              <a
                key={region.slug}
                className="bs-btn bs-btn--sm"
                href={buildLivesHref(region.slug, DEFAULT_LIVES_VIEW)}
                title={region.summary}
              >
                {region.name}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__layout bs-folio__layout--wide">
          <div>
            <LivesFolioTabs
              areas={areas}
              frame={frame}
              readerSlot={
                <>
                  <LivesSourceNotice
                    source={national.source}
                    areaName={national.bundle.areaName}
                    retryHref="/lives"
                  />
                  <LivesMilestoneExperience
                    bundle={national.bundle}
                    milestone={milestone}
                    narratives={narratives}
                  />
                </>
              }
            />
          </div>
        </div>
      </div>
    </main>
  );
}

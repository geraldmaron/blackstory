/**
 * `/data`: census counts, a link into Lives, and published indicator series, with a sticky
 * contents list on desktop. Every figure names the series behind it and has its own page at
 * `/data/[figure]`.
 *
 * A bare `/data` paints at the top. `/data#lives` is the Lives section. Legacy `?s=lives` hops once
 * to `/lives`.
 */
import type { Metadata } from 'next';
import React from 'react';
import { permanentRedirect } from 'next/navigation';
import { buildStaticPageMetadata } from '../../lib/seo/metadata-builders';
import { NightPlace } from '../../components/night/NightPlace';
import { NightHold } from '../../components/night/NightHold';
import {
  buildLivesHref,
  parseLivesAreaSlug,
  parseLivesSearchParams,
  type RawLivesSearchParams,
} from '../../lib/lives/lives-url-state';
import { DATA_INTRO, DATA_PAGE_DESCRIPTION } from './data-copy';
import { DataSections } from './DataSections';
import { loadDataPageModel } from './load-data-page-model';
import { parseFigureViews } from '../../components/data/figures/registry';
import './data-page.css';

void React;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/data',
  title: 'Data',
  description: DATA_PAGE_DESCRIPTION,
});

function firstValue(raw: string | readonly string[] | undefined): string | undefined {
  if (raw === undefined) return undefined;
  return typeof raw === 'string' ? raw : raw[0];
}

export default async function DataPage({
  searchParams,
}: {
  readonly searchParams: Promise<RawLivesSearchParams>;
}) {
  const raw = await searchParams;
  // Retired hub/deep-link flag. Hash is the web-native section target; do not auto-scroll via JS.
  if ((firstValue(raw.s) ?? '').trim().toLowerCase() === 'lives') {
    permanentRedirect(buildLivesHref(parseLivesAreaSlug(raw), parseLivesSearchParams(raw)));
  }

  const model = await loadDataPageModel();
  const latest = model.latestCensus;

  return (
    <main className="ds-night-main ds-night-doc ds-data" id="main" data-band="short">
      {/* The band is the stage behind the page; the map to explore is the Archive's. */}
      <NightHold steer={false} />
      <header className="ds-night-doc__top">
        <div className="ds-night-card ds-night-glass ds-night-lit">
          <div className="ds-night-card__in">
            <p className="ds-night-eyebrow">Census and published indicators</p>
            <h1 className="ds-data__title">What the numbers show, and what they leave out</h1>
            <p className="ds-night-body">{DATA_INTRO.lede}</p>
            {latest === undefined ? null : (
              <p className="ds-night-tally">
                <strong>
                  {`${(latest.blackPopulation / 1_000_000).toLocaleString('en-US', { maximumFractionDigits: 1 })}M`}
                </strong>{' '}
                {latest.raceCategoryLabel}, counted in {latest.decade}
              </p>
            )}
            <dl className="ds-night-proof" aria-label="As of">
              <div>
                <dt>Census</dt>
                <dd>through {model.populationThrough}</dd>
              </div>
              {model.indicatorsAsOf ? (
                <div>
                  <dt>Series</dt>
                  <dd>as of {model.indicatorsAsOf}</dd>
                </div>
              ) : null}
            </dl>
            <NightPlace />
          </div>
        </div>
      </header>
      <div className="ds-night-doc__sheet">
        <DataSections
          figures={model.figures}
          populationThrough={model.populationThrough}
          {...(model.indicatorsAsOf ? { indicatorsAsOf: model.indicatorsAsOf } : {})}
          views={parseFigureViews(raw.view)}
        />
      </div>
    </main>
  );
}

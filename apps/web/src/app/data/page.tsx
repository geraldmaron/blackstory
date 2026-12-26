/**
 * `/data`: ground-up Du Bois-inspired Archive Paper data exhibit surface.
 */
import type { Metadata } from 'next';
import Link from 'next/link';
import React from 'react';
import { permanentRedirect } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCalendarDay, faChartColumn, faDatabase } from '@fortawesome/free-solid-svg-icons';
import { buildStaticPageMetadata } from '../../lib/seo/metadata-builders';
import {
  buildLivesHref,
  parseLivesAreaSlug,
  parseLivesSearchParams,
  type RawLivesSearchParams,
} from '../../lib/lives/lives-url-state';
import { DATA_FIGURE_GROUPS, DATA_INTRO, DATA_PAGE_DESCRIPTION } from './data-copy';
import { DataSections } from './DataSections';
import { loadDataExplorerModel } from './load-data-explorer-model';
import { loadDataPageModel } from './load-data-page-model';
import { loadRelationalEvidenceExhibits } from '../../lib/public-data/release-evidence-exhibits';
import { DataPageShell } from '../../components/data/DataPageShell';
import { parseFigureViews } from '../../components/data/figures/registry';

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
  if ((firstValue(raw.s) ?? '').trim().toLowerCase() === 'lives') {
    permanentRedirect(buildLivesHref(parseLivesAreaSlug(raw), parseLivesSearchParams(raw)));
  }

  const [model, explorerModel, relationalExhibits] = await Promise.all([
    loadDataPageModel(),
    loadDataExplorerModel(),
    loadRelationalEvidenceExhibits(),
  ]);
  const latest = model.latestCensus;
  const hubFigureIds = Object.values(DATA_FIGURE_GROUPS).flat();
  const drawnFigureCount = hubFigureIds.filter((id) => model.figures.includes(id)).length;
  const initialHasFigureView = Boolean(firstValue(raw.view)?.trim());

  return (
    <main id="main" className="bs-surface bs-surface--obsidian">
      <header className="bs-opener bs-opener--compact">
        <div className="bs-opener__inner">
          <p className="bs-kicker">
            <FontAwesomeIcon
              icon={faChartColumn}
              className="bs-ico bs-ico--copper"
              aria-hidden="true"
            />
            <span>Indicators · Census & Published Series</span>
          </p>
          <h1 className="bs-opener__title">
            Where doors opened for Black America, and where the gaps held
          </h1>
          <p className="bs-opener__lede">{DATA_INTRO.lede}</p>
          <div className="bs-opener__meta" aria-label="Published data coverage">
            {latest ? (
              <span>
                <FontAwesomeIcon
                  icon={faDatabase}
                  className="bs-ico bs-ico--copper"
                  style={{ marginRight: 6 }}
                  aria-hidden="true"
                />
                {`${(latest.blackPopulation / 1_000_000).toLocaleString('en-US', { maximumFractionDigits: 1 })}M`}{' '}
                {latest.raceCategoryLabel} ({latest.decade})
              </span>
            ) : null}
            <span>
              <FontAwesomeIcon
                icon={faCalendarDay}
                className="bs-ico bs-ico--sand"
                style={{ marginRight: 6 }}
                aria-hidden="true"
              />
              Census through {model.populationThrough}
            </span>
            {model.indicatorsAsOf ? <span>Series as of {model.indicatorsAsOf}</span> : null}
            <span>{drawnFigureCount} published figures</span>
            <span>
              <a href="#explorer" style={{ color: 'var(--bs-sand)', textDecoration: 'underline' }}>
                Interactive data studio
              </a>
            </span>
            <span>
              <a href="#exhibits" style={{ color: 'var(--bs-sand)', textDecoration: 'underline' }}>
                Relational evidence exhibits
              </a>
            </span>
            <span>
              <Link href="/lives" style={{ color: 'var(--bs-sand)', textDecoration: 'underline' }}>
                Lives across the decades
              </Link>
            </span>
          </div>
        </div>
      </header>
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__layout bs-folio__layout--wide">
          <DataPageShell
            explorerModel={explorerModel}
            figureCount={drawnFigureCount}
            initialHasFigureView={initialHasFigureView}
            relationalExhibits={relationalExhibits}
            figuresSlot={
              <DataSections
                figures={model.figures}
                populationThrough={model.populationThrough}
                {...(model.indicatorsAsOf ? { indicatorsAsOf: model.indicatorsAsOf } : {})}
                views={parseFigureViews(raw.view)}
              />
            }
          />
        </div>
      </div>
    </main>
  );
}

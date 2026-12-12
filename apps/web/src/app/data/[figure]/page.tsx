/**
 * `/data/[figure]`: one registry figure on its own citable page: its finding, its views, its
 * sources and limits, Cite, and a link back to its place on `/data` (docs/ui/DESIGN.md section
 * 9.5). The id is the address and does not change. An id the registry does not hold, or a figure
 * with nothing to draw in this release, answers a real 404, which is why no `loading.tsx` sits on
 * or above this route.
 */
import type { Metadata } from 'next';
import React from 'react';
import { notFound } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChartColumn } from '@fortawesome/free-solid-svg-icons';
import { dedupeSources, humanSourceLabel } from '../../../components/data/SourceFootnote';
import { formatAsOf } from '../load-data-page-model';
import { Figure } from '../../../components/data/figures/Figure';
import {
  FIGURES,
  figurePagePath,
  isFigureId,
  parseFigureViews,
} from '../../../components/data/figures/registry';
import { buildStaticPageMetadata } from '../../../lib/seo/metadata-builders';

void React;

type FigurePageProps = {
  readonly params: Promise<{ readonly figure: string }>;
  readonly searchParams: Promise<Readonly<Record<string, string | readonly string[] | undefined>>>;
};

/** The id as the registry spells it: `d-09` and `D-09` are one figure. */
async function loadFigure(raw: string) {
  const id = decodeURIComponent(raw).toUpperCase();
  if (!isFigureId(id)) return undefined;
  const data = await FIGURES[id].load();
  return data ? { id, data } : undefined;
}

export async function generateMetadata({ params }: FigurePageProps): Promise<Metadata> {
  const found = await loadFigure((await params).figure);
  if (!found) return { title: 'Figure not found', robots: { index: false, follow: false } };
  return buildStaticPageMetadata({
    path: figurePagePath(found.id),
    title: `${found.data.title} (figure ${found.id})`,
    description: `${found.data.headline}. ${found.data.limits}`,
  });
}

export default async function FigurePage({ params, searchParams }: FigurePageProps) {
  const found = await loadFigure((await params).figure);
  if (!found) notFound();
  const { id, data } = found;
  const path = figurePagePath(id);

  const asOf = data.built ?? data.revised;

  return (
    <main className="bs-surface bs-surface--obsidian" id="main">
      <header className="bs-opener">
        <div className="bs-opener__inner">
          <p className="bs-kicker">
            <FontAwesomeIcon
              icon={faChartColumn}
              className="bs-ico bs-ico--copper"
              aria-hidden="true"
            />
            <span>Figure {id}</span>
          </p>
          <h1 className="bs-opener__title">{data.title}</h1>
          <div className="bs-opener__meta" aria-label="Series">
            <span>Series: {data.basis}</span>
            <span>
              Source:{' '}
              {dedupeSources(data.sources)
                .map((source) => humanSourceLabel(source.label))
                .join('; ')}
            </span>
            {asOf === undefined ? null : <span>As of {formatAsOf(asOf)}</span>}
          </div>
        </div>
      </header>
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__layout bs-folio__layout--single">
          <Figure
            id={id}
            views={parseFigureViews((await searchParams).view)}
            path={path}
            solo
            headingLevel={2}
            elsewhere={{ href: `/data#${id}`, label: 'See this figure in its place on Data' }}
          />
        </div>
      </div>
    </main>
  );
}

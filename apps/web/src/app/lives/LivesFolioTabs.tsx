/**
 * Consolidated `/lives` folio switch: toggles between the milestone-led Guided reader and the
 * regional/decade Evidence appendix inside the single `/lives` Archive Paper shell.
 *
 * Syncs with `#appendix` and `#appendix?area=...&decade=...&race=...` hashes so bookmarks,
 * opener region buttons, and redirected sub-route visits open the Appendix directly without a
 * query-normalization hop.
 */
'use client';

import React, { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  LIVES_AREAS,
  LIVES_LENSES,
  LIVES_LENS_LABELS,
  LIVES_NATIONAL,
  livesAreaBySlug,
  type LivesAreaBundle,
  type LivesLens,
} from '@repo/domain/statistics/lives';
import { Segmented } from '@repo/ui';
import type { LivesAreaSource } from '../../lib/lives/lives-source';
import {
  DEFAULT_LIVES_VIEW,
  buildLivesHref,
  parseLivesAppendixHash,
  type LivesViewState,
} from '../../lib/lives/lives-url-state';
import { parseFigureViews } from '../../components/data/figures/figure-spec';
import { LivesClassArcFigure, type LivesFigureFrame } from '../../components/lives/LivesFigures';
import { LivesDecadePanel } from '../../components/lives/LivesDecadePanel';
import { LivesPlaceAnchors } from '../../components/lives/LivesPlaceAnchors';
import { LivesSourceNotice } from '../../components/lives/LivesSourceNotice';
import { DisclosureCaret } from '../../components/lives/DisclosureCaret';

void React;

export type LivesAreaEntry = {
  readonly slug: string;
  readonly bundle: LivesAreaBundle;
  readonly source: LivesAreaSource;
};

export type LivesFolioTabsProps = {
  readonly readerSlot: ReactNode;
  readonly areas: readonly LivesAreaEntry[];
  readonly frame: Pick<LivesFigureFrame, 'origin' | 'accessed'>;
};

type FolioTab = 'reader' | 'appendix';

export function LivesFolioTabs({ readerSlot, areas, frame }: LivesFolioTabsProps) {
  const [tab, setTab] = useState<FolioTab>('reader');
  const [areaSlug, setAreaSlug] = useState<string>(LIVES_NATIONAL.slug);
  const [view, setView] = useState<LivesViewState>(DEFAULT_LIVES_VIEW);
  const appendixRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function syncFromHash(shouldScroll: boolean) {
      const parsed = parseLivesAppendixHash(window.location.hash);
      if (!parsed.open) return;
      setTab('appendix');
      setAreaSlug(parsed.areaSlug);
      setView(parsed.view);
      if (shouldScroll) {
        requestAnimationFrame(() => {
          appendixRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    }

    syncFromHash(false);
    const onHashChange = () => syncFromHash(true);
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function writeAppendixHash(nextArea: string, nextView: LivesViewState) {
    const href = buildLivesHref(nextArea, nextView);
    const hashIndex = href.indexOf('#');
    const hash = hashIndex >= 0 ? href.slice(hashIndex) : '#appendix';
    const target = `${window.location.pathname}${window.location.search}${hash}`;
    window.history.replaceState(window.history.state, '', target);
  }

  function selectTab(next: FolioTab) {
    setTab(next);
    if (next === 'appendix') {
      writeAppendixHash(areaSlug, view);
    } else if (window.location.hash.startsWith('#appendix')) {
      window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${window.location.search}`,
      );
    }
  }

  function selectArea(nextArea: string) {
    setAreaSlug(nextArea);
    writeAppendixHash(nextArea, view);
  }

  function updateView(patch: Partial<LivesViewState>) {
    const nextView = { ...view, ...patch };
    setView(nextView);
    writeAppendixHash(areaSlug, nextView);
  }

  const currentArea = areas.find((entry) => entry.slug === areaSlug) ?? areas[0];
  const areaConfig = livesAreaBySlug(currentArea?.slug ?? LIVES_NATIONAL.slug) ?? LIVES_NATIONAL;
  const bundle = currentArea?.bundle;
  const decade = bundle
    ? (bundle.decades.find((entry) => entry.decade === view.decade) ?? bundle.decades.at(-1))
    : undefined;
  const panelId = 'lives-decade-panel';
  const figureFrame: LivesFigureFrame = {
    ...frame,
    areaSlug: areaConfig.slug,
    state: view,
    views: parseFigureViews(undefined),
    inPlace: true,
  };

  return (
    <div className="lives-folio-tabs">
      <div className="lives-folio-tabs__bar" role="tablist" aria-label="Lives sections">
        <button
          id="lives-tab-reader"
          type="button"
          role="tab"
          className="lives-folio-tabs__tab"
          aria-selected={tab === 'reader'}
          aria-controls="lives-panel-reader"
          onClick={() => selectTab('reader')}
        >
          Guided reader
        </button>
        <button
          id="lives-tab-appendix"
          type="button"
          role="tab"
          className="lives-folio-tabs__tab"
          aria-selected={tab === 'appendix'}
          aria-controls="appendix"
          onClick={() => selectTab('appendix')}
        >
          Appendix
        </button>
      </div>

      <div
        id="lives-panel-reader"
        role="tabpanel"
        aria-labelledby="lives-tab-reader"
        hidden={tab !== 'reader'}
      >
        {readerSlot}
      </div>

      <div
        id="appendix"
        ref={appendixRef}
        role="tabpanel"
        aria-labelledby="lives-tab-appendix"
        className="lives-folio-tabs__appendix"
        hidden={tab !== 'appendix'}
      >
        <header className="lives-folio-tabs__intro">
          <h2 className="lives-folio-tabs__title">Evidence appendix</h2>
          <p className="lives-folio-tabs__dek">
            Every decade, region, census definition, and coverage note behind Lives, with the cited
            tables.
          </p>
        </header>

        {currentArea && bundle ? (
          <>
            <LivesSourceNotice
              source={currentArea.source}
              areaName={bundle.areaName}
              retryHref={buildLivesHref(currentArea.slug, view)}
            />

            <div className="lives-instrument">
              <div className="lives-toolbar" role="group" aria-label="Show">
                <div className="lives-toolbar__field">
                  <span className="lives-toolbar__label">Area</span>
                  <Segmented
                    label="Area"
                    name="lives-area"
                    value={currentArea.slug}
                    onChange={(next) => selectArea(next)}
                    options={LIVES_AREAS.map((entry) => ({
                      value: entry.slug,
                      label: entry.name,
                    }))}
                  />
                </div>
                {decade ? (
                  <label className="lives-toolbar__field">
                    <span className="lives-toolbar__label">Decade</span>
                    <span className="lives-select">
                      <select
                        className="lives-select__control"
                        value={decade.decade}
                        aria-controls={panelId}
                        onChange={(event) =>
                          updateView({
                            decade: Number(event.currentTarget.value) as LivesViewState['decade'],
                          })
                        }
                      >
                        {bundle.decades.map((entry) => (
                          <option key={entry.decade} value={entry.decade}>
                            {entry.label}
                          </option>
                        ))}
                      </select>
                      <DisclosureCaret />
                    </span>
                  </label>
                ) : null}
                <div className="lives-toolbar__field lives-toolbar__field--lens">
                  <span className="lives-toolbar__label">Emphasize</span>
                  <Segmented
                    label="Emphasize"
                    name="lives-race"
                    value={view.race}
                    onChange={(next) => updateView({ race: next as LivesLens })}
                    options={LIVES_LENSES.map((lens) => ({
                      value: lens,
                      label: LIVES_LENS_LABELS[lens],
                    }))}
                  />
                </div>
              </div>

              <section className="lives-result" aria-label={bundle.areaName}>
                {decade ? (
                  <>
                    <LivesClassArcFigure
                      bundle={bundle}
                      emphasis={view.race}
                      selectedDecade={decade.decade}
                      frame={figureFrame}
                    />

                    <p className="lives-result__summary">
                      <strong>{bundle.areaName}.</strong> {areaConfig.summary}
                    </p>

                    <LivesPlaceAnchors areaSlug={currentArea.slug} />

                    <p className="lives-sr-only" aria-live="polite">
                      Showing the {decade.label}, with {LIVES_LENS_LABELS[view.race]} figures
                      emphasized
                    </p>

                    <LivesDecadePanel
                      id={panelId}
                      decade={decade}
                      emphasis={view.race}
                      disclaimer={bundle.disclaimer}
                      frame={figureFrame}
                    />
                  </>
                ) : (
                  <p className="lives-result__empty">
                    No decades are published for {bundle.areaName} in this release.
                  </p>
                )}
              </section>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

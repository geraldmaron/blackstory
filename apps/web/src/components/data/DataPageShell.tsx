'use client';

/**
 * Unified 3-Mode Shell for `/data`.
 *
 * Replaces the 29,577px 3-layer stack with one cohesive mode switcher matching `/presidents`:
 *   1. Visual Essay (default): 5-beat fluid editorial storytelling experience
 *   2. Explore Studio: 3-lens analytical workbench (Time · Place · Systems)
 *   3. All 25 Figures: compact grouped ruled registry with expandable inline figures,
 *      the Open Lives door, and How to Read rules
 *
 * All three panels remain in the server-rendered DOM (hidden when inactive) so `#D-01`..`#D-31`
 * deep links, legacy anchors, print views, and zero-JS navigation keep working seamlessly.
 */
import React, { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowRight,
  faChartColumn,
  faCompass,
  faList,
  faScaleBalanced,
} from '@fortawesome/free-solid-svg-icons';
import type { DataExplorerModel } from '../../app/data/explorer-types';
import type { RelationalEvidenceExhibitsBundle } from '../../lib/public-data/release-evidence-exhibits';
import { CocaineJurisdictionAndThresholdExhibit } from './CocaineJurisdictionAndThresholdExhibit';
import { DataEditorialStory } from './DataEditorialStory';
import { DataConditionsExplorer } from './DataConditionsExplorer';
import { GreatMigrationEvidenceExhibit } from './GreatMigrationEvidenceExhibit';
import './data-page-shell.css';

void React;

export type DataViewMode = 'essay' | 'studio' | 'exhibits' | 'figures';

function modeForHash(rawHash: string): DataViewMode | null {
  const id = rawHash.replace(/^#/, '').trim();
  if (!id) return null;
  if (id === 'explorer') return 'studio';
  if (id === 'exhibits' || id === 'great-migration' || id === 'cocaine-sentencing') {
    return 'exhibits';
  }
  if (
    id === 'counted' ||
    id === 'lives' ||
    id === 'gaps' ||
    id === 'reading' ||
    id === 'wealth' ||
    id === 'housing' ||
    id === 'justice' ||
    id === 'health' ||
    id === 'work' ||
    id === 'education' ||
    id === 'vote' ||
    /^D-\d+$/i.test(id) ||
    /^(population|wealth|housing|justice)-/.test(id)
  ) {
    return 'figures';
  }
  return null;
}

export function DataPageShell({
  explorerModel,
  figureCount,
  initialHasFigureView,
  figuresSlot,
  relationalExhibits,
}: {
  readonly explorerModel: DataExplorerModel;
  readonly figureCount: number;
  readonly initialHasFigureView: boolean;
  readonly figuresSlot: ReactNode;
  readonly relationalExhibits: RelationalEvidenceExhibitsBundle;
}) {
  const [mode, setMode] = useState<DataViewMode>(initialHasFigureView ? 'figures' : 'essay');

  // Auto-route hash deep links (#explorer, #exhibits, #great-migration, #cocaine-sentencing, #D-14, #counted)
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      const targetMode = modeForHash(hash);
      if (!targetMode) return;
      setMode(targetMode);

      const id = hash.replace(/^#/, '').trim();
      if ((targetMode === 'figures' || targetMode === 'exhibits') && id) {
        window.requestAnimationFrame(() => {
          const el = document.getElementById(id);
          if (!el) return;
          const details = el.closest('details');
          if (details) {
            details.open = true;
            details.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        });
      }
    };

    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const switchMode = (next: DataViewMode, anchorId?: string) => {
    setMode(next);
    if (anchorId && typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        const el = document.getElementById(anchorId);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  return (
    <div className="bs-data-shell">
      <div className="bs-data-shell__bar">
        <div className="bs-data-shell__tabs" role="tablist" aria-label="Data view mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'essay'}
            className={`bs-data-shell__tab ${mode === 'essay' ? 'is-active' : ''}`}
            onClick={() => switchMode('essay')}
          >
            <FontAwesomeIcon
              icon={faCompass}
              className="bs-data-shell__tab-ico"
              aria-hidden="true"
            />
            <span>Visual Essay</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'studio'}
            className={`bs-data-shell__tab ${mode === 'studio' ? 'is-active' : ''}`}
            onClick={() => switchMode('studio')}
          >
            <FontAwesomeIcon
              icon={faChartColumn}
              className="bs-data-shell__tab-ico"
              aria-hidden="true"
            />
            <span>Explore Studio</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'exhibits'}
            className={`bs-data-shell__tab ${mode === 'exhibits' ? 'is-active' : ''}`}
            onClick={() => switchMode('exhibits')}
          >
            <FontAwesomeIcon
              icon={faScaleBalanced}
              className="bs-data-shell__tab-ico"
              aria-hidden="true"
            />
            <span>Evidence Exhibits</span>
            <span className="bs-data-shell__tab-count">2</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={mode === 'figures'}
            className={`bs-data-shell__tab ${mode === 'figures' ? 'is-active' : ''}`}
            onClick={() => switchMode('figures')}
          >
            <FontAwesomeIcon icon={faList} className="bs-data-shell__tab-ico" aria-hidden="true" />
            <span>All {figureCount} Figures</span>
            <span className="bs-data-shell__tab-count">{figureCount}</span>
          </button>
        </div>

        <div className="bs-data-shell__meta">
          <Link href="/lives" className="bs-data-shell__lives-link">
            <span>Lives across the decades</span>
            <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <div className="bs-data-shell__panel" role="tabpanel" hidden={mode !== 'essay'}>
        <DataEditorialStory
          model={explorerModel}
          figureCount={figureCount}
          onSwitchMode={switchMode}
        />
      </div>

      <div className="bs-data-shell__panel" role="tabpanel" hidden={mode !== 'studio'}>
        <DataConditionsExplorer model={explorerModel} figureCount={figureCount} />
      </div>

      <div
        id="exhibits"
        className="bs-data-shell__panel"
        role="tabpanel"
        hidden={mode !== 'exhibits'}
      >
        <div className="bs-rel-stack">
          <GreatMigrationEvidenceExhibit exhibit={relationalExhibits.greatMigration} />
          <CocaineJurisdictionAndThresholdExhibit exhibit={relationalExhibits.cocaineSentencing} />
        </div>
      </div>

      <div className="bs-data-shell__panel" role="tabpanel" hidden={mode !== 'figures'}>
        {figuresSlot}
      </div>
    </div>
  );
}

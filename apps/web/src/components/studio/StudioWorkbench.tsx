'use client';

/**
 * Standalone Studio Workbench: minimal top architectural switcher hosting the three
 * clean-sheet BlackStory place concepts backed by live Savannah data.
 */
import React, { useCallback, useState } from 'react';
import { ConceptExhibitionBento } from './ConceptExhibitionBento';
import { ConceptPaperMonograph } from './ConceptPaperMonograph';
import { ConceptSplitAtlas } from './ConceptSplitAtlas';
import { ConceptUnifiedDossier } from './ConceptUnifiedDossier';
import type { StudioRecordPayload } from './studio-data';
import './studio.css';

void React;

export type StudioConceptId = '1' | '2' | '3' | '4';

const CONCEPTS: readonly {
  readonly id: StudioConceptId;
  readonly code: string;
  readonly label: string;
  readonly shortLabel: string;
}[] = [
  { id: '1', code: '01', label: 'Living Split Atlas', shortLabel: 'Split' },
  { id: '2', code: '02', label: 'Obsidian & Paper Monograph', shortLabel: 'Paper' },
  { id: '3', code: '03', label: 'Visual Exhibition Bento', shortLabel: 'Bento' },
  { id: '4', code: '04', label: 'Unified Dossier', shortLabel: 'Unified' },
];

export function StudioWorkbench({
  data,
  initialConcept = '1',
}: {
  readonly data: StudioRecordPayload;
  readonly initialConcept?: StudioConceptId;
}) {
  const [concept, setConcept] = useState<StudioConceptId>(initialConcept);

  const choose = useCallback((next: StudioConceptId) => {
    setConcept(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('concept', next);
      window.history.replaceState(null, '', url.toString());
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  return (
    <div className="studio-root" data-concept={concept}>
      <header className="st-topbar" aria-label="Studio concept switcher">
        <div className="st-topbar__brand">
          {/* eslint-disable-next-line @next/next/no-img-element -- static brand lockup */}
          <img
            src="/brand/lockup-dark.png"
            alt="BlackStory"
            width={116}
            height={65}
            className="st-topbar__lockup"
          />
          <span className="st-topbar__divider" aria-hidden="true" />
          <span className="st-topbar__subject">Savannah Studio</span>
        </div>

        <nav className="st-switcher" aria-label="Architecture concepts">
          {CONCEPTS.map((item) => {
            const active = concept === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`st-switcher__btn ${active ? 'st-switcher__btn--active' : ''}`}
                aria-pressed={active}
                onClick={() => choose(item.id)}
              >
                <span className="st-switcher__code">{item.code}</span>
                <span className="st-switcher__full">{item.label}</span>
                <span className="st-switcher__short">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>

        <div className="st-topbar__record">
          <span>{data.jurisdictionLabel}</span>
        </div>
      </header>

      <main id="main" className="st-stage">
        {concept === '1' ? <ConceptSplitAtlas data={data} /> : null}
        {concept === '2' ? <ConceptPaperMonograph data={data} /> : null}
        {concept === '3' ? <ConceptExhibitionBento data={data} /> : null}
        {concept === '4' ? <ConceptUnifiedDossier data={data} /> : null}
      </main>
    </div>
  );
}

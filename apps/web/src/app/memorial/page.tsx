/**
 * Memorial: the national memorial's names, on the night stage in its quiet state (paper-white
 * lights, no pulse, no drift). The caption holds the count; the sheet holds the held message, the
 * finder and every name (MemorialSections, the complete accessible list).
 *
 * Names stay names. This is the national memorial, not a join from this place's record, and
 * names do not follow `/entity/ent_…`.
 */
import type { Metadata } from 'next';
import React from 'react';
import { buildStaticPageMetadata } from '../../lib/seo/metadata-builders';
import { NightHold } from '../../components/night/NightHold';
import { MEMORIAL_NAMES } from '../../components/patterns/memorial-wall/memorial-names';
import { MemorialSections } from './MemorialSections';
import { MEMORIAL_PAGE_DESCRIPTION } from './memorial-copy';
import './memorial.css';

void React;

export const revalidate = 3600;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/memorial',
  title: 'Memorial',
  description: MEMORIAL_PAGE_DESCRIPTION,
});

export default function MemorialPage() {
  return (
    <main
      className="ds-night-main ds-night-doc ds-memorial"
      id="main"
      data-quiet=""
      data-band="short"
    >
      <NightHold />
      <header className="ds-night-doc__top">
        <div className="ds-night-card ds-night-glass ds-night-lit">
          <div className="ds-night-card__in">
            <p className="ds-night-eyebrow">National memorial</p>
            <h1>Memorial</h1>
            <p className="ds-night-tally">
              <strong>{MEMORIAL_NAMES.length.toLocaleString('en-US')}</strong>
              <span>names held in remembrance</span>
            </p>
          </div>
        </div>
      </header>
      <div className="ds-night-doc__sheet">
        <MemorialSections />
      </div>
    </main>
  );
}

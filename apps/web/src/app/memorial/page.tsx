/**
 * Memorial: a wall of handwritten names over the night stage (MemorialWallAtmosphere), then every
 * name on ink (MemorialSections, the complete accessible list).
 *
 * Arriving is the transition: the stage the reader came from loses its color and dims, and the
 * names surface over it. The wall fills the first screen with the title at its foot; scrolling
 * steps closer and the list rises over it. Reduced motion and "Hold still" get the composed still.
 *
 * Names stay names. This is the national memorial, not a join from this place's record, and
 * names do not follow `/entity/ent_…`.
 */
import type { Metadata } from 'next';
import React from 'react';
import { buildStaticPageMetadata } from '../../lib/seo/metadata-builders';
import { NightHold } from '../../components/night/NightHold';
import { MemorialWallSection } from '../../components/patterns/memorial-wall/MemorialWallAtmosphere';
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
    <main className="ds-night-main ds-night-doc ds-memorial" id="main" data-quiet="">
      <NightHold steer={false} />
      <header className="ds-night-doc__top ds-memorial__top">
        <MemorialWallSection seedKey="memorial" entityLinksByName={{}} />
        <div className="ds-memorial__title">
          <p className="ds-night-eyebrow">National memorial</p>
          <h1>Memorial</h1>
          <p className="ds-night-tally">
            <strong>{MEMORIAL_NAMES.length.toLocaleString('en-US')}</strong>
            <span>names held in remembrance</span>
          </p>
        </div>
      </header>
      <div className="ds-night-doc__sheet">
        <MemorialSections />
      </div>
    </main>
  );
}

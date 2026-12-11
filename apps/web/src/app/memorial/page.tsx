/**
 * Sacred Memorial (`/memorial`, P-01 Amendment):
 * Full-viewport handwritten fading names wall on deep matte obsidian, with quiet opening title
 * and serene transition into the complete accessible remembrance list below.
 * Zero counters, zero gamification, zero harm imagery, never map pins, zero bento/icon chrome.
 */
import type { Metadata } from 'next';
import React from 'react';
import { buildStaticPageMetadata } from '../../lib/seo/metadata-builders';
import { MemorialWallSection } from '../../components/patterns/memorial-wall/MemorialWallAtmosphere';
import { MemorialSections } from './MemorialSections';
import { MEMORIAL_PAGE_DESCRIPTION } from './memorial-copy';

void React;

export const revalidate = 3600;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/memorial',
  title: 'Memorial',
  description: MEMORIAL_PAGE_DESCRIPTION,
});

export default function MemorialPage() {
  return (
    <main className="bs-memorial" id="main" data-quiet="">
      <header className="bs-memorial-wall">
        <MemorialWallSection seedKey="memorial" entityLinksByName={{}} />
        <div className="bs-memorial-wall__header">
          <p className="bs-memorial-wall__kicker">National Memorial</p>
          <h1 className="bs-memorial-wall__title">Memorial</h1>
        </div>
      </header>
      <div className="bs-memorial-list-section">
        <MemorialSections />
      </div>
    </main>
  );
}

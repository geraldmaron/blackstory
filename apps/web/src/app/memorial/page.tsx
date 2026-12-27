/**
 * `/memorial` — A still, flat-matte handwritten remembrance ledger.
 *
 * No cursor spotlight, no pulsing flame, no rotating spotlight lottery, no tiled noise wallpaper,
 * no fake rituals. Every documented person stands on equal footing in a calm human hand on quiet
 * matte obsidian with their year and place where documented.
 */
import React from 'react';
import { MEMORIAL_ENTITY_LINKS } from '../../components/patterns/memorial-wall/memorial-entity-links';
import { buildStaticPageMetadata } from '../../lib/seo/metadata-builders';
import { MEMORIAL_PAGE_DESCRIPTION } from './memorial-copy';
import { MemorialSections } from './MemorialSections';

void React;

export const metadata = buildStaticPageMetadata({
  path: '/memorial',
  title: 'Memorial',
  description: MEMORIAL_PAGE_DESCRIPTION,
});

export default function MemorialPage() {
  return (
    <main className="bs-memorial" id="main" data-quiet="">
      <MemorialSections entityLinksByName={MEMORIAL_ENTITY_LINKS} />
    </main>
  );
}

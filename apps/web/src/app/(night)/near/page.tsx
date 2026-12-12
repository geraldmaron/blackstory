/**
 * `/near` is Nearby: the archive ordered by distance from a point, on the same night map as the
 * front page (docs/ui/redesign-2026-12.md sections 5 and 7). The address never carries a
 * position. A reader arrives with nothing chosen and picks: their own location, a typed place,
 * or a city.
 */
import React from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { loadDoorPinPlate } from '../../../lib/map-experience/door-catalog';
import { fromLightRows, toLightRow, topCities } from '../../../lib/night/lights';
import { buildStaticPageMetadata } from '../../../lib/seo/metadata-builders';
import { Nearby } from '../nearby';

void React;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/near',
  title: 'Nearby',
  description:
    'Find the sourced records of Black history nearest to you, or to any town in the United States.',
});

export default async function NearPage() {
  await connection();
  const { features } = await loadDoorPinPlate();
  const cities = topCities(fromLightRows(features.map(toLightRow)));
  return (
    <main id="main" className="ds-night-main ds-night-near">
      <Nearby cities={cities} />
    </main>
  );
}

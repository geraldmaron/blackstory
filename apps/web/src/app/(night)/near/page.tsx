/**
 * `/near` lands directly in the unified spatial Archive experience: full `RecordRow` cards,
 * thumbnails, evidence grades, all Archive filters, and the persistent spatial bar with
 * quick-start cities and 1-tap geolocation. Coordinates remain strictly in memory.
 */
import React from 'react';
import type { Metadata } from 'next';
import { connection } from 'next/server';
import { loadDoorPinPlate } from '../../../lib/map-experience/door-catalog';
import { fromLightRows, toLightRow, topCities } from '../../../lib/night/lights';
import { buildStaticPageMetadata } from '../../../lib/seo/metadata-builders';
import { ListView, type ArchiveParams } from '../../archive/list-view';

void React;

export const dynamic = 'force-dynamic';

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/near',
  title: 'Nearby',
  description:
    'Find the sourced records of Black history nearest to you, or to any town in the United States.',
});

type NearPageProps = {
  readonly searchParams?: Promise<ArchiveParams>;
};

export default async function NearPage({ searchParams }: NearPageProps = {}) {
  await connection();
  const [params, { features }] = await Promise.all([
    searchParams ?? Promise.resolve<ArchiveParams>({}),
    loadDoorPinPlate(),
  ]);
  const cities = topCities(fromLightRows(features.map(toLightRow)));
  return <ListView params={params} spatialCities={cities} autoFocusPlace />;
}

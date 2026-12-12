/** `/lives/explorer`: complete decade × area utility, retained as an evidence appendix. */
import type { Metadata } from 'next';
import React, { Suspense } from 'react';
import { LIVES_NATIONAL, livesAreaBySlug } from '@repo/domain/statistics/lives';
import { buildStaticPageMetadata } from '../../../lib/seo/metadata-builders';
import Link from 'next/link';
import { PageHeader } from '@repo/ui';
import { parentCrumb, PageFrame } from '../../../components/page';
import { TrustMast, TrustSheet } from '../../../components/trust';
import { livesDecadeNumeral } from '../../../components/lives/lives-mast';
import { emptyLivesAreaBundle, loadLivesAreaView } from '../../../lib/lives/lives-source';
import {
  parseLivesAreaSlug,
  parseLivesSearchParams,
  type RawLivesSearchParams,
} from '../../../lib/lives/lives-url-state';
import { parseFigureViews } from '../../../components/data/figures/figure-spec';
import { absolutePublicUrl } from '../../../lib/seo/metadata-builders';
import { LivesStage } from '../../../components/lives/LivesStage';
import { LivesSourceNotice } from '../../../components/lives/LivesSourceNotice';
import { LivesTimeline } from '../../../components/lives/LivesTimeline';
import { LivesTimelineStatic } from '../../../components/lives/LivesTimelineStatic';
import '../../reading-page.css';
import '../lives.css';

void React;

const DESCRIPTION =
  'Evidence appendix for published counts by decade, region and census definition, with coverage notes and source links.';

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/lives/explorer',
  title: 'Lives evidence appendix',
  description: DESCRIPTION,
});

export default async function LivesExplorerPage({
  searchParams,
}: {
  readonly searchParams: Promise<RawLivesSearchParams>;
}) {
  const raw = await searchParams;
  const areaSlug = parseLivesAreaSlug(raw);
  const area = livesAreaBySlug(areaSlug) ?? LIVES_NATIONAL;
  const loaded = await loadLivesAreaView(area.slug);
  const bundle = loaded?.bundle ?? emptyLivesAreaBundle(area);
  const frame = {
    origin: absolutePublicUrl('/').replace(/\/$/, ''),
    accessed: new Date().toISOString(),
  };

  return (
    <PageFrame
      width="wide"
      className="ds-trust-doc ds-lives ds-lives--tables"
      stage={
        <LivesStage within=".ds-lives" {...(area.kind === 'region' ? { area: area.slug } : {})} />
      }
      masthead={
        <TrustMast numeral={livesDecadeNumeral(bundle)}>
          <PageHeader
            display
            crumb={parentCrumb('/lives/explorer')}
            linkAs={Link}
            title="Evidence appendix"
            dek="Every decade, region, definition and coverage note behind Lives, with the cited tables."
          />
        </TrustMast>
      }
    >
      <TrustSheet>
        <LivesSourceNotice
          source={loaded?.source ?? 'unreadable'}
          areaName={bundle.areaName}
          retryHref={`/lives/explorer?area=${encodeURIComponent(area.slug)}`}
        />

        <Suspense
          fallback={
            <LivesTimelineStatic
              bundle={bundle}
              areaSlug={area.slug}
              state={parseLivesSearchParams(raw)}
              frame={{ ...frame, views: parseFigureViews(raw.view) }}
            />
          }
        >
          <LivesTimeline bundle={bundle} areaSlug={area.slug} frame={frame} />
        </Suspense>
      </TrustSheet>
    </PageFrame>
  );
}

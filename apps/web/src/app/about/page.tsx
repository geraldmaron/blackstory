/**
 * `/about`: what this is, who made it, and how to take part. The records-by-state figure reads
 * the State facet of the released register, so it agrees with `/records`.
 */
import type { Metadata } from 'next';
import React from 'react';
import { buildStaticPageMetadata } from '../../lib/seo/metadata-builders';
import Link from 'next/link';
import { PageHeader } from '@repo/ui';
import { parentCrumb, PageFrame } from '../../components/page';
import { TrustMast } from '../../components/trust';
import { US_STATES } from '@repo/domain/map/geography';
import { getArchiveSummarySnapshot } from '../../lib/public-data/compact-snapshots';
import { loadRecordsIndex, recordsQueryCacheKey } from '../records/load-records-index';
import { ABOUT_LEDE } from './about-copy';
import { AboutSections, type AboutSectionsProps } from './AboutSections';
import './about-page.css';

void React;

export const revalidate = 3600;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/about',
  title: 'About',
  description:
    'BlackStory is a place-connected Black history archive, built by one person so documented history stays findable, and kept open so other people can add to it.',
});

const STATE_NAME_BY_POSTAL = new Map(
  US_STATES.map((state) => [state.postalCode.toUpperCase(), state.name] as const),
);

/** The figure is an addition, so a catalog outage drops it rather than the page. */
async function loadStates(): Promise<AboutSectionsProps['states']> {
  try {
    const summary = await getArchiveSummarySnapshot();
    if (summary) {
      const counts = Object.entries(summary.byState)
        .map(([postal, count]) => ({
          postal,
          name: STATE_NAME_BY_POSTAL.get(postal) ?? postal,
          count,
        }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
      return { total: summary.totalAll, counts };
    }
    const { model } = await loadRecordsIndex(recordsQueryCacheKey({}));
    return {
      total: model.totalAll,
      counts: model.facets.state.map((facet) => ({
        postal: facet.id,
        name: facet.label,
        count: facet.count,
      })),
    };
  } catch {
    return undefined;
  }
}

export default async function AboutPage() {
  const states = await loadStates();
  return (
    <PageFrame
      width="wide"
      className="ds-trust-doc ds-about-room"
      masthead={
        <TrustMast
          numeral={
            states === undefined
              ? undefined
              : {
                  value: states.total.toLocaleString('en-US'),
                  label: 'published records pinned to documented places',
                }
          }
        >
          <PageHeader
            display
            crumb={parentCrumb('/about')}
            linkAs={Link}
            title="Built by one person, open to everyone."
            dek={ABOUT_LEDE}
          />
        </TrustMast>
      }
    >
      <AboutSections {...(states === undefined ? {} : { states })} />
    </PageFrame>
  );
}

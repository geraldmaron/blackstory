/**
 * `/handbook`: Pocket Handbook on Web, reading directly from `@repo/domain/handbook-facts`.
 *
 * Uses `PageFrame` (fixed Obsidian opener + textured Archive Paper folio) with zero shadows,
 * zero gradients, and zero blur. Publicly accessible without an account (P-05); excludes
 * Memorial names, harm-adjacent records, and living-person records (P-01, P-04).
 */
import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import {
  BASELINE_FACTS,
  DISCUSSION_BRIEFS,
  PLACE_CHECKS,
  RECORD_CHECKS,
} from '@repo/domain/handbook-facts';
import { PageHeader } from '@repo/ui';
import { ContentsList, PageFrame, parentCrumb } from '../../components/page';
import { buildStaticPageMetadata } from '../../lib/seo/metadata-builders';
import {
  DEFAULT_HANDBOOK_RECEIPT_ID,
  receiptCardHrefForHandbook,
} from '../../lib/receipt-card/receipt-card-model';
import { HandbookClient } from './HandbookClient';
import './handbook.css';

void React;

export const metadata: Metadata = buildStaticPageMetadata({
  path: '/handbook',
  title: 'Handbook',
  description:
    'Primary-sourced claim checks, discussion briefs, curated historical facts, and self-paced place checks from the BlackStory archive.',
  imageUrl: receiptCardHrefForHandbook(DEFAULT_HANDBOOK_RECEIPT_ID),
});

const SECTIONS = [
  { id: 'ask-and-check', label: `Ask & check (${RECORD_CHECKS.length})` },
  { id: 'discussion-briefs', label: `Discussion briefs (${DISCUSSION_BRIEFS.length})` },
  { id: 'curated-facts', label: `Curated facts (${BASELINE_FACTS.length})` },
  { id: 'place-checks', label: `Place checks (${PLACE_CHECKS.length})` },
] as const;

export default function HandbookPage() {
  const rail = (
    <div className="bs-hb-rail">
      <div>
        <p className="bs-hb-rail__label">In this handbook</p>
        <ContentsList sections={[...SECTIONS]} />
      </div>
      <div className="bs-hb-rail__note">
        <p style={{ margin: '0 0 0.5rem', color: 'var(--ds-ink)', fontWeight: 600 }}>
          Scope &amp; dignity limits
        </p>
        <p style={{ margin: 0 }}>
          No account required. No scores, streaks, or unlocks. Memorial names, harm-adjacent events,
          and living-person records are excluded from Handbook decks and checks.
        </p>
      </div>
      <div className="bs-hb-rail__note">
        <p style={{ margin: '0 0 0.5rem', color: 'var(--ds-ink)', fontWeight: 600 }}>
          Verify or correct
        </p>
        <p style={{ margin: 0 }}>
          <Link href="/methodology" style={{ color: 'var(--ds-accent)' }}>
            How sources are reviewed
          </Link>
          <br />
          <Link href="/corrections" style={{ color: 'var(--ds-accent)' }}>
            Request a correction
          </Link>
        </p>
      </div>
    </div>
  );

  return (
    <PageFrame
      width="wide"
      className="bs-hb-page"
      rail={rail}
      masthead={
        <div className="bs-opener__inner">
          <PageHeader
            display
            crumb={parentCrumb('/handbook')}
            linkAs={Link}
            title="Handbook"
            dek="Claim checks, discussion briefs, curated facts, and place prompts grounded in primary agency tables, statutes, and patent filings. Every entry states what its source does not prove."
          />
          <div className="bs-hb-intro-actions">
            <a href="#ask-and-check" className="bs-btn bs-btn--primary">
              Start with claim checks
            </a>
            <a
              href={receiptCardHrefForHandbook(DEFAULT_HANDBOOK_RECEIPT_ID)}
              target="_blank"
              rel="noopener noreferrer"
              className="bs-btn"
            >
              Sample receipt card PNG
            </a>
          </div>
        </div>
      }
    >
      <HandbookClient />
    </PageFrame>
  );
}

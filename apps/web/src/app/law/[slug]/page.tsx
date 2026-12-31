/**
 * A law entry at `/law/{slug}`, on the shared record anatomy (`LawRecordView`).
 */
import { notFound } from 'next/navigation';
import { PRODUCT_NAME } from '@repo/config';
import { absolutePublicUrl } from '../../../lib/seo/metadata-builders';
import { receiptCardHrefForLaw } from '../../../lib/receipt-card/receipt-card-model';
import {
  buildLawDetailViewModel,
  canonicalEntityIdOf,
  listLawStaticParams,
} from '../law-view-model';
import { loadLegalCatalog } from '../../../lib/legal/public-source';
import { LawRecordView } from './LawRecordView';

type LawDetailPageProps = {
  readonly params: Promise<{ readonly slug: string }>;
};

export async function generateStaticParams() {
  return [...listLawStaticParams(await loadLegalCatalog())];
}

export async function generateMetadata({ params }: LawDetailPageProps) {
  const { slug } = await params;
  const view = buildLawDetailViewModel(slug, await loadLegalCatalog());
  if (view.kind !== 'ok') {
    return { title: 'Law entry not found' };
  }
  const title = view.snapshot.title;
  const description = view.explainer?.whatItSays ?? view.snapshot.citation.canonicalCitation;
  const canonicalUrl = absolutePublicUrl(`/law/${view.snapshot.slug}`);
  const cardHref = receiptCardHrefForLaw(view.snapshot.slug, canonicalEntityIdOf(view.snapshot));
  const cardUrl = cardHref ? absolutePublicUrl(cardHref) : undefined;
  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      siteName: PRODUCT_NAME,
      title,
      description,
      url: canonicalUrl,
      ...(cardUrl ? { images: [{ url: cardUrl, width: 1200, height: 630, alt: title }] } : {}),
    },
    twitter: {
      card: 'summary_large_image' as const,
      title,
      description,
      ...(cardUrl ? { images: [cardUrl] } : {}),
    },
  };
}

export default async function LawDetailPage({ params }: LawDetailPageProps) {
  const { slug } = await params;
  const view = buildLawDetailViewModel(slug, await loadLegalCatalog());
  if (view.kind !== 'ok') {
    notFound();
  }
  return <LawRecordView {...view} />;
}

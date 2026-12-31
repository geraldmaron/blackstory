/**
 * A challenged book at `/books/{slug}`, on the shared record anatomy (`BookRecordView`).
 */
import { notFound } from 'next/navigation';
import { PRODUCT_NAME } from '@repo/config';
import { absolutePublicUrl } from '../../../lib/seo/metadata-builders';
import { receiptCardHrefForBook } from '../../../lib/receipt-card/receipt-card-model';
import { resolvePublicEntityView } from '../../../lib/public-data/source';
import { loadBannedBooksListing } from '../../../lib/banned-books/public-source';
import {
  buildBooksDetailViewModel,
  buildBooksRelatedItems,
  listBooksStaticParams,
} from '../books-view-model';
import { coverIsbnForBook } from '../books-cover';
import { isbnsKnownWithoutCovers } from '../books-cover-availability';
import { BookRecordView, type BookArchiveRecord } from './BookRecordView';

type BooksDetailPageProps = {
  readonly params: Promise<{ readonly slug: string }>;
};

export async function generateStaticParams() {
  const snapshot = await loadBannedBooksListing();
  return [...listBooksStaticParams(snapshot)];
}

export async function generateMetadata({ params }: BooksDetailPageProps) {
  const { slug } = await params;
  const snapshot = await loadBannedBooksListing();
  const view = buildBooksDetailViewModel(snapshot, slug);
  if (view.kind !== 'ok') {
    return { title: 'Book entry not found' };
  }
  const title = view.book.title;
  const description = view.book.description;
  const canonicalUrl = absolutePublicUrl(`/books/${view.book.slug}`);
  const cardHref = receiptCardHrefForBook(view.book.slug, view.book.canonicalEntityId);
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

async function resolveArchiveRecord(entityId: string): Promise<BookArchiveRecord | undefined> {
  const entity = (await resolvePublicEntityView(entityId)).data;
  if (!entity) return undefined;
  return { href: `/entity/${entity.id}`, name: entity.displayName };
}

export default async function BooksDetailPage({ params }: BooksDetailPageProps) {
  const { slug } = await params;
  const snapshot = await loadBannedBooksListing();
  const view = buildBooksDetailViewModel(snapshot, slug);
  if (view.kind !== 'ok') {
    notFound();
  }
  const archiveRecord = view.book.canonicalEntityId
    ? await resolveArchiveRecord(view.book.canonicalEntityId)
    : undefined;
  const isbn = coverIsbnForBook(view.book);
  const hasCover = isbn ? !isbnsKnownWithoutCovers([isbn], 'L').has(isbn) : false;
  return (
    <BookRecordView
      view={view}
      related={buildBooksRelatedItems(snapshot, view.book)}
      hasCover={hasCover}
      {...(archiveRecord ? { archiveRecord } : {})}
    />
  );
}

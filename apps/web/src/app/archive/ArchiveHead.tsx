/**
 * The head every Archive page shares: the list, the timeline and the lens pages (`/law`,
 * `/books`). A title, the count, the List and Timeline switch, then the lens
 * chips, which replaced the collections index. Plain links throughout, so it works without
 * script. The map is the stage behind the page, so it is not a view to switch to.
 */
import React, { type ReactNode } from 'react';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faBook,
  faFlask,
  faLandmark,
  faLayerGroup,
  faScroll,
} from '@fortawesome/free-solid-svg-icons';
import { Chip, PageTitle, Segmented } from '@repo/ui';
import { destinationById } from '../../lib/nav/destination-registry';
import { recordsHref } from '../../lib/records/records-query';
import './archive-head.css';

void React;

export type ArchiveLens = 'law' | 'books' | 'presidents' | 'inventions';

/** The inventions lens is one filter on the shared model; the others are their own addresses. */
export const INVENTIONS_KIND = 'inventions';

const LENSES: readonly {
  readonly id: ArchiveLens;
  readonly label: string;
  readonly href: string;
  readonly icon: IconDefinition;
}[] = [
  {
    id: 'law',
    label: destinationById('law')?.label ?? 'Law',
    href: destinationById('law')?.path ?? '/law',
    icon: faScroll,
  },
  {
    id: 'books',
    label: destinationById('books')?.label ?? 'Banned books',
    href: destinationById('books')?.path ?? '/books',
    icon: faBook,
  },
  {
    id: 'presidents',
    label: destinationById('presidents')?.label ?? 'Presidents',
    href: destinationById('presidents')?.path ?? '/presidents',
    icon: faLandmark,
  },
  {
    id: 'inventions',
    label: 'Inventions',
    href: recordsHref({ kind: INVENTIONS_KIND }),
    icon: faFlask,
  },
];

export type ArchiveHeadProps = {
  /** Left out where the page's title is in its map caption (Banned books): one h1 a page. */
  readonly title?: string;
  /** The count, as a sentence. */
  readonly dek?: string | undefined;
  /** In place of the sentence on the night stage: the count as a numeral and how fresh it is. */
  readonly tally?: ReactNode;
  /** The opening paragraphs, directly under the title and count. */
  readonly opening?: ReactNode;
  /** The view this page is; null on a lens page, which has no List/Timeline switch. */
  readonly view: 'list' | 'timeline' | null;
  /** The same filter set in each view. */
  readonly hrefs?: { readonly list: string; readonly timeline: string };
  readonly lens: ArchiveLens | null;
  /** The membership sentence, when the page has one. */
  readonly children?: ReactNode;
};

const WHOLE_ARCHIVE = {
  list: recordsHref({}),
  timeline: recordsHref({ layout: 'chronology' }),
};

export function ArchiveHead({
  title,
  dek,
  tally,
  opening,
  view,
  hrefs = WHOLE_ARCHIVE,
  lens,
  children,
}: ArchiveHeadProps) {
  return (
    <header className="ds-archive-head">
      {title === undefined ? null : (
        <PageTitle className="ds-archive-head__title">{title}</PageTitle>
      )}
      {tally ?? (dek ? <p className="ds-archive-head__dek">{dek}</p> : null)}
      {opening}
      {view === null ? null : (
        <div className="ds-archive-head__views" data-archive-views>
          <Segmented
            label="Show records as"
            value={view}
            options={[
              { value: 'list', label: 'List', href: hrefs.list },
              { value: 'timeline', label: 'Timeline', href: hrefs.timeline },
            ]}
          />
        </div>
      )}
      <nav className="ds-archive-head__lenses" aria-label="Archive lenses">
        <Chip href={WHOLE_ARCHIVE.list} selected={lens === null}>
          <FontAwesomeIcon icon={faLayerGroup} className="ds-night-ico" aria-hidden="true" /> All
          records
        </Chip>
        {LENSES.map((item) => (
          <Chip key={item.id} href={item.href} selected={lens === item.id}>
            <FontAwesomeIcon icon={item.icon} className="ds-night-ico" aria-hidden="true" />{' '}
            {item.label}
          </Chip>
        ))}
      </nav>
      {children}
    </header>
  );
}

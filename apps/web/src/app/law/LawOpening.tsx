import React from 'react';
import Link from 'next/link';
import { gapPhrase, whenPhrase, type LawMention, type LawOpeningFacts } from './law-opening';

void React;

function Name({ item }: { readonly item: LawMention }) {
  const link = <Link href={item.href}>{item.label}</Link>;
  return item.italic ? <em>{link}</em> : link;
}

/** The opening under the `/law` head; every name, year and gap comes from the catalog. */
export function LawOpening({ facts }: { readonly facts: LawOpeningFacts }) {
  const { oldest, latest, gaps } = facts;
  return (
    <div className="ds-opening">
      <p className="ds-opening__lede">
        These are the amendments, statutes and court rulings the records keep running into.
        {oldest ? (
          <>
            {' '}
            The oldest is <Name item={oldest} />, {whenPhrase(oldest)}.
          </>
        ) : null}
        {latest ? (
          <>
            {' '}
            The most recent is <Name item={latest} />, {whenPhrase(latest)}.
          </>
        ) : null}
      </p>
      <p>
        {gaps.length > 0
          ? `The list is short and has holes in it. Nothing is entered yet ${gapPhrase(gaps)}. `
          : ''}
        Entries with a legal page quote the text itself, say what it changed, and link to the
        official source.
      </p>
    </div>
  );
}

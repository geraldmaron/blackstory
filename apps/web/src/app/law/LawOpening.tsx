import React from 'react';
import Link from 'next/link';
import { gapPhrase, type LawMention, type LawOpeningFacts } from './law-opening';

void React;

function Name({ item }: { readonly item: LawMention }) {
  const link = <Link href={`/law/${item.slug}`}>{item.label}</Link>;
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
            The oldest is <Name item={oldest} />, {oldest.verb} in {oldest.year}.
          </>
        ) : null}
        {latest ? (
          <>
            {' '}
            The most recent is <Name item={latest} />, {latest.verb} in {latest.year}.
          </>
        ) : null}
      </p>
      <p>
        {gaps.length > 0
          ? `The list is short and has holes in it. Nothing is entered yet ${gapPhrase(gaps)}. `
          : ''}
        Each entry quotes the text itself, says what it changed, and links to the official source.
      </p>
    </div>
  );
}

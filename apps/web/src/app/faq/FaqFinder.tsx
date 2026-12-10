'use client';

/**
 * Narrows the server-rendered questions as the reader types. The server HTML stays the source:
 * this toggles `hidden` on the existing `<details>` items, their sections and the contents
 * entries, and renders nothing until hydration, so with JavaScript off the page is the full list.
 * A deep link to a question clears the filter so its target is never hidden.
 */
import React, { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { matchesQuery } from './faq-match';

void React;

export function FaqFinder({ sections }: { readonly sections: readonly string[] }) {
  const inputId = useId();
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState<{ matched: number; total: number } | null>(null);

  useEffect(() => {
    setReady(true);
    const clear = () => setQuery('');
    window.addEventListener('hashchange', clear);
    return () => window.removeEventListener('hashchange', clear);
  }, []);

  useEffect(() => {
    let matched = 0;
    let total = 0;
    for (const id of sections) {
      const section = document.getElementById(id);
      let sectionMatches = 0;
      section?.querySelectorAll<HTMLElement>('.ds-faq__item').forEach((item) => {
        const match = matchesQuery(item.textContent ?? '', query);
        item.hidden = !match;
        total += 1;
        if (match) sectionMatches += 1;
      });
      if (section) section.hidden = sectionMatches === 0;
      const link = document.querySelector(`.ds-doc-toc__link[href="#${id}"]`);
      if (link?.parentElement) link.parentElement.hidden = sectionMatches === 0;
      matched += sectionMatches;
    }
    setShown({ matched, total });
  }, [query, sections]);

  if (!ready) return null;

  return (
    <div className="ds-faq-find">
      <label className="ds-faq-find__label" htmlFor={inputId}>
        Find a question
      </label>
      <input
        id={inputId}
        className="ds-faq-find__input"
        type="search"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <p className="ds-faq-find__count" aria-live="polite">
        {shown === null || query.trim() === ''
          ? null
          : shown.matched === 0
            ? 'No question matches. '
            : `${shown.matched} of ${shown.total} questions`}
        {shown?.matched === 0 ? <Link href="/support">Ask it directly</Link> : null}
      </p>
    </div>
  );
}

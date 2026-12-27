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
  const [allExpanded, setAllExpanded] = useState(false);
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
    const filtering = query.trim() !== '';
    for (const id of sections) {
      const section = document.getElementById(id);
      let sectionMatches = 0;
      section?.querySelectorAll<HTMLDetailsElement>('.ds-faq__item').forEach((item) => {
        const match = matchesQuery(item.textContent ?? '', query);
        item.hidden = !match;
        if (filtering && match) {
          item.open = true;
        }
        total += 1;
        if (match) sectionMatches += 1;
      });
      if (section) section.hidden = sectionMatches === 0;
      document
        .querySelectorAll<HTMLElement>(
          `.ds-doc-toc__link[href="#${id}"], .ds-faq-jump__link[href="#${id}"]`,
        )
        .forEach((link) => {
          if (link.parentElement) link.parentElement.hidden = sectionMatches === 0;
        });
      matched += sectionMatches;
    }
    setShown({ matched, total });
  }, [query, sections]);

  const toggleAll = () => {
    const next = !allExpanded;
    for (const id of sections) {
      const section = document.getElementById(id);
      section?.querySelectorAll<HTMLDetailsElement>('.ds-faq__item').forEach((item) => {
        if (!item.hidden) item.open = next;
      });
    }
    setAllExpanded(next);
  };

  if (!ready) return null;

  return (
    <div className="ds-faq-find">
      <div className="ds-faq-find__row">
        <div className="ds-faq-find__field">
          <label className="ds-faq-find__label" htmlFor={inputId}>
            Filter questions
          </label>
          <div className="ds-faq-find__control">
            <svg className="ds-faq-find__icon" viewBox="0 0 16 16" aria-hidden="true">
              <circle cx="7" cy="7" r="4.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path
                d="m10.5 10.5 3.25 3.25"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <input
              id={inputId}
              className="ds-faq-find__input"
              type="search"
              autoComplete="off"
              placeholder="Search AI, grades, citations, privacy..."
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query.trim() !== '' ? (
              <button
                type="button"
                className="ds-faq-find__clear"
                onClick={() => setQuery('')}
                aria-label="Clear filter"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
        <button type="button" className="ds-faq-find__toggle" onClick={toggleAll}>
          {allExpanded ? 'Collapse all' : 'Expand all'}
        </button>
      </div>
      <p className="ds-faq-find__count" aria-live="polite">
        {shown === null || query.trim() === ''
          ? null
          : shown.matched === 0
            ? 'No matching questions. '
            : `Showing ${shown.matched} of ${shown.total} questions`}
        {shown?.matched === 0 ? <Link href="/support">Ask directly</Link> : null}
      </p>
    </div>
  );
}

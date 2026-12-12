'use client';

/**
 * Interactive Presidential Era Context & Vector Filter module for the Unified Dossier.
 * Uses BlackStory's live published `/presidents` archive + Font Awesome semantic icons.
 * Strictly honors P-02 Evidence Honesty: clearly framed as concurrent federal era context.
 */
import React, { useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowUpRightFromSquare,
  faGavel,
  faLandmark,
  faLink,
  faScaleBalanced,
  faScroll,
  faUserCheck,
  faUserLock,
} from '@fortawesome/free-solid-svg-icons';
import type {
  PresidentialEraSummary,
  PresidentialVectorKey,
} from '../../lib/presidents/presidential-context';

void React;

type FilterKey = 'all' | PresidentialVectorKey;

const VECTOR_FILTERS: readonly {
  readonly key: FilterKey;
  readonly label: string;
  readonly icon: typeof faLandmark;
}[] = [
  { key: 'all', label: 'All Concurrent', icon: faLandmark },
  { key: 'enslavement', label: 'Enslaved People', icon: faLink },
  { key: 'legislation', label: 'Federal Statutes', icon: faScroll },
  { key: 'courts', label: 'Courts & Citizenship', icon: faScaleBalanced },
  { key: 'enforcement', label: 'Executive Action', icon: faGavel },
];

export function StudioPresidentialVectors({
  context,
}: {
  readonly context: PresidentialEraSummary;
}) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [selectedSlug, setSelectedSlug] = useState<string>(context.entries[0]?.slug ?? '');

  const filtered = useMemo(() => {
    if (filter === 'all') return context.entries;
    if (filter === 'enslavement') {
      return context.entries.filter((e) => e.enslavementStanding === 'enslaved_people');
    }
    return context.entries.filter((e) => e.vectors.includes(filter));
  }, [context.entries, filter]);

  const active =
    filtered.find((e) => e.slug === selectedSlug) ?? filtered[0] ?? context.entries[0] ?? null;

  if (context.entries.length === 0) return null;

  return (
    <section className="st-pres" aria-labelledby="studio-presidents-heading">
      <div className="st-pres__head">
        <div className="st-pres__head-main">
          <h2 id="studio-presidents-heading" className="st-pres__title">
            <FontAwesomeIcon icon={faLandmark} className="st-ico" aria-hidden="true" />
            Presidential Era Context &amp; Vectors
          </h2>
          <p className="st-pres__scope">
            {context.scopeLabel} · {context.enslavedCount} of {context.totalConcurrent} concurrent
            presidents documented as enslaving people
          </p>
        </div>

        <div className="st-pres__filters" role="group" aria-label="Filter presidencies by vector">
          {VECTOR_FILTERS.map((item) => {
            const on = filter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className={`st-pres__filter ${on ? 'st-pres__filter--on' : ''}`}
                aria-pressed={on}
                onClick={() => setFilter(item.key)}
              >
                <FontAwesomeIcon
                  icon={item.icon}
                  className="st-ico st-ico--xs"
                  aria-hidden="true"
                />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {context.predatesPresidencyNote ? (
        <p className="st-pres__preface">
          {context.predatesPresidencyNote} {context.scopeNote}
        </p>
      ) : (
        <p className="st-pres__preface">{context.scopeNote}</p>
      )}

      <div className="st-pres__body">
        <div className="st-pres__rail" role="listbox" aria-label="Concurrent U.S. presidents">
          {filtered.map((entry) => {
            const isSelected = active?.slug === entry.slug;
            return (
              <button
                key={entry.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`st-pres__item ${isSelected ? 'st-pres__item--active' : ''}`}
                onClick={() => setSelectedSlug(entry.slug)}
              >
                <span className="st-pres__item-top">
                  <strong className="st-pres__item-name">{entry.title}</strong>
                  <span className="st-pres__item-era">{entry.eraLabel}</span>
                </span>
                <span className="st-pres__item-tags">
                  {entry.enslavementStanding === 'enslaved_people' ? (
                    <span className="st-vtag st-vtag--mahogany">
                      <FontAwesomeIcon
                        icon={faUserLock}
                        className="st-ico st-ico--xs"
                        aria-hidden="true"
                      />
                      Enslaved people
                    </span>
                  ) : entry.enslavementStanding === 'did_not_enslave' ? (
                    <span className="st-vtag st-vtag--quiet">
                      <FontAwesomeIcon
                        icon={faUserCheck}
                        className="st-ico st-ico--xs"
                        aria-hidden="true"
                      />
                      Did not enslave
                    </span>
                  ) : null}
                  {entry.vectors.includes('legislation') ? (
                    <span className="st-vtag">
                      <FontAwesomeIcon
                        icon={faScroll}
                        className="st-ico st-ico--xs"
                        aria-hidden="true"
                      />
                      Statutes
                    </span>
                  ) : null}
                  {entry.vectors.includes('courts') ? (
                    <span className="st-vtag">
                      <FontAwesomeIcon
                        icon={faScaleBalanced}
                        className="st-ico st-ico--xs"
                        aria-hidden="true"
                      />
                      Courts
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        {active ? (
          <article className="st-pres__detail" aria-label={`${active.title} presidential record`}>
            <div className="st-pres__detail-head">
              {active.portraitUrl ? (
                /* eslint-disable-next-line @next/next/no-img-element -- external archival image; avoids Vercel Image Optimization spend */
                <img
                  src={active.portraitUrl}
                  alt={active.portraitAlt ?? active.title}
                  width={64}
                  height={80}
                  className="st-pres__portrait"
                />
              ) : null}
              <div className="st-pres__detail-meta">
                <span className="st-pres__pos">
                  {active.positionLabel} · {active.eraLabel}
                </span>
                <h3 className="st-pres__detail-name">{active.title}</h3>
                <p className="st-pres__detail-standing">
                  <FontAwesomeIcon
                    icon={
                      active.enslavementStanding === 'did_not_enslave' ? faUserCheck : faUserLock
                    }
                    className="st-ico st-ico--xs"
                    aria-hidden="true"
                  />
                  {active.enslavementNote}
                </p>
              </div>
            </div>

            <p className="st-pres__summary">{active.summary}</p>

            {active.keyActs.length > 0 ? (
              <div className="st-pres__acts">
                <h4 className="st-pres__acts-title">Documented Federal Actions</h4>
                <ul className="st-pres__acts-list">
                  {active.keyActs.map((act, i) => (
                    <li key={`${active.slug}-act-${i}`} className="st-pres__act">
                      <span className="st-pres__act-yr">{act.year ?? 'Record'}</span>
                      <span>{act.text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="st-pres__detail-foot">
              <span className="st-pres__refs">
                {active.referenceCount} cited primary &amp; scholarly sources
              </span>
              <a href={active.href} className="st-pres__deep-link">
                Read full presidential dossier
                <FontAwesomeIcon
                  icon={faArrowUpRightFromSquare}
                  className="st-ico st-ico--xs"
                  aria-hidden="true"
                />
              </a>
            </div>
          </article>
        ) : null}
      </div>
    </section>
  );
}

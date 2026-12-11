'use client';

/**
 * Grouped Institutional Authority Seals / Provenance Artifacts.
 * Replaces repetitive raw database boilerplate sentences with scannable institutional seals,
 * direct outbound links, evidence grades, and an optional click-to-inspect holdings drawer.
 */
import React, { useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowUpRightFromSquare } from '@fortawesome/free-solid-svg-icons';
import { confidenceIconFor } from '../../lib/map-experience/confidence-icons';
import type { StudioAuthoritySeal } from './studio-data';

void React;

export type StudioAuthoritySealsProps = {
  readonly seals: readonly StudioAuthoritySeal[];
  readonly variant: 'obsidian' | 'paper' | 'bento';
};

/** Crisp geometric emblem per authority in a single consistent 1.5px stroke weight. */
function SealEmblem({ id }: { readonly id: string }) {
  if (id === 'loc') {
    return (
      <svg viewBox="0 0 28 28" width="24" height="24" fill="none" aria-hidden="true">
        <path
          d="M4 22h20M6 19h16M8 10v9M14 10v9M20 10v9M5 10h18L14 5 5 10Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (id === 'nps') {
    return (
      <svg viewBox="0 0 28 28" width="24" height="24" fill="none" aria-hidden="true">
        <path
          d="M14 3.5 23 8.5v7c0 4.5-3.9 7.8-9 9-5.1-1.2-9-4.5-9-9v-7l9-5Z"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M14 9v9M10.5 14.5 14 10.5l3.5 4"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (id === 'ghs') {
    return (
      <svg viewBox="0 0 28 28" width="24" height="24" fill="none" aria-hidden="true">
        <rect x="6" y="4.5" width="16" height="14" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="M14 18.5v5.5M9.5 9.5h9M9.5 13.5h6.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 28 28" width="24" height="24" fill="none" aria-hidden="true">
      <circle cx="14" cy="14" r="9.5" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="14" cy="14" r="3" stroke="currentColor" strokeWidth="1.4" />
      <path d="M14 4.5v3M14 20.5v3M4.5 14h3M20.5 14h3" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function StudioAuthoritySeals({ seals, variant }: StudioAuthoritySealsProps) {
  const [openId, setOpenId] = useState<string | null>(seals[0]?.id ?? null);
  const activeSeal = seals.find((s) => s.id === openId) ?? null;

  return (
    <div className={`st-seals st-seals--${variant}`}>
      <div className="st-seals__grid" role="tablist" aria-label="Corroborating authorities">
        {seals.map((seal) => {
          const isOpen = openId === seal.id;
          return (
            <button
              key={seal.id}
              type="button"
              role="tab"
              aria-selected={isOpen}
              className={`st-seal ${isOpen ? 'st-seal--active' : ''}`}
              onClick={() => setOpenId(isOpen ? null : seal.id)}
            >
              <span className="st-seal__emblem">
                <SealEmblem id={seal.id} />
              </span>
              <span className="st-seal__body">
                <span className="st-seal__issuer">{seal.issuer}</span>
                <span className="st-seal__role">{seal.role}</span>
              </span>
              <span className="st-seal__meta">
                <span className="st-seal__count">
                  {seal.holdings.length} {seal.holdings.length === 1 ? 'record' : 'records'}
                </span>
                <span className={`st-seal__grade st-seal__grade--${seal.confidenceLevel}`}>
                  <FontAwesomeIcon
                    icon={confidenceIconFor(seal.confidenceLevel)}
                    className="st-ico st-ico--xs"
                    aria-hidden="true"
                  />
                  {seal.evidenceGrade}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {activeSeal ? (
        <div
          className="st-seal-drawer"
          role="tabpanel"
          aria-label={`${activeSeal.issuer} holdings`}
        >
          <div className="st-seal-drawer__head">
            <div>
              <strong className="st-seal-drawer__issuer">{activeSeal.issuer}</strong>
              <span className="st-seal-drawer__domain">{activeSeal.domain}</span>
            </div>
            <span className="st-seal-drawer__grade">{activeSeal.evidenceGrade}</span>
          </div>
          <ul className="st-seal-drawer__list">
            {activeSeal.holdings.map((holding) => (
              <li key={holding.id} className="st-seal-drawer__item">
                <div className="st-seal-drawer__item-main">
                  <span className="st-seal-drawer__predicate">{holding.predicate}</span>
                  {holding.href ? (
                    <a
                      href={holding.href}
                      target="_blank"
                      rel="noreferrer"
                      className="st-seal-drawer__link"
                    >
                      {holding.title}
                      <FontAwesomeIcon
                        icon={faArrowUpRightFromSquare}
                        className="st-ico st-ico--xs"
                        aria-hidden="true"
                      />
                    </a>
                  ) : (
                    <span className="st-seal-drawer__title">{holding.title}</span>
                  )}
                </div>
                <span className="st-seal-drawer__item-grade">{holding.evidenceGrade}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

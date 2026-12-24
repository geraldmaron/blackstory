'use client';

/**
 * Grouped Institutional Authority Seals for production entity records.
 * Graduated from `/_studio` (`StudioAuthoritySeals`): groups an entity's cited sources by
 * publisher/authority into scannable seals with Font Awesome icons, confidence badges, and a
 * click-to-inspect holdings drawer.
 */
import React, { useMemo, useState } from 'react';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowUpRightFromSquare,
  faBookOpen,
  faBuildingColumns,
  faLandmark,
  faShieldHalved,
} from '@fortawesome/free-solid-svg-icons';
import {
  confidenceIconFor,
  type ConfidenceTierKey,
} from '../../lib/map-experience/confidence-icons';
import { confidenceTierPhrase } from '../../lib/evidence/confidence-language';
import type { EvidenceItem } from '../evidence/EvidenceList';

void React;

type AuthorityGroup = {
  readonly id: string;
  readonly issuer: string;
  readonly domain: string;
  readonly icon: IconDefinition;
  readonly level: ConfidenceTierKey;
  readonly items: readonly EvidenceItem[];
};

const LEVEL_RANK: Readonly<Record<ConfidenceTierKey, number>> = {
  high: 3,
  medium: 2,
  low: 1,
  unrated: 0,
};

function domainOf(href: string | undefined): string {
  if (!href) return '';
  try {
    return new URL(href).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function issuerIconFor(issuer: string, domain: string): IconDefinition {
  const hay = `${issuer} ${domain}`.toLowerCase();
  if (
    /(library of congress|loc\.gov|archives\.gov|national archives|smithsonian|museum)/.test(hay)
  ) {
    return faBuildingColumns;
  }
  if (/(nps\.gov|national park|register|state\.|gov\b|courthouse|census)/.test(hay)) {
    return faShieldHalved;
  }
  if (/(society|encyclopedia|university|press|journal|history|newspaper)/.test(hay)) {
    return faBookOpen;
  }
  return faLandmark;
}

function cleanIssuer(raw: string): string {
  return raw
    .replace(/^documented\s+by\s*:\s*/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function RecordAuthoritySeals({ items }: { readonly items: readonly EvidenceItem[] }) {
  const groups = useMemo<readonly AuthorityGroup[]>(() => {
    const map = new Map<
      string,
      {
        issuer: string;
        domain: string;
        level: ConfidenceTierKey;
        items: EvidenceItem[];
      }
    >();

    for (const item of items) {
      const domain = domainOf(item.source.href);
      const rawIssuer =
        item.source.publisher?.trim() || domain || item.source.title || 'Archive source';
      const issuer = cleanIssuer(rawIssuer) || 'Archive source';
      const key = issuer.toLowerCase();
      const level: ConfidenceTierKey = item.level ?? 'unrated';
      const existing = map.get(key);
      if (existing) {
        existing.items.push(item);
        if (LEVEL_RANK[level] > LEVEL_RANK[existing.level]) {
          existing.level = level;
        }
        if (!existing.domain && domain) existing.domain = domain;
      } else {
        map.set(key, { issuer, domain, level, items: [item] });
      }
    }

    return [...map.entries()]
      .map(([id, g]) => ({
        id,
        issuer: g.issuer,
        domain: g.domain,
        icon: issuerIconFor(g.issuer, g.domain),
        level: g.level,
        items: g.items,
      }))
      .sort((a, b) => b.items.length - a.items.length || LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
  }, [items]);

  const [openId, setOpenId] = useState<string | null>(null);
  const active = groups.find((g) => g.id === openId) ?? null;

  if (groups.length === 0) return null;

  return (
    <div className="ds-seals" aria-label="Corroborating authorities">
      <div className="ds-seals__grid" role="tablist" aria-label="Source publishers">
        {groups.map((group) => {
          const isOpen = openId === group.id;
          return (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={isOpen}
              className={`ds-seal ${isOpen ? 'ds-seal--active' : ''}`}
              onClick={() => setOpenId(isOpen ? null : group.id)}
            >
              <span className="ds-seal__emblem" aria-hidden="true">
                <FontAwesomeIcon icon={group.icon} className="ds-rec-ico" />
              </span>
              <span className="ds-seal__body">
                <span className="ds-seal__issuer">{group.issuer}</span>
                {group.domain && group.domain.toLowerCase() !== group.issuer.toLowerCase() ? (
                  <span className="ds-seal__domain">{group.domain}</span>
                ) : null}
              </span>
              <span className="ds-seal__meta">
                <span className="ds-seal__count">
                  {group.items.length} {group.items.length === 1 ? 'citation' : 'citations'}
                </span>
                <span className={`ds-seal__grade ds-seal__grade--${group.level}`}>
                  <FontAwesomeIcon
                    icon={confidenceIconFor(group.level)}
                    className="ds-rec-ico ds-rec-ico--xs"
                    aria-hidden="true"
                  />
                  <span>{confidenceTierPhrase(group.level)}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {active ? (
        <div className="ds-seal-drawer" role="tabpanel" aria-label={`${active.issuer} citations`}>
          <div className="ds-seal-drawer__head">
            <div className="ds-seal-drawer__title-row">
              <FontAwesomeIcon
                icon={active.icon}
                className="ds-rec-ico ds-rec-ico--accent"
                aria-hidden="true"
              />
              <strong className="ds-seal-drawer__issuer">{active.issuer}</strong>
              {active.domain && active.domain.toLowerCase() !== active.issuer.toLowerCase() ? (
                <span className="ds-seal-drawer__domain">{active.domain}</span>
              ) : null}
            </div>
            <span className="ds-seal-drawer__grade">
              <FontAwesomeIcon
                icon={confidenceIconFor(active.level)}
                className="ds-rec-ico ds-rec-ico--xs"
                aria-hidden="true"
              />
              {confidenceTierPhrase(active.level)}
            </span>
          </div>
          <ul className="ds-seal-drawer__list">
            {active.items.map((item) => (
              <li key={item.id} className="ds-seal-drawer__item">
                {item.source.href ? (
                  <a
                    href={item.source.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ds-seal-drawer__link"
                  >
                    <span>{item.source.title}</span>
                    <FontAwesomeIcon
                      icon={faArrowUpRightFromSquare}
                      className="ds-rec-ico ds-rec-ico--xs"
                      aria-hidden="true"
                    />
                  </a>
                ) : (
                  <span className="ds-seal-drawer__text">{item.source.title}</span>
                )}
                {item.source.date ? (
                  <span className="ds-seal-drawer__date">{item.source.date}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

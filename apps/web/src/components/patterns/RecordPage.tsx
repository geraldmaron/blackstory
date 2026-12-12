/**
 * Exhibition Bento Dossier & Archive Paper Reading Folio for every record family
 * (`/place/[slug]`, `/entity/[id]`, `/invention/[slug]`, `/books/[slug]`, `/law/[slug]`).
 *
 * Built clean-slate on `ui.css` — zero legacy `record-page.css`, zero `<dl>` metadata walls,
 * zero glass cards. Upper Obsidian Bento Dossier (Monumental Year Span, 1-click Split Atlas
 * 3D Map, Clean Proximity List) dissolves seamlessly into textured Archive Paper Reading Folio.
 */
import React, { type ReactNode } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowDown,
  faArrowLeft,
  faArrowRight,
  faArrowUpRightFromSquare,
  faBookOpen,
  faClockRotateLeft,
  faLocationDot,
  faMapLocationDot,
  faPenToSquare,
  faShieldHalved,
} from '@fortawesome/free-solid-svg-icons';
import { SITED_RANK, type Light } from '../../lib/night/lights';
import { LocateGlyph, NearLink } from '../night/NearLink';
import { DossierMapBento } from '../dossier/DossierMapBento';
import { RecordCite, type RecordCiteSource } from './RecordCite';

void React;

export type RecordLink = { readonly href: string; readonly label: string };

export type RecordFact = {
  readonly label: 'Where' | 'When' | 'Evidence';
  readonly value: ReactNode;
  readonly detail?: ReactNode;
};

export type RecordActions = {
  readonly map?: { readonly href: string; readonly label: string };
  readonly externalMapsHref?: string;
  readonly extra?: {
    readonly href: string;
    readonly label: string;
    readonly rel?: string;
    readonly note?: string;
  };
  readonly correctionHref: string;
  readonly cite?: RecordCiteSource;
};

export type RecordFileRow = { readonly label: string; readonly value: ReactNode };

export type RecordPagerProps = {
  readonly label: string;
  readonly position?: string;
  readonly previous?: RecordLink;
  readonly next?: RecordLink;
};

export type RecordPageProps = {
  readonly crumb: RecordLink;
  readonly title: string;
  readonly meta: readonly string[];
  readonly ledeText: string;
  readonly lede?: ReactNode;
  readonly note?: ReactNode;
  readonly tags?: readonly RecordLink[];
  readonly facts: readonly RecordFact[];
  readonly lead?: ReactNode;
  readonly light?: Light | null;
  readonly actions: RecordActions;
  readonly children: ReactNode;
  readonly file: readonly RecordFileRow[];
  readonly pager?: RecordPagerProps;
  readonly quiet?: boolean;
  readonly cloth: {
    readonly kind: string;
    readonly years?: readonly [first: number, last: number] | undefined;
    readonly sources?: number | undefined;
  };
};

export { formatRecordDate } from './format-record-date';

export function RecordBeat({
  id,
  title,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly children: ReactNode;
}) {
  const headingId = `${id}-heading`;
  return (
    <section className="bs-section" id={id} aria-labelledby={headingId}>
      <div className="bs-section__head">
        <h2 className="bs-section__title" id={headingId}>
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

export function RecordProse({ children }: { readonly children: ReactNode }) {
  return <div className="bs-prose">{children}</div>;
}

export type RecordConnection = {
  readonly href: string;
  readonly name: string;
  readonly relation: string;
  readonly kind?: string;
  readonly external?: boolean;
};

export function RecordConnections({
  connections,
}: {
  readonly connections: readonly RecordConnection[];
}) {
  return (
    <ul className="bs-ledger-list">
      {connections.map((connection) => {
        const relation = [connection.kind, connection.relation].filter(Boolean).join(' · ');
        const content = (
          <>
            <span className="bs-ledger-title">
              {connection.name}
              {connection.external ? (
                <FontAwesomeIcon
                  icon={faArrowUpRightFromSquare}
                  className="bs-ico"
                  style={{ marginLeft: 8, fontSize: '0.75em' }}
                  aria-hidden="true"
                />
              ) : null}
            </span>
            {relation ? <span className="bs-ledger-meta">{relation}</span> : null}
          </>
        );
        return (
          <li key={`${connection.href}|${connection.name}`} className="bs-ledger-item">
            {connection.external ? (
              <a className="bs-ledger-link" href={connection.href} rel="noopener noreferrer">
                {content}
              </a>
            ) : (
              <Link className="bs-ledger-link" href={connection.href} prefetch={false}>
                {content}
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function RecordPager({ label, position, previous, next }: RecordPagerProps) {
  if (!previous && !next) return null;
  return (
    <nav className="bs-section bs-record-pager" aria-label={label}>
      {position ? (
        <div className="bs-record-pager__meta">
          <span>Archive list</span>
          <span>{position}</span>
        </div>
      ) : null}
      <div className="bs-record-pager__grid">
        {previous ? (
          <Link
            className="bs-record-pager__cell bs-record-pager__cell--prev"
            href={previous.href}
            rel="prev"
            prefetch={false}
          >
            <span className="bs-record-pager__dir">
              <FontAwesomeIcon icon={faArrowLeft} className="bs-ico" aria-hidden="true" />
              <span>Previous record</span>
            </span>
            <span className="bs-record-pager__title">{previous.label}</span>
          </Link>
        ) : (
          <span className="bs-record-pager__empty" aria-hidden="true" />
        )}
        {next ? (
          <Link
            className="bs-record-pager__cell bs-record-pager__cell--next"
            href={next.href}
            rel="next"
            prefetch={false}
          >
            <span className="bs-record-pager__dir">
              <span>Next record</span>
              <FontAwesomeIcon icon={faArrowRight} className="bs-ico" aria-hidden="true" />
            </span>
            <span className="bs-record-pager__title">{next.label}</span>
          </Link>
        ) : (
          <span className="bs-record-pager__empty" aria-hidden="true" />
        )}
      </div>
    </nav>
  );
}

function factIconFor(label: RecordFact['label']) {
  switch (label) {
    case 'Where':
      return faLocationDot;
    case 'When':
      return faClockRotateLeft;
    case 'Evidence':
      return faShieldHalved;
  }
}

export function RecordPage({
  crumb,
  title,
  meta,
  ledeText,
  lede,
  note,
  tags,
  facts,
  lead,
  light,
  actions,
  children,
  file,
  pager,
  quiet = false,
  cloth,
}: RecordPageProps) {
  const hasLede = ledeText.trim().length > 0;
  const years = cloth.years;
  const hasSpan = years && years[0] > 0 && years[1] > 0;

  const heroContent = (
    <>
      <div>
        {meta.length > 0 ? <p className="bs-kicker">{meta.join(' · ')}</p> : null}
        <h1 id="record-title" className="bs-bento__title">
          {title}
        </h1>
        {light?.place ? (
          <p className="bs-bento__place">
            <FontAwesomeIcon
              icon={faLocationDot}
              className="bs-ico bs-ico--copper"
              aria-hidden="true"
            />
            <span>{light.place}</span>
          </p>
        ) : null}
        {hasLede ? <p className="bs-bento__summary">{lede ?? ledeText}</p> : null}
      </div>

      {hasSpan ? (
        <div className="bs-monument" aria-label={`Documented span ${years[0]} to ${years[1]}`}>
          <span className="bs-monument__year">{years[0]}</span>
          {years[1] > years[0] ? (
            <>
              <span className="bs-monument__bridge" aria-hidden="true">
                <span className="bs-monument__line" />
                <span className="bs-monument__span">{years[1] - years[0]} yrs</span>
                <span className="bs-monument__line" />
              </span>
              <span className="bs-monument__year">{years[1]}</span>
            </>
          ) : (
            <span className="bs-monument__bridge" aria-hidden="true">
              <span className="bs-monument__line" />
              <span className="bs-monument__span">Documented year</span>
            </span>
          )}
        </div>
      ) : null}

      {facts.length > 0 ? (
        <div
          className="bs-dossier-facts"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            gap: 16,
            padding: '14px 0',
            borderBottom: '1px solid var(--bs-rule-dark)',
          }}
        >
          {facts.map((fact) => (
            <div key={fact.label}>
              <div className="bs-kicker bs-dossier-fact__label" style={{ marginBottom: 6 }}>
                <FontAwesomeIcon
                  icon={factIconFor(fact.label)}
                  className="bs-ico bs-ico--copper"
                  aria-hidden="true"
                />
                <span>{fact.label}</span>
              </div>
              <div style={{ fontSize: 14, color: 'var(--bs-text-on-dark)', fontWeight: 500 }}>
                {fact.value}
              </div>
              {fact.detail ? (
                <div style={{ fontSize: 12, color: 'var(--bs-subtle-on-dark)', marginTop: 4 }}>
                  {fact.detail}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {note ? <div className="bs-dossier-note">{note}</div> : null}

      <div className="bs-atlas-actions" style={{ marginBottom: 0 }}>
        <a href="#reading-folio" className="bs-btn bs-btn--primary">
          <FontAwesomeIcon icon={faBookOpen} className="bs-ico" aria-hidden="true" />
          <span>Read full record</span>
          <FontAwesomeIcon icon={faArrowDown} className="bs-ico" aria-hidden="true" />
        </a>
        {light && light.rank >= SITED_RANK ? (
          <NearLink className="bs-btn" place={{ name: light.place, c: light.c, from: light.id }}>
            <LocateGlyph />
            <span>Explore nearby</span>
          </NearLink>
        ) : actions.map ? (
          <Link className="bs-btn" href={actions.map.href} prefetch={false}>
            <FontAwesomeIcon icon={faMapLocationDot} className="bs-ico" aria-hidden="true" />
            <span>{actions.map.label}</span>
          </Link>
        ) : null}
        {actions.externalMapsHref ? (
          <a
            className="bs-btn"
            href={actions.externalMapsHref}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>Open in maps</span>
            <FontAwesomeIcon
              icon={faArrowUpRightFromSquare}
              className="bs-ico"
              aria-hidden="true"
            />
          </a>
        ) : null}
        {actions.cite ? <RecordCite {...actions.cite} accessed={new Date().toISOString()} /> : null}
        <Link className="bs-btn" href={actions.correctionHref} prefetch={false}>
          <FontAwesomeIcon icon={faPenToSquare} className="bs-ico" aria-hidden="true" />
          <span>Request a correction</span>
        </Link>
      </div>

      {tags && tags.length > 0 ? (
        <nav aria-label="Topics" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {tags.map((tag) => (
            <Link key={tag.href} href={tag.href} prefetch={false} className="bs-btn bs-btn--sm">
              {tag.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </>
  );

  return (
    <main id="main" className="bs-surface bs-surface--obsidian" data-quiet={quiet ? '' : undefined}>
      {/* Register 2 Upper: Exhibition Bento Dossier on Obsidian */}
      <div className="bs-dossier-obsidian">
        <div className="bs-container">
          <nav className="bs-dossier-crumb" aria-label="Breadcrumb">
            <Link href={crumb.href} prefetch={false}>
              <FontAwesomeIcon
                icon={faArrowLeft}
                className="bs-ico"
                style={{ marginRight: 6 }}
                aria-hidden="true"
              />
              {crumb.label}
            </Link>
            <span aria-hidden="true">/</span>
            <span>{title}</span>
          </nav>

          {light ? (
            <DossierMapBento title={title} light={light} quiet={quiet} heroContent={heroContent} />
          ) : (
            <div className="bs-bento">
              <section
                className="bs-bento__cell bs-bento__cell--full-hero"
                aria-label="Record overview"
              >
                {heroContent}
              </section>
            </div>
          )}
        </div>
      </div>

      {/* Smooth Tonal Dissolve from Obsidian Dossier into Archive Paper Reading Folio */}
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio" id="reading-folio">
        <div className="bs-folio__bar">
          <span className="bs-kicker bs-kicker--light" style={{ margin: 0 }}>
            Full record
          </span>
          <div className="bs-folio__bar-meta">
            {hasSpan ? (
              <span>{years[0] === years[1] ? years[0] : `${years[0]} to ${years[1]}`}</span>
            ) : null}
            {hasSpan && cloth.sources ? <span aria-hidden="true">·</span> : null}
            {cloth.sources ? (
              <span>
                {cloth.sources} {cloth.sources === 1 ? 'cited source' : 'cited sources'}
              </span>
            ) : null}
          </div>
        </div>

        <div className="bs-folio__layout">
          <div>
            {children}
            {pager ? <RecordPager {...pager} /> : null}
          </div>

          <aside className="bs-folio__rail" aria-label="Record details">
            {lead ? <div className="bs-folio__card">{lead}</div> : null}

            {actions.extra ? (
              <div className="bs-folio__card">
                <p className="bs-folio__card-title">Edition</p>
                <a
                  className="bs-btn bs-btn--light"
                  href={actions.extra.href}
                  rel={actions.extra.rel ?? 'noopener noreferrer'}
                  target="_blank"
                  style={{ width: '100%' }}
                >
                  <span>{actions.extra.label}</span>
                  <FontAwesomeIcon
                    icon={faArrowUpRightFromSquare}
                    className="bs-ico"
                    aria-hidden="true"
                  />
                </a>
                {actions.extra.note ? (
                  <p style={{ margin: '10px 0 0', fontSize: 12.5, color: 'var(--bs-folio-muted)' }}>
                    {actions.extra.note}
                  </p>
                ) : null}
              </div>
            ) : null}

            {file.length > 0 ? (
              <div className="bs-folio__card">
                <p className="bs-folio__card-title">Archival file</p>
                <ul className="bs-ledger-list">
                  {file.map((row) => (
                    <li
                      key={row.label}
                      className="bs-ledger-item"
                      style={{ padding: '10px 0', display: 'grid', gap: 4 }}
                    >
                      <span
                        style={{
                          fontFamily: 'var(--ds-font-mono), monospace',
                          fontSize: 10.5,
                          letterSpacing: '0.1em',
                          textTransform: 'uppercase',
                          color: 'var(--bs-folio-muted)',
                        }}
                      >
                        {row.label}
                      </span>
                      <div style={{ fontSize: 13.5, color: 'var(--bs-folio-text)' }}>
                        {row.value}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </aside>
        </div>
      </div>
    </main>
  );
}

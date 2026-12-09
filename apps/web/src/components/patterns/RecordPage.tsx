/**
 * The record page: one anatomy for every record family (entity, place, invention, law, book), on
 * the night stage (docs/ui/redesign-2026-12.md section 8, "Record").
 *
 * Families pass data, never layout. In reading order:
 *   1. the caption, on glass over the map and tied to the record's own light: the way back, kind
 *      and place, the name, the record at a glance (Where, When, Evidence) and its actions
 *   2. the page, on solid ink below the map: the summary, then the body beats (`RecordBeat`) in
 *      the order the family passes them, with the lead exhibit and what is nearby beside them
 *   3. the record file, and a prev/next pager only when the reader arrived from a list.
 *
 * The map is the stage itself (`NightHold`), so the page carries no map exhibit of its own. A
 * record with no public place gets a shorter top and the stage at rest. Everything a reader can
 * read renders on the server and reads the same with no map. A `quiet` record (violence-adjacent
 * or sensitive) gets quiet exhibits and a still stage.
 */
import React, { type CSSProperties, type ReactNode } from 'react';
import Link from 'next/link';
import { SectionHeading } from '@repo/ui';
import { SITED_RANK, type Light } from '../../lib/night/lights';
import { LocateGlyph, NearLink } from '../night/NearLink';
import { NightHold } from '../night/NightHold';
import { NightCloth } from '../night/NightCloth';
import { RecordCite, type RecordCiteSource } from './RecordCite';
import { RecordNearby } from './RecordNearby';
import '../../app/record-page.css';

void React;

/** `precisionRank` for a record placed in a town and no finer. */
const CITY_RANK = 2;

export type RecordLink = { readonly href: string; readonly label: string };

export type RecordFact = {
  readonly label: 'Where' | 'When' | 'Evidence';
  readonly value: ReactNode;
  readonly detail?: ReactNode;
};

export type RecordActions = {
  /**
   * A link a family owns into a list of records, named for exactly what it opens (a law opens
   * the records of its era). A placed record needs none: "Explore nearby" opens its own place.
   */
  readonly map?: { readonly href: string; readonly label: string };
  /** "Open in maps": only for a visitable record at site precision. */
  readonly externalMapsHref?: string;
  /**
   * A quiet extra link a family owns (the book's affiliate link), with the one sentence that
   * discloses it directly beneath.
   */
  readonly extra?: {
    readonly href: string;
    readonly label: string;
    readonly rel?: string;
    readonly note?: string;
  };
  readonly correctionHref: string;
  /** What the Cite control cites: this page, at its canonical URL. */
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
  /** The line over the name: kind, place, status. Each a plain word or two. */
  readonly meta: readonly string[];
  /** Plain text of the summary; nothing renders when it is empty. */
  readonly ledeText: string;
  /** The rendered summary; defaults to `ledeText`. */
  readonly lede?: ReactNode;
  /** A one-line content note under the summary (sensitivity, legal disclaimer). */
  readonly note?: ReactNode;
  /** Topic pills under the summary, each a link into the filtered records list. */
  readonly tags?: readonly RecordLink[];
  readonly facts: readonly RecordFact[];
  /** The lead exhibit: the record's photograph or a source document image. A book passes its cover. */
  readonly lead?: ReactNode;
  /**
   * The record as the stage draws it: where its light is and how finely it is placed. Absent for
   * a record with no public place.
   */
  readonly light?: Light | null;
  readonly actions: RecordActions;
  readonly children: ReactNode;
  readonly file: readonly RecordFileRow[];
  readonly pager?: RecordPagerProps;
  /** A violence-adjacent or sensitive record: quiet exhibits, a paper-white light, a still stage. */
  readonly quiet?: boolean;
  /**
   * What the record's cloth and weave are drawn from: its kind picks the motif, its first and
   * last year the dyed blocks, and its count of accepted sources the rows of the weave.
   */
  readonly cloth: {
    readonly kind: string;
    readonly years?: readonly [first: number, last: number] | undefined;
    readonly sources?: number | undefined;
  };
};

export { formatRecordDate } from './format-record-date';

/** One body section: a plain h2 on the text edge, then its content. */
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
    <section className="ds-recpage__beat" id={id} aria-labelledby={headingId}>
      <SectionHeading id={headingId}>{title}</SectionHeading>
      {children}
    </section>
  );
}

/** Prose paragraphs split on blank lines, in the record's reading register. */
export function RecordProse({ children }: { readonly children: ReactNode }) {
  return <div className="ds-recpage__prose">{children}</div>;
}

export type RecordConnection = {
  readonly href: string;
  readonly name: string;
  /** How the two records relate, in words. Empty only for a plain outside link (a law's agency). */
  readonly relation: string;
  readonly kind?: string;
  /** An outside site: marked with an arrow, never prefetched. */
  readonly external?: boolean;
};

/**
 * Ruled two-line rows (name, then relation); the whole row is the link. Used for typed
 * connections, the stories that cite a record and a law's agencies. Nearness or shared membership
 * never qualifies as a connection.
 */
export function RecordConnections({
  connections,
}: {
  readonly connections: readonly RecordConnection[];
}) {
  return (
    <ul className="ds-recpage__links">
      {connections.map((connection) => {
        const relation = [connection.kind, connection.relation].filter(Boolean).join(' · ');
        const inside = (
          <>
            <b>
              {connection.name}
              {connection.external ? <span aria-hidden="true"> ↗</span> : null}
            </b>
            {relation ? <small>{relation}</small> : null}
          </>
        );
        return (
          <li key={`${connection.href}|${connection.name}`}>
            {connection.external ? (
              <a className="ds-recpage__link" href={connection.href} rel="noopener noreferrer">
                {inside}
              </a>
            ) : (
              <Link className="ds-recpage__link" href={connection.href} prefetch={false}>
                {inside}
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
    <nav className="ds-recpage__pager" aria-label={label}>
      {previous ? (
        <Link className="ds-recpage__step" href={previous.href} rel="prev" prefetch={false}>
          <small>
            <span aria-hidden="true">← </span>Previous
          </small>
          <b>{previous.label}</b>
        </Link>
      ) : (
        <span aria-hidden="true" />
      )}
      <span className="ds-recpage__position">{position}</span>
      {next ? (
        <Link
          className="ds-recpage__step ds-recpage__step--next"
          href={next.href}
          rel="next"
          prefetch={false}
        >
          <small>
            Next<span aria-hidden="true"> →</span>
          </small>
          <b>{next.label}</b>
        </Link>
      ) : (
        <span aria-hidden="true" />
      )}
    </nav>
  );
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
  light = null,
  actions,
  children,
  file,
  pager,
  quiet = false,
  cloth,
}: RecordPageProps) {
  // The stage reads the record's quiet state from the light it is handed.
  const held = light ? { ...light, quiet: quiet || light.quiet } : null;
  const hasSummary = ledeText.trim().length > 0;
  // What "nearby" is measured from is never sharper than the record's own placement: a sited
  // record is its own middle, a record placed in a town opens that town, and one known only to a
  // county or a state has no "nearby" to offer.
  const around = !held
    ? null
    : held.rank >= SITED_RANK
      ? {
          name: `Near ${title}`,
          c: held.c,
          note: 'Nearest to this record first.',
          from: held.id,
        }
      : held.rank === CITY_RANK
        ? { name: held.place.split(',')[0]!, c: held.c }
        : null;
  return (
    <main
      className="ds-night-main ds-night-doc ds-recpage"
      id="main"
      data-quiet={quiet ? '' : undefined}
      data-band={held ? undefined : 'short'}
    >
      <NightHold light={held} />
      <article aria-labelledby="record-title">
        <header className="ds-night-doc__top">
          <div
            className="ds-night-card ds-night-glass ds-night-lit ds-recpage__caption"
            style={{ '--sources': Math.min(cloth.sources ?? 0, 10) } as CSSProperties}
          >
            <NightCloth {...cloth} size={12} className="ds-night-card__cloth" />
            <div className="ds-night-card__in">
              <Link className="ds-recpage__crumb" href={crumb.href} prefetch={false}>
                <span aria-hidden="true">←</span> {crumb.label}
              </Link>
              {meta.length > 0 ? <p className="ds-night-eyebrow">{meta.join(' · ')}</p> : null}
              <h1
                id="record-title"
                className="ds-recpage__title"
                data-long={title.length > 44 ? '' : undefined}
              >
                {title}
              </h1>
              <dl className="ds-night-proof" aria-label="Record at a glance">
                {facts.map((fact) => (
                  <div key={fact.label}>
                    <dt>{fact.label}</dt>
                    <dd>
                      {fact.value}
                      {fact.detail ? <small>{fact.detail}</small> : null}
                    </dd>
                  </div>
                ))}
              </dl>
              <nav className="ds-night-actions" aria-label="Record actions">
                {around ? (
                  <NearLink className="ds-night-btn is-primary" place={around}>
                    <LocateGlyph />
                    Explore nearby
                  </NearLink>
                ) : null}
                {actions.map ? (
                  <Link className="ds-night-btn" href={actions.map.href} prefetch={false}>
                    {actions.map.label}
                  </Link>
                ) : null}
                {actions.cite ? (
                  <RecordCite {...actions.cite} accessed={new Date().toISOString()} />
                ) : null}
              </nav>
            </div>
          </div>
        </header>

        <div className="ds-night-doc__sheet">
          <NightCloth {...cloth} size={28} />
          <div className="ds-recpage__grid">
            <div className="ds-recpage__intro">
              {hasSummary ? <p className="ds-recpage__lede">{lede ?? ledeText}</p> : null}
              {tags && tags.length > 0 ? (
                <ul className="ds-recpage__tags" aria-label="Topics">
                  {tags.map((tag) => (
                    <li key={tag.href}>
                      <Link className="ds-recpage__tag" href={tag.href} prefetch={false}>
                        {tag.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
              {note ? <div className="ds-recpage__note">{note}</div> : null}
            </div>

            {/* Beside the reading on a wide window; in one column the photograph follows the
                summary and the rest follows the reading (record-page.css). */}
            <div className="ds-recpage__side">
              {lead ? <div className="ds-recpage__lead">{lead}</div> : null}
              {held ? <RecordNearby light={held} /> : null}
              <p className="ds-recpage__more">
                {actions.externalMapsHref ? (
                  <a
                    className="ds-night-btn"
                    href={actions.externalMapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Open in maps<span aria-hidden="true">↗</span>
                  </a>
                ) : null}
                <Link className="ds-night-btn" href={actions.correctionHref} prefetch={false}>
                  Suggest a correction
                </Link>
              </p>
              {actions.extra ? (
                <div className="ds-recpage__extra">
                  <a
                    className="ds-night-btn"
                    href={actions.extra.href}
                    target="_blank"
                    rel={actions.extra.rel ?? 'noopener noreferrer'}
                  >
                    {actions.extra.label}
                    <span aria-hidden="true">↗</span>
                  </a>
                  {actions.extra.note ? (
                    <p className="ds-night-note">{actions.extra.note}</p>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div className="ds-recpage__body">{children}</div>
          </div>

          <footer className="ds-recpage__file" aria-labelledby="record-file-title">
            <NightCloth {...cloth} size={16} />
            <h2 id="record-file-title" className="ds-night-eyebrow">
              Record file
            </h2>
            <dl className="ds-recpage__file-rows">
              {file.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          </footer>

          {pager ? <RecordPager {...pager} /> : null}
        </div>
      </article>
    </main>
  );
}

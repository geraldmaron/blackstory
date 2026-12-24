/**
 * Still, equal-footing handwritten remembrance ledger for `/memorial`.
 *
 * Every person is keyed by composite identity (`id`) so same-name victims across decades
 * and enslaved-era single-name victims are never silently erased. Each name renders in one
 * of three curated, calm handwriting faces synchronized identically with native mobile.
 */
import React from 'react';
import Link from 'next/link';
import {
  memorialEntriesByInitial,
  memorialHandFontVar,
} from '../../components/patterns/memorial-wall/memorial-names';
import {
  MEMORIAL_CONTENT_NOTE,
  MEMORIAL_HELD_MESSAGE_LINES,
  MEMORIAL_LIST_NOTE,
  MEMORIAL_PROVENANCE,
} from './memorial-copy';
import { memorialGroupId } from './memorial-group-id';
import { MemorialNameFinder } from './MemorialNameFinder';

void React;

export type MemorialSectionsProps = {
  readonly entityLinksByName?: Readonly<Record<string, string>>;
};

export function MemorialSections({ entityLinksByName = {} }: MemorialSectionsProps = {}) {
  const groups = memorialEntriesByInitial();
  const anyLinked = groups.some((group) =>
    group.entries.some((entry) => entityLinksByName[entry.name]),
  );

  return (
    <div className="bs-memorial-ledger">
      <article aria-labelledby="memorial-heading" id="memorial-names" tabIndex={-1}>
        <header className="bs-memorial-head">
          <h1 className="bs-memorial-title" id="memorial-heading">
            Memorial
          </h1>
          <div className="bs-memorial-held">
            {MEMORIAL_HELD_MESSAGE_LINES.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          {anyLinked ? (
            <p className="bs-memorial-note">
              Where this archive also holds a record of someone, their name is a link to it. Where
              it does not, the name is written plainly. Both are held here the same.
            </p>
          ) : null}
          <div className="bs-memorial-note" role="note" aria-label="Content note">
            <p style={{ margin: 0 }}>{MEMORIAL_CONTENT_NOTE}</p>
          </div>
        </header>

        <MemorialNameFinder letters={groups.map((group) => group.letter)} />

        <div className="bs-memorial-groups">
          {groups.map((group) => {
            const id = memorialGroupId(group.letter);
            return (
              <section
                className="bs-memorial-group"
                id={id}
                key={group.letter}
                aria-labelledby={`${id}-heading`}
              >
                <div className="bs-memorial-slab-head">
                  <h3
                    className="bs-memorial-letter"
                    id={`${id}-heading`}
                    aria-label={`${group.letter}: ${group.entries.length} ${group.entries.length === 1 ? 'name' : 'names'}`}
                  >
                    {group.letter}
                  </h3>
                  <span className="bs-memorial-slab-rule" aria-hidden="true" />
                </div>
                <ul className="bs-memorial-names">
                  {group.entries.map((entry) => {
                    const entityId = entityLinksByName[entry.name];
                    const handVar = memorialHandFontVar(entry.name);
                    return (
                      <li className="bs-memorial-entry ds-memorial-index__entry" key={entry.id}>
                        <span
                          className="bs-memorial-name ds-memorial-index__name"
                          style={{ fontFamily: `${handVar}, cursive` }}
                        >
                          {entityId ? (
                            <Link href={`/entity/${entityId}`}>{entry.name}</Link>
                          ) : (
                            entry.name
                          )}
                        </span>
                        {entry.year !== undefined || entry.place ? (
                          <span className="bs-memorial-meta">
                            {entry.year}
                            {entry.year !== undefined && entry.place ? (
                              <span aria-hidden="true"> · </span>
                            ) : null}
                            {entry.place}
                          </span>
                        ) : null}
                        {entry.alternateNote ? (
                          <span className="bs-memorial-alt">{entry.alternateNote}</span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}

          <p className="bs-memorial-note" id="memorial-names-empty" hidden>
            No name on this list matches what you typed.
          </p>
        </div>

        <footer className="bs-memorial-foot">
          <p style={{ margin: 0 }}>{MEMORIAL_LIST_NOTE}</p>
          <p style={{ margin: 0 }}>Each name stands on its own, never as a map pin or a counter.</p>
          <p style={{ margin: 0 }}>{MEMORIAL_PROVENANCE}</p>
          <nav className="bs-memorial-foot-links" aria-label="Related pages">
            <Link href="/submit" prefetch={false}>
              Submit a name
            </Link>
            <Link href="/support" prefetch={false}>
              Contact Gerald
            </Link>
            <Link href="/methodology" prefetch={false}>
              How names are held
            </Link>
            <Link href="/about" prefetch={false}>
              Who keeps this
            </Link>
          </nav>
        </footer>
      </article>
    </div>
  );
}

/**
 * Complete accessible remembrance list below the Memorial wall.
 * Clean typographic roll grouped by initial, with zero counters, zero bento tiles, zero icon chrome.
 */
import React from 'react';
import Link from 'next/link';
import {
  memorialNamePlace,
  memorialNameYear,
  memorialNamesByInitial,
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
  const groups = memorialNamesByInitial();
  const anyLinked = groups.some((group) => group.names.some((name) => entityLinksByName[name]));

  return (
    <div className="bs-memorial-list-inner">
      <article aria-labelledby="memorial-names-heading" id="memorial-names" tabIndex={-1}>
        <header>
          <h2 className="bs-memorial-wall__kicker" id="memorial-names-heading">
            Names
          </h2>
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
                <h3
                  className="bs-memorial-letter"
                  id={`${id}-heading`}
                  aria-label={`${group.letter}: ${group.names.length} ${group.names.length === 1 ? 'name' : 'names'}`}
                >
                  {group.letter}
                </h3>
                <ul className="bs-memorial-names">
                  {group.names.map((name) => {
                    const year = memorialNameYear(name);
                    const place = memorialNamePlace(name);
                    const entityId = entityLinksByName[name];
                    return (
                      <li className="bs-memorial-entry ds-memorial-index__entry" key={name}>
                        <span className="bs-memorial-name ds-memorial-index__name">
                          {entityId ? <Link href={`/entity/${entityId}`}>{name}</Link> : name}
                        </span>
                        {year || place ? (
                          <span className="bs-memorial-meta">
                            {year}
                            {year && place ? <span aria-hidden="true"> · </span> : null}
                            {place}
                          </span>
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
          <p style={{ margin: 0 }}>
            This memorial is national. It is not drawn from any one place’s record, and each name
            stands on its own, not as a link to a map pin.
          </p>
          <p style={{ margin: 0 }}>{MEMORIAL_PROVENANCE}</p>
          <nav className="bs-memorial-foot-links" aria-label="Related pages">
            <Link href="/submit" prefetch={false}>
              Submit a name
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

/**
 * The memorial's sheet (see page.tsx): the held message, then every name, server-rendered, with
 * the finder (a "Find a name" field and the letter jump) and the names grouped by initial, each
 * group marked by its letter at display size and read down in columns.
 */
import React from 'react';
import Link from 'next/link';
import { Notice } from '@repo/ui';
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
import { RelatedLink } from '../../components/page';

void React;

export type MemorialSectionsProps = {
  /**
   * Name -> entity id, for the names this archive also holds a record of.
   *
   * A name in this map renders as a link to that record; a name absent from it renders as plain
   * text, and the sentence above the list says so in words (design-direction-v9-surfaces.md §4,
   * /memorial: "Names are links where a record exists and plain text where none does, and the
   * difference is stated in words, never implied by color alone").
   *
   * DELIBERATELY EMPTY TODAY, and that is a decision rather than an omission. `MEMORIAL_NAMES`
   * is a list of strings with no entity ids, so populating this would mean matching a murdered
   * person to a record by their name. Two people share a name often enough that the failure mode
   * is attributing one person's killing to another person's record, on the one surface where
   * that is least forgivable. The rendering rule ships here; the join is a follow-up and needs
   * verified per-name evidence, not a string match.
   */
  readonly entityLinksByName?: Readonly<Record<string, string>>;
};

export function MemorialSections({ entityLinksByName = {} }: MemorialSectionsProps = {}) {
  const groups = memorialNamesByInitial();
  // The sentence is shown when the difference it explains actually exists on the page. With no
  // name linked there is no difference to explain, and stating one would describe a distinction
  // the reader cannot see.
  const anyLinked = groups.some((group) => group.names.some((name) => entityLinksByName[name]));

  return (
    <div className="ds-memorial__list-zone">
      <article
        className="ds-memorial-index"
        aria-labelledby="memorial-names-heading"
        id="memorial-names"
        tabIndex={-1}
      >
        <header className="ds-memorial-index__head">
          <h2 className="ds-night-eyebrow" id="memorial-names-heading">
            Names
          </h2>
          <div className="ds-memorial__held">
            {MEMORIAL_HELD_MESSAGE_LINES.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
          {anyLinked ? (
            <p className="ds-memorial-index__lede">
              Where this archive also holds a record of someone, their name is a link to it. Where
              it doesn’t, the name is written plainly. Both are held here the same.
            </p>
          ) : null}
          <Notice tone="note" title="Content note" className="ds-memorial-index__content-note">
            <p>{MEMORIAL_CONTENT_NOTE}</p>
          </Notice>
        </header>

        <div className="ds-memorial-index__sheet">
          <MemorialNameFinder letters={groups.map((group) => group.letter)} />

          <div className="ds-memorial-index__groups">
            {groups.map((group) => {
              const id = memorialGroupId(group.letter);
              return (
                <section
                  className="ds-memorial-index__group"
                  id={id}
                  key={group.letter}
                  aria-labelledby={`${id}-heading`}
                >
                  <h3
                    className="ds-memorial-index__letter"
                    id={`${id}-heading`}
                    aria-label={`${group.letter}: ${group.names.length} ${group.names.length === 1 ? 'name' : 'names'}`}
                  >
                    {group.letter}
                  </h3>
                  <ul className="ds-memorial-index__names">
                    {group.names.map((name) => {
                      const year = memorialNameYear(name);
                      const place = memorialNamePlace(name);
                      const entityId = entityLinksByName[name];
                      return (
                        <li className="ds-memorial-index__entry" key={name}>
                          <span className="ds-memorial-index__name">
                            {entityId ? <Link href={`/entity/${entityId}`}>{name}</Link> : name}
                          </span>
                          {year || place ? (
                            <span className="ds-memorial-index__meta">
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

            <p className="ds-memorial-index__empty" id="memorial-names-empty" hidden>
              No name on this list matches what you typed.
            </p>

            <p className="ds-memorial__note">{MEMORIAL_LIST_NOTE}</p>
            <p className="ds-memorial__note">
              This memorial is national. It isn’t drawn from any one place’s record, and each name
              stands on its own, not as a link to a page.
            </p>
            <p className="ds-memorial__provenance">{MEMORIAL_PROVENANCE}</p>
          </div>
        </div>

        <div className="ds-memorial__related ds-doc-handoffs">
          <RelatedLink
            href="/submit"
            icon="submit"
            title="Submit a name"
            line="A lead is reviewed before anything is added. Nothing publishes on arrival."
          />
          <RelatedLink
            href="/methodology"
            icon="methodology"
            title="How names are held"
            line="Living-person protection, and why a memorial name isn’t a map pin."
          />
          <RelatedLink
            href="/about"
            icon="about"
            title="Who keeps this"
            line="One person, and the limits that come with that."
          />
        </div>
      </article>
    </div>
  );
}

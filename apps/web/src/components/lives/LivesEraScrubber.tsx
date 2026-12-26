'use client';

/**
 * The Lives reader's instrument and its one decade control: a true-to-scale architectural data
 * relief paired with one row of clickable era columns showing each era's published comparison.
 * Arrow keys, Home and End step through the eras. One era panel shows at a time; every era is in
 * the server HTML, so the page is complete for search and before hydration, and `#era-<id>` deep
 * links open it.
 *
 * Absence is said, never drawn: a group with no figure in an era prints "Not published" (or the
 * cell's own reason word) under the column and is physically recessed in the relief deck rather
 * than drawn as zero. Groups differ in mark shape as well as tone (filled circle, ring, square).
 */
import React, { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { LIVES_RELIEFS_MEDIA } from '../../lib/exhibit-media';
import type { LivesMilestoneKey } from '../../lib/lives/lives-milestones';
import { ExhibitFullscreenButton, useExhibitFullscreen } from '../patterns/ExpandableExhibit';

void React;

export type ScrubberMark = {
  readonly lens: 'black' | 'white' | 'hispanic';
  readonly label: string;
  /** Position on the measure's scale, 0 to 100, or null when this group was not published. */
  readonly at: number | null;
  readonly text: string;
};

export type ScrubberEra = {
  readonly id: string;
  readonly label: string;
  readonly marks: readonly ScrubberMark[] | null;
};

type ReliefSpec = {
  readonly file: string;
  readonly eraCount: number;
  readonly unitNote: string;
  readonly whiteLabel: string;
  /** Exact projected horizontal center (%) of each era tablet on the 1400x500 plate. */
  readonly anchorsX: readonly number[];
  readonly summary: string;
};

const RELIEF_SPECS: Readonly<Record<LivesMilestoneKey, ReliefSpec>> = {
  home: {
    file: 'lives-home.webp',
    eraCount: 5,
    unitNote:
      'Each folio sheet represents 4 percentage points. Recessed wells mark eras not published.',
    whiteLabel: 'White',
    anchorsX: [13.22, 31.62, 50.03, 68.43, 86.83],
    summary:
      'Five chronological archival tablets comparing Black, White, and Hispanic homeownership rates as stacked folio layers with front scale bars, and recessed limestone wells where Hispanic figures were not yet counted or published.',
  },
  place: {
    file: 'lives-place.webp',
    eraCount: 5,
    unitNote:
      'Each folio sheet represents 4 percentage points. The carved trench marks unmeasured mid-century decades.',
    whiteLabel: 'White',
    anchorsX: [12.73, 30.01, 52.76, 70.04, 87.32],
    summary:
      'Five archival tablets showing the share living in a city or town across eras, separated by a carved trench across unmeasured mid-century decades before Black and Hispanic urban residence rose past 85 percent.',
  },
  school: {
    file: 'lives-school.webp',
    eraCount: 2,
    unitNote:
      'Each folio sheet represents 4 percentage points. Recessed wells mark eras not published.',
    whiteLabel: 'White',
    anchorsX: [31.19, 68.89],
    summary:
      'Two archival tablets showing Black and White children attending school in 1870 to 1890 and 1900 to 1930 as stacked folio layers, with recessed wells where Hispanic counts were not published.',
  },
  education: {
    file: 'lives-education.webp',
    eraCount: 3,
    unitNote: 'Each folio sheet represents 4 percentage points on a 0 to 100 percent scale.',
    whiteLabel: 'White',
    anchorsX: [21.12, 50.03, 78.95],
    summary:
      'Three archival tablets from 1970 through 2020 showing rising high school completion for Black, White, and Hispanic adults as stacked folio layers with inlaid front comparison bars.',
  },
  work: {
    file: 'lives-work.webp',
    eraCount: 3,
    unitNote: 'Each folio sheet represents 0.75 percentage points on a 0 to 16 percent scale.',
    whiteLabel: 'White',
    anchorsX: [21.12, 50.03, 78.95],
    summary:
      'Three archival tablets from 1970 through 2020 showing shares looking for work on a 0 to 16 percent scale, with Black folio stacks roughly double the White stacks in every era.',
  },
  count: {
    file: 'lives-count.webp',
    eraCount: 6,
    unitNote:
      'Each tablet holds 100 tiles (1 tile = 1% of residents). Front recesses mark pre-1970 gaps.',
    whiteLabel: 'White',
    anchorsX: [11.31, 26.81, 42.31, 57.81, 73.31, 88.81],
    summary:
      'Six 100-tile limestone trays showing national population shares across eras, with raised copper tiles for Black residents, raised teal tiles for Hispanic residents from 1970 onward, and flat limestone tiles for White residents.',
  },
};

/** Value labels beside the marks, pushed apart where two values sit close, top to bottom. */
function valueLabels(
  marks: readonly ScrubberMark[],
): readonly (ScrubberMark & { readonly y: number })[] {
  const placed: (ScrubberMark & { y: number })[] = [];
  const sorted = marks
    .filter((mark): mark is ScrubberMark & { at: number } => mark.at !== null)
    .sort((a, b) => b.at - a.at);
  for (const mark of sorted) {
    const previous = placed.at(-1);
    const y = previous && previous.y - mark.at < 16 ? previous.y - 16 : mark.at;
    placed.push({ ...mark, y });
  }
  return placed;
}

export function LivesEraScrubber({
  milestoneKey,
  measure,
  scaleNote,
  eras,
  panels,
}: {
  readonly milestoneKey?: LivesMilestoneKey;
  /** The measure the columns plot ("Owning their home"), or null when no era has one. */
  readonly measure: string | null;
  readonly scaleNote: string | null;
  readonly eras: readonly ScrubberEra[];
  /** One rendered era body per era, in the same order. */
  readonly panels: readonly ReactNode[];
}) {
  const [selected, setSelected] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const scrubRef = useRef<HTMLDivElement | null>(null);
  const fullscreen = useExhibitFullscreen(scrubRef);

  // A deep link to one era opens it.
  useEffect(() => {
    const open = () => {
      const hash = window.location.hash.replace(/^#era-/, '');
      const index = eras.findIndex((era) => era.id === hash);
      if (index > -1) setSelected(index);
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, [eras]);

  // The map lights the records begun by the era on show (LivesStage listens).
  const shown = eras[selected]?.id;
  useEffect(() => {
    if (shown) window.dispatchEvent(new CustomEvent('lives:era', { detail: shown }));
  }, [shown]);

  function choose(index: number, focus: boolean) {
    const clamped = Math.min(eras.length - 1, Math.max(0, index));
    setSelected(clamped);
    const era = eras[clamped];
    if (era) window.history.replaceState(window.history.state, '', `#era-${era.id}`);
    if (focus) tabs.current[clamped]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const moves: Record<string, number> = {
      ArrowRight: selected + 1,
      ArrowDown: selected + 1,
      ArrowLeft: selected - 1,
      ArrowUp: selected - 1,
      Home: 0,
      End: eras.length - 1,
    };
    const next = moves[event.key];
    if (next === undefined) return;
    event.preventDefault();
    choose(next, true);
  }

  // Each group is named once, beside its first published value.
  const firstSeen = new Map<string, number>();
  eras.forEach((era, index) =>
    era.marks?.forEach((mark) => {
      if (mark.at !== null && !firstSeen.has(mark.lens)) firstSeen.set(mark.lens, index);
    }),
  );

  const reliefCandidate = milestoneKey ? RELIEF_SPECS[milestoneKey] : null;
  const relief =
    reliefCandidate &&
    measure !== null &&
    eras.length === reliefCandidate.eraCount &&
    eras.every((era) => era.marks !== null)
      ? reliefCandidate
      : null;

  const hasAnyMissing = eras.some((era) => era.marks?.some((mark) => mark.at === null));
  const hasAnyHispanic = eras.some((era) =>
    era.marks?.some((mark) => mark.lens === 'hispanic' && mark.at !== null),
  );
  const isTilePlate = milestoneKey === 'count';

  return (
    <section className="lives-eras" aria-label="Across the years">
      <div
        ref={scrubRef}
        className={
          relief
            ? fullscreen.expanded
              ? 'lives-scrub lives-scrub--relief lives-scrub--expanded'
              : 'lives-scrub lives-scrub--relief'
            : 'lives-scrub'
        }
      >
        {measure ? (
          <div className="lives-scrub__head">
            <p className="lives-scrub__measure">
              <span className="lives-scrub__name">{measure}</span>
              {scaleNote ? <span className="lives-scrub__scale">{scaleNote}</span> : null}
            </p>
            {relief ? (
              <div className="lives-scrub__tools">
                <ul className="lives-scrub__key" aria-label="Series key">
                  <li className="lives-scrub__key-item">
                    <span className="lives-scrub__swatch" data-lens="black" aria-hidden="true" />
                    <span>Black</span>
                  </li>
                  <li className="lives-scrub__key-item">
                    <span
                      className="lives-scrub__swatch"
                      data-lens={isTilePlate ? 'white-tile' : 'white-folio'}
                      aria-hidden="true"
                    />
                    <span>{relief.whiteLabel}</span>
                  </li>
                  {hasAnyHispanic ? (
                    <li className="lives-scrub__key-item">
                      <span
                        className="lives-scrub__swatch"
                        data-lens="hispanic"
                        aria-hidden="true"
                      />
                      <span>Hispanic</span>
                    </li>
                  ) : null}
                  {hasAnyMissing ? (
                    <li className="lives-scrub__key-item">
                      <span className="lives-scrub__swatch" data-lens="recess" aria-hidden="true" />
                      <span>Not published</span>
                    </li>
                  ) : null}
                </ul>
                <ExhibitFullscreenButton
                  buttonRef={fullscreen.triggerRef}
                  expanded={fullscreen.expanded}
                  onClick={fullscreen.toggle}
                  compact
                  label={
                    fullscreen.expanded
                      ? `Exit fullscreen for ${measure}`
                      : `Expand ${measure} comparison fullscreen`
                  }
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {relief ? (
          <figure className="lives-scrub__table-figure">
            <div className="lives-scrub__table-stage">
              {/* eslint-disable-next-line @next/next/no-img-element -- immutable pre-compressed WebP plate */}
              <img
                src={`${LIVES_RELIEFS_MEDIA}/${relief.file}`}
                alt={relief.summary}
                width={1400}
                height={500}
                className="lives-scrub__relief-img"
                decoding="async"
              />

              <div className="lives-scrub__table-labels" aria-hidden="true">
                {eras.map((era, index) => {
                  const leftPct = relief.anchorsX[index] ?? ((index + 0.5) / eras.length) * 100;
                  const active = index === selected;
                  return (
                    <button
                      key={era.id}
                      type="button"
                      tabIndex={-1}
                      className="lives-scrub__tablet-hit"
                      data-active={active ? 'true' : undefined}
                      style={{ left: `${leftPct}%`, width: `${100 / Math.max(eras.length, 3)}%` }}
                      onClick={() => choose(index, false)}
                      aria-label={`Select ${era.label}`}
                    >
                      <span className="lives-scrub__tablet-era">{era.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <figcaption className="lives-scrub__table-note">{relief.unitNote}</figcaption>
          </figure>
        ) : null}

        <div className="lives-scrub__row" role="tablist" aria-label="Era">
          {eras.map((era, index) => {
            const isSelected = index === selected;
            const [from, to] = era.label.split('–');
            const values = era.marks
              ? era.marks.map((mark) => `${mark.label} ${mark.text}`).join(', ')
              : 'not published';
            const missing = era.marks?.filter((mark) => mark.at === null) ?? [];
            const named = (mark: ScrubberMark) => firstSeen.get(mark.lens) === index;
            return (
              <button
                key={era.id}
                ref={(node) => {
                  tabs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`era-tab-${era.id}`}
                aria-selected={isSelected}
                aria-controls={`era-panel-${era.id}`}
                tabIndex={isSelected ? 0 : -1}
                className="lives-scrub__era"
                data-empty={era.marks ? undefined : 'true'}
                onClick={() => choose(index, false)}
                onKeyDown={onKeyDown}
              >
                {/* The tab's name is its own text, era first, so it matches what a voice-control
                    user reads off the tab; the plotted copies below are pictures of it. */}
                <span className="ds-visually-hidden">{`${era.label}: ${values}`}</span>

                {relief ? (
                  <span className="lives-scrub__values-list" aria-hidden="true">
                    {era.marks?.map((mark) =>
                      mark.at === null ? null : (
                        <span key={mark.lens} className="lives-scrub__val-item">
                          <span className="lives-scrub__mark" data-lens={mark.lens} />
                          <span className="lives-scrub__val-text">
                            <span className="lives-scrub__val-group">{mark.label}</span>{' '}
                            <strong>{mark.text}</strong>
                          </span>
                        </span>
                      ),
                    )}
                  </span>
                ) : (
                  <>
                    <span className="lives-scrub__plot" aria-hidden="true">
                      {era.marks ? (
                        <>
                          {era.marks.map((mark) =>
                            mark.at === null ? null : (
                              <span
                                key={mark.lens}
                                className="lives-scrub__mark"
                                data-lens={mark.lens}
                                style={{ '--at': mark.at } as React.CSSProperties}
                              />
                            ),
                          )}
                          {valueLabels(era.marks).map((mark) => (
                            <span
                              key={mark.lens}
                              className="lives-scrub__value"
                              data-lens={mark.lens}
                              style={{ '--at': mark.y } as React.CSSProperties}
                            >
                              {named(mark) ? `${mark.label} ` : null}
                              {mark.text}
                            </span>
                          ))}
                        </>
                      ) : (
                        <span className="lives-scrub__none">Not published</span>
                      )}
                    </span>
                    {/* Row layout (phone): the same values as one line under the scale. */}
                    <span className="lives-scrub__readout" aria-hidden="true">
                      {era.marks
                        ?.filter((mark) => mark.at !== null)
                        .map((mark) => (
                          <span
                            key={mark.lens}
                            className="lives-scrub__reading"
                            data-lens={mark.lens}
                          >
                            {named(mark) ? `${mark.label} ` : null}
                            {mark.text}
                          </span>
                        ))}
                    </span>
                  </>
                )}

                <span className="lives-scrub__missing" aria-hidden="true">
                  {missing.map((mark) => (
                    <span key={mark.lens}>
                      {mark.label} {mark.text.toLowerCase()}
                    </span>
                  ))}
                </span>
                <span className="lives-scrub__label" aria-hidden="true">
                  {from}
                  {to ? (
                    <>
                      <span className="lives-scrub__dash">–</span>
                      <wbr />
                      {to}
                    </>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {panels.map((panel, index) => {
        const era = eras[index]!;
        return (
          <div
            key={era.id}
            id={`era-panel-${era.id}`}
            role="tabpanel"
            aria-labelledby={`era-tab-${era.id}`}
            className="lives-eras__panel"
            hidden={index !== selected}
          >
            {panel}
          </div>
        );
      })}
    </section>
  );
}

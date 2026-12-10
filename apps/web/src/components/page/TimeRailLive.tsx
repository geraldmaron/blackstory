'use client';

/**
 * What makes a time rail follow the reader (TimeRail's `live`): a readout of the first entry
 * under the page's sticky bars, a cursor at its year, and the rail's marks lit while their rows
 * are in the window. Down the page (from 64rem) the pointer also reads the nearest entry, and a
 * click goes to it. Without script the rail is the still picture it was.
 *
 * The rail stays hidden from assistive tech and out of the tab order: the rows beside it are the
 * links, and this only points at them.
 */
import React, { useEffect, useRef, useState, type CSSProperties } from 'react';

void React;

export type RailPoint = {
  /** The id of the entry's row in the list. */
  readonly id: string;
  readonly year: number;
  /** The year's place on the rail, as a percentage (TimeRailScale.pct). */
  readonly at: string;
  readonly label: string;
};

/** The entry whose year sits nearest a share of the rail (0 to 1). Exported for the test. */
export function nearestPoint(points: readonly RailPoint[], share: number): number {
  let best = -1;
  let gap = Infinity;
  points.forEach((point, index) => {
    const distance = Math.abs(Number.parseFloat(point.at) / 100 - share);
    if (distance < gap) {
      gap = distance;
      best = index;
    }
  });
  return best;
}

export function TimeRailLive({ points }: { readonly points: readonly RailPoint[] }) {
  const cursor = useRef<HTMLElement>(null);
  // The page opens at the top of the list, so the first entry is where the reader is.
  const [now, setNow] = useState<number | null>(points.length > 0 ? 0 : null);
  const [peek, setPeek] = useState<number | null>(null);

  useEffect(() => {
    const track = cursor.current?.parentElement;
    if (!track || points.length === 0) return;
    const rows = points.map((point) => document.getElementById(point.id));
    // Marks are drawn in the points' order (LawBrowseSections).
    const marks = track.querySelectorAll<HTMLElement>('.ds-law-axis__mark');
    const down = window.matchMedia('(min-width: 64rem)');
    let frame = 0;

    // The reading line is where a row lands when the page is sent to it, so the entry the
    // reader clicked on the rail is the one the readout then names.
    const first = rows.find(Boolean);
    const px = (value: string) => Number.parseFloat(value) || 0;
    const line = first
      ? px(getComputedStyle(document.documentElement).scrollPaddingTop) +
        px(getComputedStyle(first).scrollMarginTop) +
        8
      : 0;

    const read = () => {
      frame = 0;
      let current = -1;
      rows.forEach((row, index) => {
        if (!row) return;
        const box = row.getBoundingClientRect();
        marks[index]?.toggleAttribute('data-on', box.bottom > 0 && box.top < window.innerHeight);
        if (current < 0 && box.bottom > line) current = index;
      });
      setNow(current < 0 ? rows.length - 1 : current);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(read);
    };

    const point = (event: PointerEvent | MouseEvent) => {
      if (!down.matches) return -1;
      const box = track.getBoundingClientRect();
      return nearestPoint(points, (event.clientY - box.top) / box.height);
    };
    const move = (event: PointerEvent) => {
      const index = point(event);
      setPeek(index < 0 ? null : index);
    };
    const leave = () => setPeek(null);
    const go = (event: MouseEvent) => {
      const row = rows[point(event)];
      if (!row) return;
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      row.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' });
    };

    read();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    track.addEventListener('pointermove', move);
    track.addEventListener('pointerleave', leave);
    track.addEventListener('click', go);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      track.removeEventListener('pointermove', move);
      track.removeEventListener('pointerleave', leave);
      track.removeEventListener('click', go);
    };
  }, [points]);

  const at = (index: number | null) =>
    ({ '--at': index === null ? '0%' : points[index]?.at }) as CSSProperties;
  const shown = points[peek ?? now ?? -1];

  return (
    <>
      <i ref={cursor} className="ds-law-axis__cursor" hidden={now === null} style={at(now)} />
      <i className="ds-law-axis__peek" hidden={peek === null} style={at(peek)} />
      {shown ? (
        <p className="ds-law-axis__now" data-peek={peek === null ? undefined : ''}>
          <b className="ds-law-axis__now-year">{shown.year}</b>
          <span className="ds-law-axis__now-name">{shown.label}</span>
        </p>
      ) : null}
    </>
  );
}

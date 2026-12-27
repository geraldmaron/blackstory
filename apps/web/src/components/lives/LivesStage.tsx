'use client';

/**
 * The Lives pages' hand on the map. The figures are census counts for the nation and six regions,
 * so the map shows what a region is (its states light together under the pointer, and pressing
 * one opens that region's tables) and, on the reader, lights only the archive's records that had
 * begun by the end of the era being read.
 */
import { useEffect, useState } from 'react';
import { LIVES_REGIONS } from '@repo/domain/statistics/lives';
import { watchBand } from '../night/NightHold';
import { StateShapes } from '../night/StateShapes';
import { useNightStage } from '../night/NightStage';
import { DEFAULT_LIVES_VIEW, buildLivesHref } from '../../lib/lives/lives-url-state';

/** The scrubber says which era it shows: a window event carrying the era id (`1900-1930`). */
export const LIVES_ERA_EVENT = 'lives:era';

const POSTAL_BY_FIPS: Record<string, string> = {
  '01': 'AL',
  '02': 'AK',
  '04': 'AZ',
  '05': 'AR',
  '06': 'CA',
  '08': 'CO',
  '09': 'CT',
  '10': 'DE',
  '11': 'DC',
  '12': 'FL',
  '13': 'GA',
  '15': 'HI',
  '16': 'ID',
  '17': 'IL',
  '18': 'IN',
  '19': 'IA',
  '20': 'KS',
  '21': 'KY',
  '22': 'LA',
  '23': 'ME',
  '24': 'MD',
  '25': 'MA',
  '26': 'MI',
  '27': 'MN',
  '28': 'MS',
  '29': 'MO',
  '30': 'MT',
  '31': 'NE',
  '32': 'NV',
  '33': 'NH',
  '34': 'NJ',
  '35': 'NM',
  '36': 'NY',
  '37': 'NC',
  '38': 'ND',
  '39': 'OH',
  '40': 'OK',
  '41': 'OR',
  '42': 'PA',
  '44': 'RI',
  '45': 'SC',
  '46': 'SD',
  '47': 'TN',
  '48': 'TX',
  '49': 'UT',
  '50': 'VT',
  '51': 'VA',
  '53': 'WA',
  '54': 'WV',
  '55': 'WI',
  '56': 'WY',
};

const TODAY = 2100;

export function LivesStage({
  area,
  within,
}: {
  /** The region whose tables the page shows, when it shows one. */
  readonly area?: string;
  readonly within: string;
}) {
  const { engine } = useNightStage();
  const [now, setNow] = useState<{ year: number; lit: number } | null>(null);

  // The map's credits sit at the foot of the band (night.css), which only a measured band keeps
  // clear of the page under it.
  useEffect(() => watchBand(document.querySelector('.ds-night-doc__top')), []);

  useEffect(() => {
    if (!engine) return undefined;
    const show = (era: string | undefined) => {
      const end = Number.parseInt((era ?? '').slice(5), 10);
      // An era runs through its last decade: 1900-1930 ends with 1939. No era on the page: today.
      // An era still running is today, not a year that has not happened.
      const year = Number.isFinite(end) && end + 9 < new Date().getFullYear() ? end + 9 : TODAY;
      const lit = engine.setYear(year);
      setNow(year >= TODAY ? null : { year, lit });
      engine.ribbonAt(year >= TODAY ? 1 : Math.min(0.999, Math.max(0, (year - 1600) / 430)), year);
    };
    const onEra = (event: Event) => show(String((event as CustomEvent).detail));
    // The scrubber may have spoken before the stage was up.
    show(document.querySelector('.lives-scrub__era[aria-selected="true"]')?.id.slice(8));
    window.addEventListener(LIVES_ERA_EVENT, onEra);
    return () => {
      window.removeEventListener(LIVES_ERA_EVENT, onEra);
      engine.setYear(TODAY);
      engine.ribbonAt(1, TODAY);
    };
  }, [engine]);

  return (
    <>
      {/* The era is named on the page; this is the same thing for the eye. */}
      {now ? (
        <p className="ds-story-now" aria-hidden="true">
          <strong>{now.year}</strong>
          <span>
            {now.lit.toLocaleString('en-US')} {now.lit === 1 ? 'record' : 'records'} had begun by
            then
          </span>
        </p>
      ) : null}
      <StateShapes
        within={within}
        states={LIVES_REGIONS.flatMap((region) =>
          region.memberStateFips.map((fips) => ({
            code: POSTAL_BY_FIPS[fips] ?? fips,
            tip: region.name,
            step: region.slug === area ? 2 : 0,
            href: buildLivesHref(region.slug, DEFAULT_LIVES_VIEW),
            chosen: region.slug === area,
            group: region.slug,
          })),
        )}
      />
    </>
  );
}

'use client';

/**
 * Fluid 4-Beat Editorial Visual Essay for `/data`.
 *
 * Brings BlackStory's visual-essay storytelling contract (`docs/ui/patterns-visual-essay.md`)
 * directly onto `/data` using crisp DOM + spring-animated SVG (zero text inside `<canvas>`):
 *   1. Population & Law (1790 to 2020): synchronized year scrubber over live Census counts
 *      paired with the statutory context in force.
 *   2. Housing & Wealth: animated proportional bars in the W.E.B. Du Bois lineage across
 *      1900, 1960, 1970, and 2025 beside the 9.1x SCF net-worth gap and hatched pre-1989 gap.
 *   3. Statute on Paper (21 U.S.C. 841): interactive 1g to 500g rule explorer powered by
 *      `@repo/domain/statistics/statutory-sentencing-rule` (`1986 100:1` vs `2010 18:1`),
 *      explicitly badged `STATUTORY RULE` on a ruled drafting plane.
 *   4. Federal Docket & System Scale: 100-unit animated waffle grid morphing between USSC
 *      federal crack defendants (73% to 82.6% Black) and the honest 12% Federal vs. 88% State
 *      prison scale boundary (BJS NCJ 310197), keeping the 1987 to 2009 archival gap open.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faArrowRight,
  faBookOpen,
  faBuildingColumns,
  faChevronLeft,
  faChevronRight,
  faGavel,
  faGraduationCap,
  faHeartPulse,
  faHouseChimney,
  faLandmark,
  faPause,
  faPlay,
  faScaleBalanced,
  faUsers,
} from '@fortawesome/free-solid-svg-icons';
import { evaluateCocaineStatutoryMinimum } from '@repo/domain/statistics/statutory-sentencing-rule';
import type { DataExplorerModel } from '../../app/data/explorer-types';
import './data-editorial-story.css';

void React;

type BeatId = 'population' | 'housing' | 'statute' | 'scale' | 'civic';

type BeatMeta = {
  readonly id: BeatId;
  readonly step: string;
  readonly label: string;
  readonly icon: IconDefinition;
};

const BEATS: readonly BeatMeta[] = [
  { id: 'population', step: '01', label: 'Population & Migration', icon: faUsers },
  { id: 'housing', step: '02', label: 'Home & Family Wealth', icon: faHouseChimney },
  { id: 'statute', step: '03', label: 'Crack vs. Powder Law', icon: faScaleBalanced },
  { id: 'scale', step: '04', label: 'Who Bore the Sentences', icon: faGavel },
  { id: 'civic', step: '05', label: 'Classroom, Ballot & Survival', icon: faHeartPulse },
];

const POP_COUNTS_BY_DECADE: Readonly<Record<number, number>> = {
  1790: 757_208,
  1800: 1_002_037,
  1810: 1_377_808,
  1820: 1_771_656,
  1830: 2_328_642,
  1840: 2_873_648,
  1850: 3_638_808,
  1860: 4_441_830,
  1870: 4_880_009,
  1880: 6_580_793,
  1890: 7_488_676,
  1900: 8_833_994,
  1910: 9_827_763,
  1920: 10_463_131,
  1930: 11_891_143,
  1940: 12_865_518,
  1950: 15_042_286,
  1960: 18_871_831,
  1970: 22_580_289,
  1980: 26_495_025,
  1990: 29_986_060,
  2000: 34_658_190,
  2010: 38_929_319,
  2020: 41_104_200,
};

const POP_MILESTONES: readonly {
  readonly year: number;
  readonly label: string;
  readonly law: string;
}[] = [
  {
    year: 1790,
    label: '1790 Founding Census',
    law: '757,208 Black residents made up 19.3% of the young republic. Roughly 92% (697,681 people) were enslaved and counted at three-fifths to hand slaveholding states extra seats in Congress and the Electoral College.',
  },
  {
    year: 1860,
    label: '1860 Eve of Civil War',
    law: '4.44M Black residents (3.95M enslaved). Even after Congress barred the Atlantic slave trade in 1808, natural increase and the forced domestic slave trade expanded bondage across the Cotton South.',
  },
  {
    year: 1910,
    label: '1910 Jim Crow South',
    law: 'Forty-five years after Emancipation, 89.0% of Black Americans (8.75M of 9.83M) still lived in the South under sharecropping debt, convict leasing, and disfranchisement constitutions.',
  },
  {
    year: 1970,
    label: '1970 Great Migration Transform',
    law: 'Six million Black southerners moved north and west between 1910 and 1970, cutting the South from 89.0% to 53.0% of Black America and remaking Chicago, New York, Detroit, Philadelphia, and Los Angeles.',
  },
  {
    year: 2020,
    label: '2020 Return South & Multiracial Count',
    law: '41.1M residents reported Black or African American alone (12.4% of the U.S.), with millions more reporting Black in combination since 2000; post-1990 return migration lifted the South back to 57.4%.',
  },
];

const HOUSING_SNAPSHOTS: readonly {
  readonly year: string;
  readonly label: string;
  readonly black: number;
  readonly white: number;
  readonly note: string;
}[] = [
  {
    year: '1900',
    label: '1900 Census',
    black: 21.7,
    white: 49.8,
    note: 'Thirty-five years after Emancipation, starting from near-zero legal property ownership, Black households had built a 21.7% homeownership rate (vs. 49.8% for White households).',
  },
  {
    year: '1960',
    label: '1960 Pre-FHA Reform',
    black: 38.4,
    white: 64.4,
    note: 'Three decades of FHA underwriting manuals and GI Bill administration steered federally insured 30-year mortgages to white suburbs while grading Black neighborhoods ineligible, leaving a 26.0-point gap.',
  },
  {
    year: '1970',
    label: '1970 Post-Fair Housing',
    black: 41.6,
    white: 65.4,
    note: 'Two years after the Fair Housing Act of 1968 outlawed explicit discrimination in sales and lending, Black homeownership stood at 41.6% vs. 65.4% for White households.',
  },
  {
    year: '2025',
    label: '2025 Census HVS',
    black: 44.7,
    white: 74.3,
    note: 'Fifty-seven years after the Fair Housing Act, Black homeownership stands at 44.7% vs. 74.3% for White non-Hispanic households, leaving a 29.6-point gap that is wider today than in 1960.',
  },
];

const USSC_CRACK_YEARS: readonly {
  readonly year: number;
  readonly blackPct: number | null;
  readonly crackMonths: number | null;
  readonly powderMonths: number | null;
}[] = [
  { year: 2016, blackPct: 82.6, crackMonths: 79, powderMonths: 70 },
  { year: 2018, blackPct: 80.0, crackMonths: 78, powderMonths: 74 },
  { year: 2019, blackPct: null, crackMonths: 78, powderMonths: 70 },
  { year: 2021, blackPct: 77.6, crackMonths: 69, powderMonths: 68 },
  { year: 2023, blackPct: 78.9, crackMonths: 60, powderMonths: 68 },
  { year: 2025, blackPct: 73.0, crackMonths: 70, powderMonths: 68 },
];

const GRAM_PRESETS = [5, 28, 50, 280, 500] as const;

const CONGRESS_ARC: readonly {
  readonly yr: string;
  readonly count: number;
  readonly era: string;
}[] = [
  { yr: '1869', count: 3, era: '41st' },
  { yr: '1875', count: 8, era: '44th' },
  { yr: '1887', count: 0, era: '50th' },
  { yr: '1899', count: 1, era: '56th' },
  { yr: '1901', count: 0, era: '57th' },
  { yr: '1915', count: 0, era: '64th' },
  { yr: '1927', count: 0, era: '70th' },
  { yr: '1929', count: 1, era: '71st' },
  { yr: '1955', count: 3, era: '84th' },
  { yr: '1971', count: 14, era: '92nd' },
  { yr: '1993', count: 40, era: '103rd' },
  { yr: '2015', count: 48, era: '114th' },
  { yr: '2025', count: 71, era: '119th' },
];

export function DataEditorialStory({
  model,
  figureCount,
  onSwitchMode,
}: {
  readonly model: DataExplorerModel;
  readonly figureCount: number;
  readonly onSwitchMode?: (
    mode: 'essay' | 'studio' | 'exhibits' | 'figures',
    anchorId?: string,
  ) => void;
}) {
  const [activeBeat, setActiveBeat] = useState<BeatId>('population');
  const [isPlaying, setIsPlaying] = useState(false);
  const [receiptsOpen, setReceiptsOpen] = useState(false);

  // Beat 1 state: live Census population scrubber
  const [popYear, setPopYear] = useState(2020);
  // Beat 2 state: Housing snapshot
  const [housingIdx, setHousingIdx] = useState(3);
  // Beat 3 state: Deterministic 21 U.S.C. 841 gram explorer
  const [grams, setGrams] = useState(28);
  // Beat 4 state: Waffle mode + USSC year
  const [scaleMode, setScaleMode] = useState<'docket' | 'system'>('docket');
  const [usscIdx, setUsscIdx] = useState(5);
  // Beat 5 state: Civic / Education / Health lens
  const [civicLens, setCivicLens] = useState<'congress' | 'education' | 'health'>('congress');

  // Auto-glide across the 4 editorial beats (yields immediately on interaction or reduced motion)
  useEffect(() => {
    if (!isPlaying) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setInterval(() => {
      setActiveBeat((prev) => {
        const idx = BEATS.findIndex((b) => b.id === prev);
        return BEATS[(idx + 1) % BEATS.length]!.id;
      });
    }, 4500);

    return () => window.clearInterval(timer);
  }, [isPlaying]);

  // Extract live D-01 population track from DataExplorerModel
  const popTrack = useMemo(() => model.tracks.find((t) => t.figureId === 'D-01'), [model.tracks]);

  const popPoints = useMemo(() => {
    if (!popTrack) {
      return [
        { year: 1790, share: 19.3, enslaved: 17.8 },
        { year: 1860, share: 14.1, enslaved: 12.6 },
        { year: 1900, share: 11.6, enslaved: null },
        { year: 1960, share: 10.5, enslaved: null },
        { year: 2020, share: 12.4, enslaved: null },
      ];
    }
    const primaryId = popTrack.series[0]?.id;
    const secondaryId = popTrack.series.find((s) => s.role !== 'primary')?.id;
    return popTrack.points
      .map((pt) => ({
        year: pt.year,
        share: primaryId ? (pt.values[primaryId] ?? null) : null,
        enslaved: secondaryId ? (pt.values[secondaryId] ?? null) : null,
      }))
      .filter(
        (pt): pt is { year: number; share: number; enslaved: number | null } =>
          typeof pt.share === 'number',
      );
  }, [popTrack]);

  const nearestPop = useMemo(() => {
    let best = popPoints[0]!;
    let dist = Infinity;
    for (const pt of popPoints) {
      const d = Math.abs(pt.year - popYear);
      if (d < dist) {
        best = pt;
        dist = d;
      }
    }
    return best;
  }, [popPoints, popYear]);

  const popLawNote = useMemo(() => {
    let active = POP_MILESTONES[0]!;
    for (const m of POP_MILESTONES) {
      if (popYear >= m.year) active = m;
    }
    return active;
  }, [popYear]);

  // Beat 3 deterministic evaluations (21 U.S.C. 841)
  const crack1986 = useMemo(
    () =>
      evaluateCocaineStatutoryMinimum({
        regimeId: 'anti_drug_abuse_act_1986',
        form: 'crack',
        quantityGrams: grams,
      }),
    [grams],
  );
  const powder1986 = useMemo(
    () =>
      evaluateCocaineStatutoryMinimum({
        regimeId: 'anti_drug_abuse_act_1986',
        form: 'powder',
        quantityGrams: grams,
      }),
    [grams],
  );
  const crack2010 = useMemo(
    () =>
      evaluateCocaineStatutoryMinimum({
        regimeId: 'fair_sentencing_act_2010',
        form: 'crack',
        quantityGrams: grams,
      }),
    [grams],
  );
  const powder2010 = useMemo(
    () =>
      evaluateCocaineStatutoryMinimum({
        regimeId: 'fair_sentencing_act_2010',
        form: 'powder',
        quantityGrams: grams,
      }),
    [grams],
  );

  const housingSnap = HOUSING_SNAPSHOTS[housingIdx] ?? HOUSING_SNAPSHOTS[3]!;
  const usscRow = USSC_CRACK_YEARS[usscIdx] ?? USSC_CRACK_YEARS[5]!;

  const activeBeatIndex = BEATS.findIndex((b) => b.id === activeBeat);

  const selectBeat = (id: BeatId) => {
    setIsPlaying(false);
    setActiveBeat(id);
  };

  // Beat 1 SVG coordinates
  const POP_W = 560;
  const POP_H = 210;
  const POP_PAD_L = 42;
  const POP_PAD_R = 16;
  const POP_PAD_T = 20;
  const POP_PAD_B = 28;
  const popX = (yr: number) =>
    POP_PAD_L + ((yr - 1790) / (2020 - 1790)) * (POP_W - POP_PAD_L - POP_PAD_R);
  const popY = (pct: number) =>
    POP_PAD_T + ((22 - Math.min(22, Math.max(0, pct))) / 22) * (POP_H - POP_PAD_T - POP_PAD_B);

  const popLinePath = popPoints
    .map(
      (pt, i) => `${i === 0 ? 'M' : 'L'}${popX(pt.year).toFixed(1)} ${popY(pt.share).toFixed(1)}`,
    )
    .join(' ');
  const popAreaPath =
    popPoints.length >= 2
      ? `${popLinePath} L${popX(popPoints.at(-1)!.year).toFixed(1)} ${popY(0).toFixed(1)} L${popX(popPoints[0]!.year).toFixed(1)} ${popY(0).toFixed(1)} Z`
      : '';

  const enslavedPts = popPoints.filter((p) => typeof p.enslaved === 'number');
  const enslavedAreaPath =
    enslavedPts.length >= 2
      ? [
          ...enslavedPts.map(
            (pt, i) =>
              `${i === 0 ? 'M' : 'L'}${popX(pt.year).toFixed(1)} ${popY(pt.enslaved!).toFixed(1)}`,
          ),
          `L${popX(enslavedPts.at(-1)!.year).toFixed(1)} ${popY(0).toFixed(1)}`,
          `L${popX(enslavedPts[0]!.year).toFixed(1)} ${popY(0).toFixed(1)}`,
          'Z',
        ].join(' ')
      : '';

  // Beat 4 waffle tile count (out of 100)
  const highlightedTiles = scaleMode === 'docket' ? Math.round(usscRow.blackPct ?? 0) : 12;

  return (
    <section className="bs-dstory" aria-labelledby="data-story-heading">
      {/* Top 4-Beat Navigation + Auto-glide + Sources */}
      <div className="bs-dstory__head">
        <div className="bs-dstory__beats" role="tablist" aria-label="Visual data story chapters">
          {BEATS.map((beat) => {
            const active = activeBeat === beat.id;
            return (
              <button
                key={beat.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`bs-dstory__beat-btn ${active ? 'is-active' : ''}`}
                onClick={() => selectBeat(beat.id)}
              >
                <FontAwesomeIcon
                  icon={beat.icon}
                  className="bs-dstory__beat-ico"
                  aria-hidden="true"
                />
                <span className="bs-dstory__beat-num">{beat.step}</span>
                <span>{beat.label}</span>
              </button>
            );
          })}
        </div>

        <div className="bs-dstory__controls">
          <button
            type="button"
            className={`bs-dstory__ctrl-btn ${isPlaying ? 'is-active' : ''}`}
            aria-pressed={isPlaying}
            onClick={() => setIsPlaying((v) => !v)}
          >
            <FontAwesomeIcon icon={isPlaying ? faPause : faPlay} aria-hidden="true" />
            <span>{isPlaying ? 'Pause glide' : 'Auto-glide'}</span>
          </button>
          <button
            type="button"
            className={`bs-dstory__ctrl-btn ${receiptsOpen ? 'is-active' : ''}`}
            aria-expanded={receiptsOpen}
            onClick={() => setReceiptsOpen((v) => !v)}
          >
            <FontAwesomeIcon icon={faBookOpen} aria-hidden="true" />
            <span>Evidence lanes</span>
          </button>
        </div>
      </div>

      {/* BEAT 1: Population & Law (1790-2020) */}
      {activeBeat === 'population' ? (
        <div className="bs-dstory__stage" role="tabpanel">
          <div className="bs-dstory__narrative">
            <span className="bs-dstory__lane-badge">
              <FontAwesomeIcon icon={faUsers} aria-hidden="true" />
              <span>Observed · U.S. Decennial Census (1790-2020)</span>
            </span>
            <h2 id="data-story-heading" className="bs-dstory__title">
              From 757,000 people to 41.1 million across bondage, the Great Migration, and return
              South.
            </h2>
            <p className="bs-dstory__body">
              A falling share of the U.S. total from 1790 (19.3%) to 1930 (9.7%) does not mean the
              Black population shrank; it grew 54-fold over 230 years while non-Black immigration
              expanded the rest of the country faster. Every turn in this count marks a shift in
              legal status and geography, from enslavement and Jim Crow confinement in the South to
              six million people moving north and west in the Great Migration.
            </p>

            <div className="bs-dstory__kpi-strip">
              <div className="bs-dstory__kpi">
                <span className="bs-dstory__kpi-label">{nearestPop.year} Black population</span>
                <span className="bs-dstory__kpi-val">
                  {POP_COUNTS_BY_DECADE[nearestPop.year]
                    ? POP_COUNTS_BY_DECADE[nearestPop.year]! >= 1_000_000
                      ? `${(POP_COUNTS_BY_DECADE[nearestPop.year]! / 1_000_000).toFixed(2)}M`
                      : `${Math.round(POP_COUNTS_BY_DECADE[nearestPop.year]! / 1_000)}k`
                    : String(nearestPop.year)}
                </span>
                <span className="bs-dstory__kpi-sub">
                  {POP_COUNTS_BY_DECADE[nearestPop.year]
                    ? `${POP_COUNTS_BY_DECADE[nearestPop.year]!.toLocaleString('en-US')} enumerated`
                    : 'Decennial count'}
                </span>
              </div>
              <div className="bs-dstory__kpi">
                <span className="bs-dstory__kpi-label">Black share of U.S.</span>
                <span className="bs-dstory__kpi-val bs-dstory__kpi-val--accent">
                  {nearestPop.share.toFixed(1)}%
                </span>
                <span className="bs-dstory__kpi-sub">
                  {typeof nearestPop.enslaved === 'number'
                    ? `${nearestPop.enslaved.toFixed(1)}% of U.S. total enslaved`
                    : nearestPop.year >= 2000
                      ? 'Black alone (multiracial added 2000)'
                      : 'Post-Emancipation enumeration'}
                </span>
              </div>
            </div>

            <div className="bs-dstory__law-callout">
              <FontAwesomeIcon
                icon={faBuildingColumns}
                className="bs-dstory__law-callout-ico"
                aria-hidden="true"
              />
              <div>
                <strong>{popLawNote.label}:</strong> {popLawNote.law}
              </div>
            </div>

            {onSwitchMode ? (
              <div>
                <button
                  type="button"
                  className="bs-dstory__ctrl-btn"
                  onClick={() => onSwitchMode('exhibits', 'great-migration')}
                >
                  <span>Inspect Great Migration regional &amp; farm exhibit</span>
                  <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                </button>
              </div>
            ) : null}

            <p className="bs-dstory__source-line">
              Source: U.S. Census Bureau Decennial Historical Population Tables (Figure D-01).
            </p>
          </div>

          <div className="bs-dstory__plate">
            <div className="bs-dstory__plate-head">
              <span className="bs-dstory__plate-label">
                Black Share of U.S. Population · 1790 to 2020
              </span>
              <span className="bs-dstory__plate-label">Year: {popYear}</span>
            </div>

            <svg
              viewBox={`0 0 ${POP_W} ${POP_H}`}
              className="bs-dstory__svg"
              role="img"
              aria-label="Black share of the U.S. population from 1790 to 2020 with the pre-1865 enslaved share highlighted"
            >
              <defs>
                <pattern
                  id="bs-dstory-break"
                  width="6"
                  height="6"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="6"
                    stroke="var(--ds-border-control)"
                    strokeWidth="1.2"
                    strokeOpacity="0.5"
                  />
                </pattern>
              </defs>

              {[0, 5, 10, 15, 20].map((tick) => (
                <g key={tick}>
                  <line
                    x1={POP_PAD_L}
                    y1={popY(tick)}
                    x2={POP_W - POP_PAD_R}
                    y2={popY(tick)}
                    stroke="var(--ds-border)"
                    strokeDasharray={tick === 0 ? undefined : '3 4'}
                  />
                  <text
                    x={POP_PAD_L - 8}
                    y={popY(tick) + 4}
                    textAnchor="end"
                    fill="var(--ds-ink-muted)"
                    fontSize="10"
                    fontFamily="var(--ds-font-mono), monospace"
                  >
                    {tick}%
                  </text>
                </g>
              ))}

              {/* 1860-1870 Emancipation category seam */}
              <rect
                x={popX(1860)}
                y={POP_PAD_T}
                width={popX(1870) - popX(1860)}
                height={POP_H - POP_PAD_T - POP_PAD_B}
                fill="url(#bs-dstory-break)"
              />
              <text
                x={(popX(1860) + popX(1870)) / 2}
                y={POP_PAD_T - 6}
                textAnchor="middle"
                fill="var(--ds-ink-muted)"
                fontSize="9"
                fontFamily="var(--ds-font-mono), monospace"
              >
                1865 SEAM
              </text>

              {popAreaPath ? (
                <path d={popAreaPath} fill="var(--ds-accent)" fillOpacity="0.16" />
              ) : null}
              {enslavedAreaPath ? (
                <path d={enslavedAreaPath} fill="var(--ds-ink)" fillOpacity="0.2" />
              ) : null}
              {popLinePath ? (
                <path d={popLinePath} fill="none" stroke="var(--ds-accent)" strokeWidth="2.5" />
              ) : null}

              {/* Synchronized moving hairline */}
              <g
                className="bs-dstory__hairline"
                style={{ transform: `translateX(${popX(nearestPop.year)}px)` }}
              >
                <line
                  x1="0"
                  y1={POP_PAD_T}
                  x2="0"
                  y2={POP_H - POP_PAD_B}
                  stroke="var(--ds-ink)"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
                <circle
                  cx="0"
                  cy={popY(nearestPop.share)}
                  r="5"
                  fill="var(--ds-accent)"
                  stroke="var(--ds-surface-raised)"
                  strokeWidth="2"
                />
              </g>

              {[1790, 1860, 1910, 1970, 2020].map((yr) => (
                <text
                  key={yr}
                  x={popX(yr)}
                  y={POP_H - 8}
                  textAnchor="middle"
                  fill="var(--ds-ink-muted)"
                  fontSize="10"
                  fontFamily="var(--ds-font-mono), monospace"
                >
                  {yr}
                </text>
              ))}
            </svg>

            <div className="bs-dstory__slider-wrap">
              <input
                type="range"
                min={1790}
                max={2020}
                step={10}
                value={popYear}
                aria-label="Scrub census year from 1790 to 2020"
                className="bs-dstory__range"
                onChange={(e) => {
                  setIsPlaying(false);
                  setPopYear(Number(e.target.value));
                }}
              />
              <div className="bs-dstory__range-ticks">
                {POP_MILESTONES.map((m) => (
                  <button
                    key={m.year}
                    type="button"
                    className="bs-dstory__tick-btn"
                    onClick={() => {
                      setIsPlaying(false);
                      setPopYear(m.year);
                    }}
                  >
                    {m.year}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* BEAT 2: Housing & Wealth (Du Bois Proportional Scale) */}
      {activeBeat === 'housing' ? (
        <div className="bs-dstory__stage" role="tabpanel">
          <div className="bs-dstory__narrative">
            <span className="bs-dstory__lane-badge">
              <FontAwesomeIcon icon={faHouseChimney} aria-hidden="true" />
              <span>Observed · Census HVS &amp; Federal Reserve SCF</span>
            </span>
            <h2 id="data-story-heading" className="bs-dstory__title">
              Black homeownership doubled after 1900, yet the racial gap is wider today than before
              the 1968 Fair Housing Act.
            </h2>
            <p className="bs-dstory__body">
              {housingSnap.note} Because home equity is how most American households build and pass
              down generational security, locked-out homeownership compounds directly into family
              wealth. In 2025, median Black family net worth ($36,420) stands at 11 cents per dollar
              of White median family net worth ($332,120, a 9.1x gap), while mortgage lenders in
              2023 still denied Black home-purchase applicants at 2.5 times the White rate (17.1%
              vs. 6.8%).
            </p>

            <div className="bs-dstory__kpi-strip">
              <div className="bs-dstory__kpi">
                <span className="bs-dstory__kpi-label">{housingSnap.year} Ownership Gap</span>
                <span className="bs-dstory__kpi-val bs-dstory__kpi-val--accent">
                  {(housingSnap.white - housingSnap.black).toFixed(1)} pts
                </span>
                <span className="bs-dstory__kpi-sub">
                  {housingSnap.black.toFixed(1)}% Black vs. {housingSnap.white.toFixed(1)}% White
                </span>
              </div>
              <div className="bs-dstory__kpi">
                <span className="bs-dstory__kpi-label">2025 Median Net Worth</span>
                <span className="bs-dstory__kpi-val">$36.4k vs $332k</span>
                <span className="bs-dstory__kpi-sub">9.1x ratio · Fed Reserve SCF</span>
              </div>
            </div>

            <p className="bs-dstory__source-line">
              Sources: U.S. Census Historical Housing Tables &amp; HVS (Figure D-12); CFPB HMDA
              Table 4A (Figure D-11); Federal Reserve Survey of Consumer Finances 1989-2025 (Figure
              D-08).
            </p>
          </div>

          <div className="bs-dstory__plate">
            <div className="bs-dstory__plate-head">
              <span className="bs-dstory__plate-label">
                Proportional Portrait · Du Bois Lineage
              </span>
              <div
                className="bs-dstory__pills"
                role="group"
                aria-label="Select housing benchmark year"
              >
                {HOUSING_SNAPSHOTS.map((snap, i) => (
                  <button
                    key={snap.year}
                    type="button"
                    aria-pressed={housingIdx === i}
                    className={`bs-dstory__pill ${housingIdx === i ? 'is-active' : ''}`}
                    onClick={() => {
                      setIsPlaying(false);
                      setHousingIdx(i);
                    }}
                  >
                    {snap.year}
                  </button>
                ))}
              </div>
            </div>

            <div className="bs-dstory__bars">
              <div className="bs-dstory__bar-row">
                <div className="bs-dstory__bar-meta">
                  <span>{housingSnap.year} · Black households owning home</span>
                  <strong>{housingSnap.black.toFixed(1)}%</strong>
                </div>
                <div className="bs-dstory__bar-track">
                  <div
                    className="bs-dstory__bar-fill bs-dstory__bar-fill--copper"
                    style={{ width: `${housingSnap.black}%` }}
                  />
                </div>
              </div>

              <div className="bs-dstory__bar-row">
                <div className="bs-dstory__bar-meta">
                  <span>{housingSnap.year} · White non-Hispanic benchmark</span>
                  <strong>{housingSnap.white.toFixed(1)}%</strong>
                </div>
                <div className="bs-dstory__bar-track">
                  <div
                    className="bs-dstory__bar-fill bs-dstory__bar-fill--forest"
                    style={{ width: `${housingSnap.white}%` }}
                  />
                </div>
              </div>

              <div className="bs-dstory__bar-row">
                <div className="bs-dstory__bar-meta">
                  <span>2025 · Median Net Worth (Black $36.4k vs. White $332.1k)</span>
                  <strong>11.0% of White median</strong>
                </div>
                <div className="bs-dstory__bar-track">
                  <div
                    className="bs-dstory__bar-fill bs-dstory__bar-fill--sand"
                    style={{ width: '11%' }}
                  />
                </div>
              </div>
            </div>

            <div className="bs-dstory__gap-banner">
              <span>ARCHIVAL GAP: Pre-1989 SCF</span>
              <span>
                Triennial federal net-worth series begins in 1989 (earlier years not interpolated)
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {/* BEAT 3: Statutory Rule — 21 U.S.C. 841 (5g vs 500g) */}
      {activeBeat === 'statute' ? (
        <div className="bs-dstory__stage" role="tabpanel">
          <div className="bs-dstory__narrative">
            <span className="bs-dstory__lane-badge bs-dstory__lane-badge--rule">
              <FontAwesomeIcon icon={faScaleBalanced} aria-hidden="true" />
              <span>Statutory Rule · 21 U.S.C. 841(b)(1)</span>
            </span>
            <h2 id="data-story-heading" className="bs-dstory__title">
              Two pennies of crack and half a kilogram of powder triggered the same 5-year federal
              prison floor for one chemical drug.
            </h2>
            <p className="bs-dstory__body">
              Crack cocaine (cocaine base) and powder cocaine (cocaine hydrochloride) are two forms
              of the exact same drug. In 1986, Congress attached a 5-year mandatory federal prison
              term with no parole to 5 grams of crack, roughly two pennies in weight and a retail
              street amount policed heavily in Black urban neighborhoods, while requiring 500 grams
              (half a kilogram, a wholesale stash) of powder cocaine for that same 5-year floor. In
              2010, Congress cut 100:1 to 18:1 (28g vs. 500g) rather than 1:1, and pre-2010
              prisoners waited eight more years until the 2018 First Step Act for retroactive
              relief.
            </p>

            <div className="bs-dstory__law-callout">
              <FontAwesomeIcon
                icon={faScaleBalanced}
                className="bs-dstory__law-callout-ico"
                aria-hidden="true"
              />
              <div>
                <strong>What the statute fixed on paper:</strong> These thresholds set the baseline
                first-offense federal mandatory floor before enhancements or safety-valve relief.
                Chapter 04 shows who actually stood in the dock under these rules and how state
                prisons compare.
              </div>
            </div>

            {onSwitchMode ? (
              <div>
                <button
                  type="button"
                  className="bs-dstory__ctrl-btn"
                  onClick={() => onSwitchMode('exhibits', 'cocaine-sentencing')}
                >
                  <span>Inspect Cocaine Thresholds &amp; State Prison Scale exhibit</span>
                  <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
                </button>
              </div>
            ) : null}

            <p className="bs-dstory__source-line">
              Sources: Pub. L. 99-570 (100 Stat. 3207); Pub. L. 111-220 (124 Stat. 2372); Pub. L.
              115-391 sec. 404 (2018 retroactivity).
            </p>
          </div>

          <div className="bs-dstory__plate bs-dstory__plate--blueprint">
            <div className="bs-dstory__plate-head">
              <span className="bs-dstory__plate-label">
                Statutory Rule Explorer · Weight: {grams}g
              </span>
              <div
                className="bs-dstory__pills"
                role="group"
                aria-label="Preset cocaine quantities in grams"
              >
                {GRAM_PRESETS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={grams === g}
                    className={`bs-dstory__pill ${grams === g ? 'is-active' : ''}`}
                    onClick={() => {
                      setIsPlaying(false);
                      setGrams(g);
                    }}
                  >
                    {g}g
                  </button>
                ))}
              </div>
            </div>

            <div className="bs-dstory__slider-wrap">
              <input
                type="range"
                min={1}
                max={500}
                step={1}
                value={grams}
                aria-label="Test offense quantity in grams under 21 U.S.C. 841"
                className="bs-dstory__range"
                onChange={(e) => {
                  setIsPlaying(false);
                  setGrams(Number(e.target.value));
                }}
              />
              <div className="bs-dstory__range-ticks">
                <span>1g</span>
                <span>5g (1986 crack)</span>
                <span>28g (2010 crack)</span>
                <span>280g (10-yr crack)</span>
                <span>500g (5-yr powder)</span>
              </div>
            </div>

            <div className="bs-dstory__statute-compare">
              <div className="bs-dstory__statute-card">
                <div className="bs-dstory__statute-head">
                  <span className="bs-dstory__statute-name">1986 Anti-Drug Abuse Act</span>
                  <span className="bs-dstory__statute-ratio">100:1</span>
                </div>
                <div className="bs-dstory__statute-row">
                  <span>Crack ({grams}g)</span>
                  <span
                    className={`bs-dstory__floor-badge ${
                      crack1986.mandatoryMinimumMonths > 0
                        ? 'bs-dstory__floor-badge--hit'
                        : 'bs-dstory__floor-badge--zero'
                    }`}
                  >
                    {crack1986.mandatoryMinimumMonths > 0
                      ? `${crack1986.mandatoryMinimumMonths} mo floor`
                      : '0 mo floor'}
                  </span>
                </div>
                <div className="bs-dstory__statute-row">
                  <span>Powder ({grams}g)</span>
                  <span
                    className={`bs-dstory__floor-badge ${
                      powder1986.mandatoryMinimumMonths > 0
                        ? 'bs-dstory__floor-badge--hit'
                        : 'bs-dstory__floor-badge--zero'
                    }`}
                  >
                    {powder1986.mandatoryMinimumMonths > 0
                      ? `${powder1986.mandatoryMinimumMonths} mo floor`
                      : '0 mo floor'}
                  </span>
                </div>
              </div>

              <div className="bs-dstory__statute-card">
                <div className="bs-dstory__statute-head">
                  <span className="bs-dstory__statute-name">2010 Fair Sentencing Act</span>
                  <span className="bs-dstory__statute-ratio">18:1</span>
                </div>
                <div className="bs-dstory__statute-row">
                  <span>Crack ({grams}g)</span>
                  <span
                    className={`bs-dstory__floor-badge ${
                      crack2010.mandatoryMinimumMonths > 0
                        ? 'bs-dstory__floor-badge--hit'
                        : 'bs-dstory__floor-badge--zero'
                    }`}
                  >
                    {crack2010.mandatoryMinimumMonths > 0
                      ? `${crack2010.mandatoryMinimumMonths} mo floor`
                      : '0 mo floor'}
                  </span>
                </div>
                <div className="bs-dstory__statute-row">
                  <span>Powder ({grams}g)</span>
                  <span
                    className={`bs-dstory__floor-badge ${
                      powder2010.mandatoryMinimumMonths > 0
                        ? 'bs-dstory__floor-badge--hit'
                        : 'bs-dstory__floor-badge--zero'
                    }`}
                  >
                    {powder2010.mandatoryMinimumMonths > 0
                      ? `${powder2010.mandatoryMinimumMonths} mo floor`
                      : '0 mo floor'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* BEAT 4: Federal Docket & Whole System Scale (Morphing 100-Unit Waffle) */}
      {activeBeat === 'scale' ? (
        <div className="bs-dstory__stage" role="tabpanel">
          <div className="bs-dstory__narrative">
            <span className="bs-dstory__lane-badge">
              <FontAwesomeIcon icon={faGavel} aria-hidden="true" />
              <span>Observed + Archival Gap · USSC &amp; BJS</span>
            </span>
            <h2 id="data-story-heading" className="bs-dstory__title">
              {scaleMode === 'docket'
                ? 'Four in five federal crack defendants were Black, and ounce-level crack cases still draw wholesale-powder prison time.'
                : 'Federal crack reform left most imprisoned Black families untouched because state prisons hold 88% of custody.'}
            </h2>
            <p className="bs-dstory__body">
              {scaleMode === 'docket'
                ? 'Across USSC records from FY2016 through FY2025, Black defendants made up 73.0% to 82.6% of sentenced federal crack-trafficking cases, roughly six times the Black share of the U.S. population. Post-2014 monthly averages look close (70 months for crack vs. 68 months for powder in FY2025) only because an 18:1 law still gives ounce-level crack defendants (28g = 5-year floor) the same mandatory prison exposure as half-kilogram (500g) powder traffickers.'
                : 'Federal courts hold 12% of U.S. prisoners. Nearly nine in ten imprisoned Black Americans (88.1%, or 426,601 people in 2023 vs. 57,542 in federal prison) sit in state prisons under county felony filings, repeat-offender statutes, and state drug codes. Adult Black imprisonment fell 33% from 2013 to 2023 (1,818 to 1,218 per 100k), yet stayed 5.27 times the White adult rate (231), leaving more than 1 in every 85 Black adults in prison nationwide.'}
            </p>

            <div className="bs-dstory__gap-banner">
              <span>1987-2009 GAP + 2012/2013 SEAM</span>
              <span>Unverified annual per-race national rates stay open rather than smoothed</span>
            </div>

            <p className="bs-dstory__source-line">
              Sources: USSC Quick Facts (FY2013-FY2025); BJS Prisoners in 2023 (NCJ 310197 Table 6).
            </p>
          </div>

          <div className="bs-dstory__plate">
            <div className="bs-dstory__plate-head">
              <div className="bs-dstory__pills" role="group" aria-label="Toggle waffle scale view">
                <button
                  type="button"
                  aria-pressed={scaleMode === 'docket'}
                  className={`bs-dstory__pill ${scaleMode === 'docket' ? 'is-active' : ''}`}
                  onClick={() => {
                    setIsPlaying(false);
                    setScaleMode('docket');
                  }}
                >
                  Federal Crack Docket (USSC)
                </button>
                <button
                  type="button"
                  aria-pressed={scaleMode === 'system'}
                  className={`bs-dstory__pill ${scaleMode === 'system' ? 'is-active' : ''}`}
                  onClick={() => {
                    setIsPlaying(false);
                    setScaleMode('system');
                  }}
                >
                  Whole Prison Scale (BJS)
                </button>
              </div>

              {scaleMode === 'docket' ? (
                <div className="bs-dstory__pills" role="group" aria-label="Select USSC fiscal year">
                  {USSC_CRACK_YEARS.map((row, idx) => (
                    <button
                      key={row.year}
                      type="button"
                      aria-pressed={usscIdx === idx}
                      className={`bs-dstory__pill ${usscIdx === idx ? 'is-active' : ''}`}
                      onClick={() => {
                        setIsPlaying(false);
                        setUsscIdx(idx);
                      }}
                    >
                      FY{String(row.year).slice(2)}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="bs-dstory__waffle-layout">
              <svg
                viewBox="0 0 220 220"
                className="bs-dstory__svg"
                role="img"
                aria-label={
                  scaleMode === 'docket'
                    ? `100-unit waffle showing ${usscRow.blackPct ?? 'unrecorded'} percent Black federal crack trafficking defendants in FY${usscRow.year}`
                    : '100-unit waffle showing 12 percent federal prisons inside 88 percent state prisons in 2023'
                }
              >
                {Array.from({ length: 100 }, (_, idx) => {
                  const col = idx % 10;
                  const row = Math.floor(idx / 10);
                  const isUnrecorded = scaleMode === 'docket' && usscRow.blackPct === null;
                  const isLit = !isUnrecorded && idx < highlightedTiles;
                  return (
                    <rect
                      key={idx}
                      className="bs-dstory__waffle-cell"
                      x={4 + col * 21.4}
                      y={4 + row * 21.4}
                      width="17.5"
                      height="17.5"
                      rx="2.5"
                      fill={
                        isUnrecorded
                          ? 'var(--ds-surface-sunken)'
                          : isLit
                            ? 'var(--ds-accent)'
                            : 'var(--ds-border)'
                      }
                      stroke={isUnrecorded ? 'var(--ds-border-control)' : 'none'}
                      strokeDasharray={isUnrecorded ? '3 2' : undefined}
                      opacity={isLit ? 1 : 0.7}
                    />
                  );
                })}
              </svg>

              <div className="bs-dstory__waffle-notes">
                {scaleMode === 'docket' ? (
                  <>
                    <div className="bs-dstory__scale-stat">
                      <span className="bs-dstory__kpi-label">
                        FY{usscRow.year} Black offender share
                      </span>
                      <span className="bs-dstory__scale-num">
                        {usscRow.blackPct !== null ? `${usscRow.blackPct}%` : 'Unrecorded'}
                      </span>
                      <span className="bs-dstory__kpi-sub">
                        {usscRow.blackPct !== null
                          ? 'Of federal crack trafficking defendants (USSC Quick Facts)'
                          : 'FY2019 race share absent from fixture; left recessed rather than interpolated'}
                      </span>
                    </div>
                    <div className="bs-dstory__scale-stat">
                      <span className="bs-dstory__kpi-label">
                        Average sentence (FY{usscRow.year})
                      </span>
                      <span className="bs-dstory__scale-num">
                        {usscRow.crackMonths ?? 'n/a'} mo vs. {usscRow.powderMonths ?? 'n/a'} mo
                      </span>
                      <span className="bs-dstory__kpi-sub">
                        Crack cocaine vs. powder cocaine federal trafficking average
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="bs-dstory__scale-stat">
                      <span className="bs-dstory__kpi-label">2023 U.S. Prison Split</span>
                      <span className="bs-dstory__scale-num">12% Federal · 88% State</span>
                      <span className="bs-dstory__kpi-sub">
                        54 Federal vs. 405 State sentenced adults per 100,000 U.S. adults
                      </span>
                    </div>
                    <div className="bs-dstory__scale-stat">
                      <span className="bs-dstory__kpi-label">2023 Imprisonment Disparity</span>
                      <span className="bs-dstory__scale-num">1,218 vs. 231 / 100k</span>
                      <span className="bs-dstory__kpi-sub">
                        Black adult rate fell 33% since 2013 (1,818) yet stays 5.27x White rate
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* BEAT 5: Education, Health & the Vote */}
      {activeBeat === 'civic' ? (
        <div className="bs-dstory__stage" role="tabpanel">
          <div className="bs-dstory__narrative">
            <span className="bs-dstory__lane-badge">
              <FontAwesomeIcon
                icon={
                  civicLens === 'congress'
                    ? faLandmark
                    : civicLens === 'education'
                      ? faGraduationCap
                      : faHeartPulse
                }
                aria-hidden="true"
              />
              <span>
                {civicLens === 'congress'
                  ? 'Observed · House Office of the Historian (1869-2025)'
                  : civicLens === 'education'
                    ? 'Observed · NCES Educational Attainment (1940-2023)'
                    : 'Observed · CDC / NCHS Vital Statistics (2018-2023)'}
              </span>
            </span>
            <h2 id="data-story-heading" className="bs-dstory__title">
              {civicLens === 'congress'
                ? 'Reconstruction voters elected 8 Black Members of Congress by 1875; Jim Crow erased that count to zero for 28 years.'
                : civicLens === 'education'
                  ? 'Shut out of funded Jim Crow high schools in 1940, Black adults closed an 18.4-point diploma gap down to 4.2 points.'
                  : 'Credentials and income have not bought equal safety in childbirth, where Black maternal mortality runs 3.5x the White rate.'}
            </h2>
            <p className="bs-dstory__body">
              {civicLens === 'congress'
                ? 'Violent intimidation, poll taxes, and literacy tests eliminated Black representation across 14 consecutive Congresses from 1901 to 1929. Once the 1965 Voting Rights Act put federal examiners on the ground, Southern voter registration jumped within two years and Black representation rebuilt to 71 members in 2025.'
                : civicLens === 'education'
                  ? 'In 1940, when much of the Jim Crow South refused to fund public Black high schools, 7.7% of Black adults age 25+ held a diploma (vs. 26.1% White). After desegregation litigation and Title VI enforcement, Black high school completion reached 91.3% in 2023 (vs. 95.5% White) and college attainment climbed from 1.3% to 29.0%, showing how quickly educational gaps narrowed once classrooms opened.'
                  : 'CDC/NCHS recorded 50.3 maternal deaths per 100,000 live births among Black non-Hispanic women in 2023 compared with 14.5 among White non-Hispanic women (peaking at 69.9 during COVID-19 in 2021). Even as Black life expectancy rose more than 40 years since 1900, Black maternal and infant mortality remain more than double White rates.'}
            </p>
            <p className="bs-dstory__source-line">
              {civicLens === 'congress'
                ? 'Source: U.S. House Office of the Historian, 41st to 119th Congresses (Figure D-31).'
                : civicLens === 'education'
                  ? 'Source: NCES Digest of Education Statistics, ages 25+ (Figures D-29, D-30).'
                  : 'Source: CDC / NCHS National Vital Statistics Health E-Stats, 2023 release (Figure D-27).'}
            </p>
          </div>

          <div className="bs-dstory__plate">
            <div className="bs-dstory__plate-head">
              <span className="bs-dstory__plate-label">Civic, Education &amp; Health Arcs</span>
              <div className="bs-dstory__pills" role="group" aria-label="Choose civic domain">
                <button
                  type="button"
                  aria-pressed={civicLens === 'congress'}
                  className={`bs-dstory__pill ${civicLens === 'congress' ? 'is-active' : ''}`}
                  onClick={() => {
                    setIsPlaying(false);
                    setCivicLens('congress');
                  }}
                >
                  Congress (1869-2025)
                </button>
                <button
                  type="button"
                  aria-pressed={civicLens === 'education'}
                  className={`bs-dstory__pill ${civicLens === 'education' ? 'is-active' : ''}`}
                  onClick={() => {
                    setIsPlaying(false);
                    setCivicLens('education');
                  }}
                >
                  Education (1940-2023)
                </button>
                <button
                  type="button"
                  aria-pressed={civicLens === 'health'}
                  className={`bs-dstory__pill ${civicLens === 'health' ? 'is-active' : ''}`}
                  onClick={() => {
                    setIsPlaying(false);
                    setCivicLens('health');
                  }}
                >
                  Maternal Health (2023)
                </button>
              </div>
            </div>

            {civicLens === 'congress' ? (
              <>
                <svg
                  viewBox="0 0 540 190"
                  className="bs-dstory__svg"
                  role="img"
                  aria-label="Black Members of Congress from 1869 to 2025 showing zero members from 1901 to 1929 and 71 in 2025"
                >
                  <defs>
                    <pattern
                      id="bs-dstory-zero"
                      width="6"
                      height="6"
                      patternUnits="userSpaceOnUse"
                      patternTransform="rotate(45)"
                    >
                      <line
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="6"
                        stroke="var(--ds-border-control)"
                        strokeWidth="1.2"
                        strokeOpacity="0.5"
                      />
                    </pattern>
                  </defs>
                  <rect
                    x={28 + 4 * 38}
                    y={18}
                    width={3 * 38}
                    height={142}
                    fill="url(#bs-dstory-zero)"
                  />
                  <text
                    x={28 + 5.5 * 38}
                    y={32}
                    textAnchor="middle"
                    fill="var(--ds-ink-muted)"
                    fontSize="9"
                    fontFamily="var(--ds-font-mono), monospace"
                  >
                    1901-1929: 0
                  </text>
                  <line x1="20" y1="160" x2="524" y2="160" stroke="var(--ds-border-control)" />
                  {CONGRESS_ARC.map((pt, idx) => {
                    const x = 30 + idx * 38;
                    const h = pt.count > 0 ? Math.max(6, (pt.count / 71) * 130) : 2;
                    return (
                      <g key={pt.yr}>
                        <rect
                          x={x}
                          y={160 - h}
                          width="22"
                          height={h}
                          rx="2"
                          fill={pt.count > 0 ? 'var(--ds-accent)' : 'var(--ds-border)'}
                        />
                        {pt.count > 0 ? (
                          <text
                            x={x + 11}
                            y={154 - h}
                            textAnchor="middle"
                            fill="var(--ds-ink)"
                            fontSize="9.5"
                            fontWeight="700"
                            fontFamily="var(--ds-font-mono), monospace"
                          >
                            {pt.count}
                          </text>
                        ) : null}
                        <text
                          x={x + 11}
                          y={176}
                          textAnchor="middle"
                          fill="var(--ds-ink-muted)"
                          fontSize="8.5"
                          fontFamily="var(--ds-font-mono), monospace"
                        >
                          {pt.yr}
                        </text>
                      </g>
                    );
                  })}
                </svg>
                <div className="bs-dstory__gap-banner">
                  <span>1901-1929 REPRESENTATION ERASURE</span>
                  <span>Zero Black members across 14 consecutive Congresses (57th to 70th)</span>
                </div>
              </>
            ) : civicLens === 'education' ? (
              <div className="bs-dstory__bars">
                <div className="bs-dstory__bar-row">
                  <div className="bs-dstory__bar-meta">
                    <span>1940 · Black high school completion (25+)</span>
                    <strong>7.7%</strong>
                  </div>
                  <div className="bs-dstory__bar-track">
                    <div
                      className="bs-dstory__bar-fill bs-dstory__bar-fill--sand"
                      style={{ width: '7.7%' }}
                    />
                  </div>
                </div>
                <div className="bs-dstory__bar-row">
                  <div className="bs-dstory__bar-meta">
                    <span>2023 · Black high school completion (vs. 95.5% White)</span>
                    <strong>91.3%</strong>
                  </div>
                  <div className="bs-dstory__bar-track">
                    <div
                      className="bs-dstory__bar-fill bs-dstory__bar-fill--copper"
                      style={{ width: '91.3%' }}
                    />
                  </div>
                </div>
                <div className="bs-dstory__bar-row">
                  <div className="bs-dstory__bar-meta">
                    <span>2023 · Black Bachelor’s degree+ (up from 1.3% in 1940)</span>
                    <strong>29.0%</strong>
                  </div>
                  <div className="bs-dstory__bar-track">
                    <div
                      className="bs-dstory__bar-fill bs-dstory__bar-fill--copper"
                      style={{ width: '29%' }}
                    />
                  </div>
                </div>
                <div className="bs-dstory__bar-row">
                  <div className="bs-dstory__bar-meta">
                    <span>2023 · White Bachelor’s degree+ benchmark</span>
                    <strong>42.3%</strong>
                  </div>
                  <div className="bs-dstory__bar-track">
                    <div
                      className="bs-dstory__bar-fill bs-dstory__bar-fill--forest"
                      style={{ width: '42.3%' }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="bs-dstory__bars">
                  <div className="bs-dstory__bar-row">
                    <div className="bs-dstory__bar-meta">
                      <span>2023 · Black non-Hispanic maternal mortality</span>
                      <strong>50.3 per 100k (3.5x)</strong>
                    </div>
                    <div className="bs-dstory__bar-track">
                      <div
                        className="bs-dstory__bar-fill bs-dstory__bar-fill--copper"
                        style={{ width: '100%' }}
                      />
                    </div>
                  </div>
                  <div className="bs-dstory__bar-row">
                    <div className="bs-dstory__bar-meta">
                      <span>2018 · Black non-Hispanic baseline (series restart)</span>
                      <strong>37.3 per 100k</strong>
                    </div>
                    <div className="bs-dstory__bar-track">
                      <div
                        className="bs-dstory__bar-fill bs-dstory__bar-fill--sand"
                        style={{ width: '74.2%' }}
                      />
                    </div>
                  </div>
                  <div className="bs-dstory__bar-row">
                    <div className="bs-dstory__bar-meta">
                      <span>2023 · White non-Hispanic benchmark</span>
                      <strong>14.5 per 100k</strong>
                    </div>
                    <div className="bs-dstory__bar-track">
                      <div
                        className="bs-dstory__bar-fill bs-dstory__bar-fill--forest"
                        style={{ width: '28.8%' }}
                      />
                    </div>
                  </div>
                </div>
                <div className="bs-dstory__gap-banner">
                  <span>2018 METHODOLOGY SEAM</span>
                  <span>
                    NCHS restarted series in 2018 after full state adoption of pregnancy checkbox
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}

      {/* Expandable Evidence Lanes & Sources Bar */}
      {receiptsOpen ? (
        <div className="bs-dstory__receipts">
          <div>
            <strong>Observed / Tabulated:</strong> Solid ink, forest, and copper marks represent
            published measurements from U.S. Census Bureau, Federal Reserve SCF, USSC, and BJS.
          </div>
          <div>
            <strong>Statutory Rule:</strong> Dashed drafting-plane panels compute deterministic
            thresholds written in federal law (21 U.S.C. 841) and never imply statutory text equals
            observed outcomes.
          </div>
          <div>
            <strong>Archival Gaps &amp; Seams:</strong> Hatched bands mark missing spans (pre-1989
            SCF, 1987-2009 BJS annual rates, FY2019 USSC share) and category seams (1860-1870,
            2012/2013) without smoothing.
          </div>
        </div>
      ) : null}

      {/* Bottom Step Controls + Jump to Full Studio / 25 Figures */}
      <div className="bs-dstory__foot">
        <div className="bs-dstory__foot-nav">
          <button
            type="button"
            className="bs-dstory__ctrl-btn"
            disabled={activeBeatIndex <= 0}
            onClick={() => selectBeat(BEATS[Math.max(0, activeBeatIndex - 1)]!.id)}
          >
            <FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" />
            <span>Prev chapter</span>
          </button>
          <button
            type="button"
            className="bs-dstory__ctrl-btn"
            disabled={activeBeatIndex >= BEATS.length - 1}
            onClick={() => selectBeat(BEATS[Math.min(BEATS.length - 1, activeBeatIndex + 1)]!.id)}
          >
            <span>Next chapter</span>
            <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" />
          </button>
        </div>

        <div className="bs-dstory__jump-links">
          {onSwitchMode ? (
            <>
              <button
                type="button"
                className="bs-dstory__ctrl-btn"
                onClick={() => onSwitchMode('exhibits')}
              >
                <span>Open Evidence Exhibits</span>
                <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="bs-dstory__ctrl-btn"
                onClick={() => onSwitchMode('studio')}
              >
                <span>Open Explore Studio</span>
                <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="bs-dstory__ctrl-btn"
                onClick={() => onSwitchMode('figures')}
              >
                <span>Browse all {figureCount} figures</span>
                <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
              </button>
            </>
          ) : (
            <>
              <a href="#explorer">
                <span>Open 3-lens studio</span>
              </a>
              <a href="#counted">
                <span>Browse all {figureCount} figures</span>
              </a>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

'use client';

/**
 * Fluid Presidential Visual-Essay Stage for `/presidents`.
 *
 * Replaces the rigid horizontal-scrolling 3D conveyor belt with a panoramic,
 * chapter-paced visual essay inspired by BlackStory's visual-essay contract
 * (`docs/ui/patterns-visual-essay.md` and `docs/ui/DESIGN.md`):
 *   - All 45 presidencies visible simultaneously on one living architectural ribbon
 *     with crisp SVG/DOM typography (zero text drawn inside `<canvas>`).
 *   - Smooth spring morphing between Structural and Equal-weight lenses and across
 *     12 iconic policy domains.
 *   - 5 historical chapters with editorial thesis banners and optional Auto-glide
 *     (yields immediately on pointer/keyboard interaction; honors reduced motion).
 *   - Physically carved 1877 to 1933 Jim Crow recess and non-cancellable enslavement
 *     iron channel along the floor.
 *   - Semantic FontAwesome icons on every chapter, domain chip, and documented act card.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import {
  faBookOpen,
  faChevronLeft,
  faChevronRight,
  faCompass,
  faGavel,
  faLandmark,
  faLayerGroup,
  faLink,
  faPause,
  faPlay,
  faScaleBalanced,
  faUserLock,
} from '@fortawesome/free-solid-svg-icons';
import { ExhibitFullscreenButton } from '../patterns/ExpandableExhibit';
import { PRESIDENTS_RELIEF_MEDIA } from '../../lib/exhibit-media';
import type { PresidentialContextEntry } from '../../lib/presidents/presidential-context';
import {
  IMPACT_VECTORS,
  INSTRUMENT_TIERS,
  VECTOR_DOMAIN_WEIGHTS,
  formatSignedScore,
  selectScoreView,
  type ImpactVectorKey,
  type PresidentialScoreBreakdown,
  type ScoringLens,
} from '../../lib/presidents/presidential-scoring';
import { IMPACT_VECTOR_ICONS } from './vector-icons';
import './presidents-story-stage.css';

void React;

export type PresidentsReliefItem = {
  readonly entry: PresidentialContextEntry;
  readonly scorecard?: PresidentialScoreBreakdown | undefined;
};

type StoryChapter = {
  readonly id: string;
  readonly yearRange: string;
  readonly label: string;
  readonly icon: IconDefinition;
  readonly focusSlug: string;
  readonly startYear: number;
  readonly endYear: number;
  readonly headline: string;
  readonly note: string;
};

const STORY_CHAPTERS: readonly StoryChapter[] = [
  {
    id: 'founding',
    yearRange: '1789-1860',
    label: 'Founding',
    icon: faLink,
    focusSlug: 'george-washington',
    startYear: 1789,
    endYear: 1860,
    headline: 'Eight of the first twelve presidents enslaved people while holding office.',
    note: 'Personal enslavement stays permanently forged along the iron floor below the baseline so no legislative arithmetic can ever cancel it out.',
  },
  {
    id: 'reconstruction',
    yearRange: '1861-1877',
    label: 'Reconstruction',
    icon: faLandmark,
    focusSlug: 'ulysses-s-grant',
    startYear: 1861,
    endYear: 1877,
    headline: 'Constitutional amendments and federal enforcement forged the first rights peak.',
    note: 'Lincoln and Grant stand out under Structural weighting because constitutional amendments (2.0x) and Enforcement Acts outlast ordinary orders, split by Andrew Johnson’s recoil.',
  },
  {
    id: 'jim-crow',
    yearRange: '1877-1933',
    label: 'Jim Crow',
    icon: faGavel,
    focusSlug: 'woodrow-wilson',
    startYear: 1877,
    endYear: 1933,
    headline: 'After 1877, federal retreat carved a five-decade trough across civil rights.',
    note: 'The hatched trough marks the withdrawal of Reconstruction troops through Woodrow Wilson’s federal workplace segregation.',
  },
  {
    id: 'civil-rights',
    yearRange: '1933-1968',
    label: 'Civil Rights',
    icon: faScaleBalanced,
    focusSlug: 'lyndon-b-johnson',
    startYear: 1933,
    endYear: 1968,
    headline: 'Three landmark statutes in four years reshaped voting, housing, and public life.',
    note: 'FDR’s split New Deal record gave way to military desegregation under Truman, federal enforcement at Little Rock under Eisenhower, and LBJ’s 1964, 1965, and 1968 statutes.',
  },
  {
    id: 'modern',
    yearRange: '1969-Now',
    label: 'Modern',
    icon: faCompass,
    focusSlug: 'barack-obama',
    startYear: 1969,
    endYear: 2030,
    headline:
      'Sentencing laws, judicial appointments, and funding swung sharply across administrations.',
    note: 'Compare Structural vs. Equal weight to see why reversible executive orders (0.75x) weigh less than durable federal statutes (1.25x) and landmark acts (2.0x).',
  },
];

const LANDMARK_LABELS: Readonly<Record<string, string>> = {
  'george-washington': 'Washington',
  'andrew-jackson': 'Jackson',
  'abraham-lincoln': 'Lincoln',
  'ulysses-s-grant': 'Grant',
  'woodrow-wilson': 'Wilson',
  'franklin-d-roosevelt': 'FDR',
  'lyndon-b-johnson': 'LBJ',
  'ronald-reagan': 'Reagan',
  'barack-obama': 'Obama',
  'joe-biden': 'Biden',
};

const AUTO_GLIDE_SLUGS = [
  'george-washington',
  'abraham-lincoln',
  'andrew-johnson',
  'ulysses-s-grant',
  'woodrow-wilson',
  'harry-s-truman',
  'lyndon-b-johnson',
  'ronald-reagan',
  'barack-obama',
  'joe-biden',
] as const;

const SVG_W = 1120;
const SVG_H = 248;
const PAD_L = 44;
const PAD_R = 24;
const PAD_T = 26;
const BASELINE_Y = 132;
const MAX_BAR_UP = 90;
const MAX_BAR_DOWN = 64;
const IRON_FLOOR_Y = 212;
const LABEL_Y = 236;

function portraitAssetUrl(slug: string): string {
  return `${PRESIDENTS_RELIEF_MEDIA}/p-${slug}.webp`;
}

function compactOrdinal(entry: PresidentialContextEntry): string {
  const raw = entry.positionLabel?.trim();
  if (!raw) return `#${entry.position}`;
  return raw.replace(/\s+president$/i, '');
}

function chapterForYear(termStart: number): StoryChapter {
  for (const ch of STORY_CHAPTERS) {
    if (termStart >= ch.startYear && termStart <= ch.endYear) return ch;
  }
  return STORY_CHAPTERS[STORY_CHAPTERS.length - 1]!;
}

function barFillForScore(val: number, isDim: boolean): string {
  if (isDim) return 'var(--ds-border)';
  if (val > 8) return 'var(--ds-confidence-high-fg)';
  if (val < -8) return 'var(--ds-error-fg)';
  return 'var(--ds-accent-graphic)';
}

function barFillForDomainState(state: number | string | undefined): string {
  if (state === 2) return 'var(--ds-confidence-high-fg)';
  if (state === 1) return 'var(--ds-confidence-high-border)';
  if (state === 0) return 'var(--ds-accent-graphic)';
  if (state === -1) return 'var(--ds-accent)';
  if (state === -2) return 'var(--ds-error-fg)';
  return 'var(--ds-border)';
}

export function PresidentsReliefExhibit({
  items,
  lens,
  focusedSlug,
  selectedDomain,
  onSelectDomain,
  compact = false,
  onInspect,
}: {
  readonly items: readonly PresidentsReliefItem[];
  readonly lens: ScoringLens;
  readonly focusedSlug?: string | null;
  readonly selectedDomain?: ImpactVectorKey | null;
  readonly onSelectDomain?: (domain: ImpactVectorKey | null) => void;
  readonly compact?: boolean;
  readonly onInspect?: (slug: string, vector?: ImpactVectorKey | null) => void;
}) {
  const ordered = useMemo(
    () =>
      [...items].sort(
        (a, b) => a.entry.position - b.entry.position || a.entry.termStart - b.entry.termStart,
      ),
    [items],
  );

  const defaultIdx = useMemo(() => {
    const lbj = ordered.findIndex((it) => it.entry.slug === 'lyndon-b-johnson');
    return lbj >= 0 ? lbj : 0;
  }, [ordered]);

  const [activeIdx, setActiveIdx] = useState(defaultIdx);
  const [internalDomain, setInternalDomain] = useState<ImpactVectorKey | null>(null);
  const activeDomain = selectedDomain !== undefined ? selectedDomain : internalDomain;
  const setActiveDomain = (next: ImpactVectorKey | null) => {
    setInternalDomain(next);
    onSelectDomain?.(next);
  };
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const fsTriggerRef = useRef<HTMLButtonElement | null>(null);

  // Sync external focus requests (e.g. clicking a row in the Index ledger)
  useEffect(() => {
    if (!focusedSlug) return;
    const idx = ordered.findIndex((it) => it.entry.slug === focusedSlug);
    if (idx >= 0) {
      setActiveIdx(idx);
      setIsPlaying(false);
    }
  }, [focusedSlug, ordered]);

  // Escape key closes fullscreen
  useEffect(() => {
    if (!isFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsFullscreen(false);
        fsTriggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isFullscreen]);

  // Auto-glide editorial chapter walkthrough (yields immediately on interaction or reduced motion)
  useEffect(() => {
    if (!isPlaying) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setIsPlaying(false);
      return;
    }

    const glideIndices = AUTO_GLIDE_SLUGS.map((slug) =>
      ordered.findIndex((it) => it.entry.slug === slug),
    ).filter((i) => i >= 0);

    if (glideIndices.length === 0) {
      setIsPlaying(false);
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIdx((prev) => {
        const pos = glideIndices.indexOf(prev);
        const nextPos = pos >= 0 ? (pos + 1) % glideIndices.length : 0;
        return glideIndices[nextPos] ?? 0;
      });
    }, 2800);

    return () => window.clearInterval(timer);
  }, [isPlaying, ordered]);

  const domainCounts = useMemo(() => {
    const map: Partial<Record<ImpactVectorKey, number>> = {};
    for (const vec of IMPACT_VECTORS) {
      map[vec.key] = ordered.filter(
        ({ scorecard }) => typeof scorecard?.cellsByKey[vec.key]?.state === 'number',
      ).length;
    }
    return map;
  }, [ordered]);

  const activeItem = ordered[activeIdx] ?? ordered[0];
  const plotW = SVG_W - PAD_L - PAD_R;
  const colStep = ordered.length > 0 ? plotW / ordered.length : 20;
  const barW = Math.max(8, Math.min(18, colStep - 5));

  // Locate the 1877 to 1933 Jim Crow Recess window across ordered presidencies
  const jimCrowBounds = useMemo(() => {
    const startI = ordered.findIndex((it) => it.entry.termStart >= 1877);
    let endI = -1;
    for (let i = ordered.length - 1; i >= 0; i--) {
      if (ordered[i]!.entry.termStart < 1933) {
        endI = i;
        break;
      }
    }
    if (startI < 0 || endI < startI) return null;
    return {
      x: PAD_L + startI * colStep,
      w: (endI - startI + 1) * colStep,
    };
  }, [ordered, colStep]);

  // Compute max absolute score so bars scale cleanly across both lenses
  const maxAbsNet = useMemo(() => {
    let best = 60;
    for (const it of ordered) {
      if (!it.scorecard) continue;
      const sc = selectScoreView(it.scorecard, lens);
      best = Math.max(best, Math.abs(sc.netIndex));
    }
    return best;
  }, [ordered, lens]);

  const selectIndex = (idx: number) => {
    setIsPlaying(false);
    setActiveIdx(Math.max(0, Math.min(ordered.length - 1, idx)));
  };

  const jumpToChapter = (chapter: StoryChapter) => {
    setIsPlaying(false);
    const idx = ordered.findIndex((it) => it.entry.slug === chapter.focusSlug);
    if (idx >= 0) setActiveIdx(idx);
  };

  const stepDomainAct = (dir: -1 | 1) => {
    if (!activeDomain) return;
    setIsPlaying(false);
    for (let step = 1; step <= ordered.length; step++) {
      const idx = (activeIdx + dir * step + ordered.length) % ordered.length;
      const cell = ordered[idx]?.scorecard?.cellsByKey[activeDomain];
      if (cell && typeof cell.state === 'number') {
        setActiveIdx(idx);
        return;
      }
    }
  };

  const documentedCells = useMemo(() => {
    if (!activeItem?.scorecard) return [];
    return activeItem.scorecard.cells
      .filter((c) => typeof c.state === 'number')
      .sort((a, b) => {
        if (activeDomain === a.vector) return -1;
        if (activeDomain === b.vector) return 1;
        return Math.abs(Number(b.state)) - Math.abs(Number(a.state));
      });
  }, [activeItem, activeDomain]);

  const quietCells = useMemo(() => {
    if (!activeItem?.scorecard) return [];
    return activeItem.scorecard.cells.filter((c) => typeof c.state !== 'number');
  }, [activeItem]);

  if (!activeItem) return null;

  const activeScore = activeItem.scorecard ? selectScoreView(activeItem.scorecard, lens) : null;
  const activeChapter = chapterForYear(activeItem.entry.termStart);

  const activeVectorMeta = activeDomain
    ? IMPACT_VECTORS.find((v) => v.key === activeDomain)
    : undefined;

  const activeCursorX = PAD_L + activeIdx * colStep + colStep / 2;

  const balanceTotal = activeScore ? Math.max(activeScore.advances + activeScore.harms, 1) : 1;
  const advPct = activeScore ? Math.round((activeScore.advances / balanceTotal) * 100) : 0;
  const harmPct = activeScore ? Math.round((activeScore.harms / balanceTotal) * 100) : 0;

  return (
    <section
      className={`bs-pstory ${compact ? 'bs-pstory--compact' : ''} ${isFullscreen ? 'bs-pstory--fullscreen' : ''}`}
      aria-labelledby="pres-story-heading"
    >
      {/* Top Bar: 5 Narrative Chapters + Auto-glide + Fullscreen */}
      <div className="bs-pstory__header">
        <div
          className="bs-pstory__chapters"
          role="group"
          aria-label="Historical narrative chapters"
        >
          {STORY_CHAPTERS.map((ch) => {
            const isCurr = activeChapter.id === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                aria-pressed={isCurr}
                className={`bs-pstory__chapter-btn ${isCurr ? 'is-active' : ''}`}
                onClick={() => jumpToChapter(ch)}
              >
                <FontAwesomeIcon icon={ch.icon} aria-hidden="true" />
                <span className="bs-pstory__chapter-yr">{ch.yearRange}</span>
                <span>{ch.label}</span>
              </button>
            );
          })}
        </div>

        <div className="bs-pstory__header-actions">
          <button
            type="button"
            className={`bs-pstory__glide-btn ${isPlaying ? 'is-playing' : ''}`}
            aria-pressed={isPlaying}
            onClick={() => setIsPlaying((p) => !p)}
          >
            <FontAwesomeIcon icon={isPlaying ? faPause : faPlay} aria-hidden="true" />
            <span>{isPlaying ? 'Pause glide' : 'Auto-glide'}</span>
          </button>
          <ExhibitFullscreenButton
            buttonRef={fsTriggerRef}
            expanded={isFullscreen}
            onClick={() => setIsFullscreen((v) => !v)}
            label={
              isFullscreen
                ? 'Exit fullscreen Presidential Story Stage'
                : 'Expand Presidential Story Stage fullscreen'
            }
          />
        </div>
      </div>

      {/* Editorial Chapter Thesis Strip */}
      <div className="bs-pstory__thesis-bar">
        <div className="bs-pstory__thesis-copy">
          <p className="bs-pstory__thesis-kicker">
            <FontAwesomeIcon
              icon={
                activeVectorMeta ? IMPACT_VECTOR_ICONS[activeVectorMeta.key] : activeChapter.icon
              }
              aria-hidden="true"
            />
            <span>
              {activeVectorMeta
                ? `Isolated domain: ${activeVectorMeta.label} (${VECTOR_DOMAIN_WEIGHTS[activeVectorMeta.key]}x weight)`
                : `${activeChapter.yearRange} · ${activeChapter.label}`}
            </span>
          </p>
          <h2 id="pres-story-heading" className="bs-pstory__thesis-title">
            {activeVectorMeta ? activeVectorMeta.description : activeChapter.headline}
          </h2>
        </div>
      </div>

      {!compact || isFullscreen ? (
        <p className="bs-pstory__rubric-note" role="note">
          <strong className="bs-pstory__rubric-label">
            Documented-action rubric (not measured causal effect).
          </strong>{' '}
          Scores weigh documented official acts by legal durability across 12 areas, not measured
          population-level causal outcomes.
        </p>
      ) : null}

      {/* Panoramic Living Architectural SVG Wall (All 45 Presidencies Visible Simultaneously) */}
      <div className="bs-pstory__wall-wrap">
        <svg
          viewBox={`0 0 ${SVG_W} ${SVG_H}`}
          className="bs-pstory__svg"
          role="img"
          aria-label="Panoramic presidential record from 1789 to present showing advances above baseline, harms below baseline, the 1877 to 1933 Jim Crow recess, and the iron enslavement channel"
        >
          <defs>
            <pattern
              id="bs-pstory-hatch"
              width="7"
              height="7"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="7"
                stroke="var(--ds-border-control)"
                strokeWidth="1.2"
                strokeOpacity="0.45"
              />
            </pattern>
          </defs>

          {/* Subtle horizontal guide lines */}
          <line
            x1={PAD_L}
            y1={BASELINE_Y - MAX_BAR_UP * 0.5}
            x2={SVG_W - PAD_R}
            y2={BASELINE_Y - MAX_BAR_UP * 0.5}
            stroke="var(--ds-border)"
            strokeDasharray="3 4"
          />
          <line
            x1={PAD_L}
            y1={BASELINE_Y + MAX_BAR_DOWN * 0.5}
            x2={SVG_W - PAD_R}
            y2={BASELINE_Y + MAX_BAR_DOWN * 0.5}
            stroke="var(--ds-border)"
            strokeDasharray="3 4"
          />

          {/* Carved & hatched 1877-1933 Jim Crow Recess */}
          {jimCrowBounds ? (
            <g className="bs-pstory__era-band">
              <rect
                x={jimCrowBounds.x}
                y={PAD_T}
                width={jimCrowBounds.w}
                height={IRON_FLOOR_Y - PAD_T - 12}
                fill="url(#bs-pstory-hatch)"
                opacity="0.7"
              />
              <text
                x={jimCrowBounds.x + jimCrowBounds.w / 2}
                y={PAD_T - 10}
                textAnchor="middle"
                fill="var(--ds-ink-muted)"
                fontSize="11"
                fontFamily="var(--ds-font-mono), monospace"
                letterSpacing="0.06em"
              >
                1877-1933 JIM CROW RECESS
              </text>
            </g>
          ) : null}

          {/* Baseline (Zero line) */}
          <line
            x1={PAD_L}
            y1={BASELINE_Y}
            x2={SVG_W - PAD_R}
            y2={BASELINE_Y}
            stroke="var(--ds-border-control)"
            strokeWidth="1.25"
          />

          {/* Left Y-axis polarity cues */}
          <text
            x={PAD_L - 8}
            y={PAD_T + 14}
            textAnchor="end"
            fill="var(--ds-confidence-high-fg)"
            fontSize="11"
            fontWeight="700"
            fontFamily="var(--ds-font-mono), monospace"
          >
            +ADV
          </text>
          <text
            x={PAD_L - 8}
            y={BASELINE_Y + 4}
            textAnchor="end"
            fill="var(--ds-ink-muted)"
            fontSize="11"
            fontFamily="var(--ds-font-mono), monospace"
          >
            0
          </text>
          <text
            x={PAD_L - 8}
            y={BASELINE_Y + MAX_BAR_DOWN - 4}
            textAnchor="end"
            fill="var(--ds-error-fg)"
            fontSize="11"
            fontWeight="700"
            fontFamily="var(--ds-font-mono), monospace"
          >
            -HARM
          </text>

          {/* Moving vertical focus hairline */}
          <g
            className="bs-pstory__cursor-line"
            style={{ transform: `translateX(${activeCursorX}px)` }}
          >
            <line
              x1="0"
              y1={PAD_T - 4}
              x2="0"
              y2={IRON_FLOOR_Y + 8}
              stroke="var(--ds-accent)"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
            <circle cx="0" cy={PAD_T - 4} r="3.5" fill="var(--ds-accent)" />
          </g>

          {/* Non-cancellable Iron Enslavement Floor Rail */}
          <line
            x1={PAD_L}
            y1={IRON_FLOOR_Y + 3}
            x2={SVG_W - PAD_R}
            y2={IRON_FLOOR_Y + 3}
            stroke="var(--ds-border)"
            strokeWidth="1"
          />

          {/* All 45 Presidencies */}
          {ordered.map((it, i) => {
            const cx = PAD_L + i * colStep + colStep / 2;
            const bx = cx - barW / 2;
            const isSelected = i === activeIdx;
            const sc = it.scorecard ? selectScoreView(it.scorecard, lens) : null;
            const domainCell = activeDomain ? it.scorecard?.cellsByKey[activeDomain] : undefined;

            let barY = BASELINE_Y - 2;
            let barH = 4;
            let fill = 'var(--ds-border)';
            let opacity = 1;

            if (activeDomain) {
              const st = domainCell?.state;
              if (typeof st === 'number') {
                fill = barFillForDomainState(st);
                if (st > 0) {
                  barH = st === 2 ? MAX_BAR_UP * 0.88 : MAX_BAR_UP * 0.46;
                  barY = BASELINE_Y - barH;
                } else if (st < 0) {
                  barH = st === -2 ? MAX_BAR_DOWN * 0.88 : MAX_BAR_DOWN * 0.48;
                  barY = BASELINE_Y;
                } else {
                  barH = 14;
                  barY = BASELINE_Y - 7;
                }
              } else {
                barH = 4;
                barY = BASELINE_Y - 2;
                opacity = st === 'not_applicable' ? 0.25 : 0.45;
              }
            } else if (sc) {
              const norm = Math.min(1, Math.abs(sc.netIndex) / maxAbsNet);
              fill = barFillForScore(sc.netIndex, false);
              if (sc.netIndex > 0) {
                barH = Math.max(8, norm * MAX_BAR_UP);
                barY = BASELINE_Y - barH;
              } else if (sc.netIndex < 0) {
                barH = Math.max(8, norm * MAX_BAR_DOWN);
                barY = BASELINE_Y;
              } else {
                barH = 6;
                barY = BASELINE_Y - 3;
              }
            }

            const inOffice = it.scorecard?.enslavementFlag === 'enslaved_in_office';
            const priorOffice = it.scorecard?.enslavementFlag === 'enslaved_before_office';
            const landmark = LANDMARK_LABELS[it.entry.slug];

            return (
              <g
                key={it.entry.slug}
                className="bs-pstory__col-hit"
                tabIndex={0}
                role="button"
                aria-label={`${it.entry.title} (${it.entry.eraLabel})${sc ? `, score ${formatSignedScore(sc.netIndex)}` : ''}`}
                aria-pressed={isSelected}
                onMouseEnter={() => {
                  if (!isPlaying) setActiveIdx(i);
                }}
                onClick={() => selectIndex(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    selectIndex(i);
                  } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    selectIndex(i + 1);
                  } else if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    selectIndex(i - 1);
                  }
                }}
              >
                {/* Invisible full-height pointer target */}
                <rect
                  x={PAD_L + i * colStep}
                  y={PAD_T}
                  width={colStep}
                  height={IRON_FLOOR_Y - PAD_T + 14}
                  fill="transparent"
                />

                {/* Active highlight halo */}
                {isSelected ? (
                  <rect
                    x={bx - 2}
                    y={PAD_T}
                    width={barW + 4}
                    height={IRON_FLOOR_Y - PAD_T}
                    rx="2"
                    fill="var(--ds-accent)"
                    opacity="0.1"
                  />
                ) : null}

                {/* Spring-animated score pillar */}
                <rect
                  className="bs-pstory__bar"
                  x={bx}
                  y={barY}
                  width={barW}
                  height={barH}
                  rx="2"
                  fill={fill}
                  opacity={isSelected ? 1 : opacity * 0.86}
                  stroke={isSelected ? 'var(--ds-ink)' : 'none'}
                  strokeWidth={isSelected ? 1.5 : 0}
                />

                {/* Non-cancellable Iron Enslavement Mark */}
                {inOffice ? (
                  <rect
                    x={bx}
                    y={IRON_FLOOR_Y}
                    width={barW}
                    height={6}
                    rx="1"
                    fill="var(--ds-ink)"
                  />
                ) : priorOffice ? (
                  <rect
                    x={bx}
                    y={IRON_FLOOR_Y + 1}
                    width={barW}
                    height={4}
                    rx="1"
                    fill="var(--ds-ink-muted)"
                    opacity="0.7"
                  />
                ) : null}

                {/* Spaced landmark names along the bottom */}
                {landmark ? (
                  <text
                    x={i === 0 ? bx : i === ordered.length - 1 ? bx + barW : cx}
                    y={LABEL_Y}
                    textAnchor={i === 0 ? 'start' : i === ordered.length - 1 ? 'end' : 'middle'}
                    fill={isSelected ? 'var(--ds-ink)' : 'var(--ds-ink-muted)'}
                    fontWeight={isSelected ? '700' : '500'}
                    fontSize="11"
                    fontFamily="var(--ds-font-sans), system-ui, sans-serif"
                  >
                    {landmark}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>

        <div className="bs-pstory__wall-legend">
          <div className="bs-pstory__legend-items">
            <span className="bs-pstory__legend-item">
              <span className="bs-pstory__swatch bs-pstory__swatch--adv" aria-hidden="true" />
              Net advance
            </span>
            <span className="bs-pstory__legend-item">
              <span className="bs-pstory__swatch bs-pstory__swatch--mix" aria-hidden="true" />
              Mixed record
            </span>
            <span className="bs-pstory__legend-item">
              <span className="bs-pstory__swatch bs-pstory__swatch--harm" aria-hidden="true" />
              Net harm
            </span>
            <span className="bs-pstory__legend-item">
              <span
                className="bs-pstory__enslave bs-pstory__enslave--office bs-pstory__enslave--sm"
                aria-hidden="true"
              >
                <FontAwesomeIcon icon={faUserLock} />
              </span>
              Enslaved people in office
            </span>
            <span className="bs-pstory__legend-item">
              <span
                className="bs-pstory__enslave bs-pstory__enslave--prior bs-pstory__enslave--sm"
                aria-hidden="true"
              >
                <FontAwesomeIcon icon={faUserLock} />
              </span>
              Before office (outside score)
            </span>
            <span className="bs-pstory__legend-item">
              <span className="bs-pstory__swatch bs-pstory__swatch--recess" aria-hidden="true" />
              Jim Crow recess
            </span>
          </div>
          <span>Hover or click any presidency · {ordered.length} administrations</span>
        </div>
      </div>

      {/* Iconic 12-Domain Isolator Ribbon */}
      <div
        className="bs-pstory__domains"
        role="region"
        aria-label="Isolate any of the 12 policy domains"
      >
        <div className="bs-pstory__domains-head">
          <span className="bs-pstory__domains-label">
            <FontAwesomeIcon icon={faLayerGroup} aria-hidden="true" />
            <span>Isolate policy domain (12 areas)</span>
          </span>
          {activeDomain ? (
            <div className="bs-pstory__domain-nav">
              <button
                type="button"
                className="bs-pstory__step-btn"
                onClick={() => stepDomainAct(-1)}
              >
                <FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" />
                <span>Prev act</span>
              </button>
              <button
                type="button"
                className="bs-pstory__step-btn"
                onClick={() => stepDomainAct(1)}
              >
                <span>Next act</span>
                <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="bs-pstory__step-btn"
                onClick={() => setActiveDomain(null)}
              >
                Show all 12
              </button>
            </div>
          ) : null}
        </div>

        <div className="bs-pstory__domain-chips">
          <button
            type="button"
            aria-pressed={activeDomain === null}
            className={`bs-pstory__domain-chip ${activeDomain === null ? 'is-active' : ''}`}
            onClick={() => setActiveDomain(null)}
          >
            <FontAwesomeIcon
              icon={faLayerGroup}
              className="bs-pstory__domain-chip-ico"
              aria-hidden="true"
            />
            <span>All 12</span>
          </button>

          {IMPACT_VECTORS.map((vec) => {
            const isAct = activeDomain === vec.key;
            return (
              <button
                key={vec.key}
                type="button"
                aria-pressed={isAct}
                className={`bs-pstory__domain-chip ${isAct ? 'is-active' : ''}`}
                onClick={() => {
                  setIsPlaying(false);
                  setActiveDomain(isAct ? null : vec.key);
                }}
                title={`${vec.label} (${VECTOR_DOMAIN_WEIGHTS[vec.key]}x domain weight)`}
              >
                <FontAwesomeIcon
                  icon={IMPACT_VECTOR_ICONS[vec.key]}
                  className="bs-pstory__domain-chip-ico"
                  aria-hidden="true"
                />
                <span>{vec.shortLabel}</span>
                <span className="bs-pstory__domain-chip-meta">{domainCounts[vec.key] ?? 0}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editorial Active-President Strip + Compact Documented Policy Acts */}
      <article className="bs-pstory__dossier" aria-live="polite">
        <div className="bs-pstory__ident">
          <div className="bs-pstory__ident-top">
            {/* eslint-disable-next-line @next/next/no-img-element -- local immutable exhibit portrait */}
            <img
              src={portraitAssetUrl(activeItem.entry.slug)}
              alt={activeItem.entry.title}
              className="bs-pstory__portrait"
            />
            <div className="bs-pstory__ident-text">
              <h3 className="bs-pstory__name">
                <Link href={activeItem.entry.href} prefetch={false}>
                  {activeItem.entry.title}
                </Link>
              </h3>
              <div className="bs-pstory__ident-meta-row">
                <span className="bs-pstory__term">
                  {compactOrdinal(activeItem.entry)} · {activeItem.entry.eraLabel}
                </span>
                {activeItem.scorecard?.enslavementFlag === 'enslaved_in_office' ||
                activeItem.scorecard?.enslavementFlag === 'enslaved_before_office' ? (
                  <span
                    className={`bs-pstory__enslave ${
                      activeItem.scorecard.enslavementFlag === 'enslaved_in_office'
                        ? 'bs-pstory__enslave--office'
                        : 'bs-pstory__enslave--prior'
                    }`}
                    title={
                      activeItem.scorecard.enslavementFlag === 'enslaved_in_office'
                        ? 'Enslaved people while in office (noted outside score)'
                        : 'Enslaved people before office (noted outside score)'
                    }
                  >
                    <FontAwesomeIcon icon={faUserLock} aria-hidden="true" />
                    <span className="ds-visually-hidden">
                      {activeItem.scorecard.enslavementFlag === 'enslaved_in_office'
                        ? 'Enslaved people while in office (outside score)'
                        : 'Enslaved people before office (outside score)'}
                    </span>
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="bs-pstory__ident-right">
            {activeScore && activeItem.scorecard ? (
              <div className="bs-pstory__score-box">
                <span className={`bs-pstory__score-num bs-pres-score-num--${activeScore.bandTone}`}>
                  {formatSignedScore(activeScore.netIndex)}
                </span>
                <div className="bs-pstory__score-split">
                  <span>
                    <strong className="bs-pres-split-adv">+{activeScore.advances} adv</strong>
                    {' / '}
                    <strong className="bs-pres-split-harm">-{activeScore.harms} harm</strong>
                    {' · '}
                    {activeItem.scorecard.documentedCount}/{activeItem.scorecard.eraApplicableCount}
                  </span>
                  <div className="bs-pstory__balance-track" aria-hidden="true">
                    {advPct > 0 ? (
                      <span className="bs-pstory__balance-adv" style={{ width: `${advPct}%` }} />
                    ) : null}
                    {harmPct > 0 ? (
                      <span className="bs-pstory__balance-harm" style={{ width: `${harmPct}%` }} />
                    ) : null}
                  </div>
                </div>
              </div>
            ) : null}

            <div className="bs-pstory__ident-actions">
              <button
                type="button"
                className="bs-pstory__nav-btn"
                onClick={() => selectIndex(activeIdx - 1)}
                disabled={activeIdx <= 0}
                aria-label="Previous president"
              >
                <FontAwesomeIcon icon={faChevronLeft} aria-hidden="true" />
                <span>Prev</span>
              </button>
              <button
                type="button"
                className="bs-pstory__nav-btn bs-pstory__nav-btn--primary"
                onClick={() => onInspect?.(activeItem.entry.slug, activeDomain)}
              >
                <FontAwesomeIcon icon={faBookOpen} aria-hidden="true" />
                <span>Evidence ({activeItem.scorecard?.documentedCount ?? 0})</span>
              </button>
              <button
                type="button"
                className="bs-pstory__nav-btn"
                onClick={() => selectIndex(activeIdx + 1)}
                disabled={activeIdx >= ordered.length - 1}
                aria-label="Next president"
              >
                <span>Next</span>
                <FontAwesomeIcon icon={faChevronRight} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Side: Iconic Documented Policy Acts (only active acts get rich cards) */}
        <div className="bs-pstory__acts-panel">
          <div className="bs-pstory__acts-head">
            <h4 className="bs-pstory__acts-title">
              Documented Policy Acts ({documentedCells.length})
            </h4>
            <span className="bs-pstory__term">Click any act to open primary receipts</span>
          </div>

          {documentedCells.length > 0 ? (
            <div className="bs-pstory__acts-grid">
              {documentedCells.map((cell) => {
                const st = Number(cell.state);
                const tone = st > 0 ? 'adv' : st < 0 ? 'harm' : 'mix';
                const sym = st > 0 ? `+${st}` : `${st}`;
                const tierLabel = cell.instrument
                  ? INSTRUMENT_TIERS[cell.instrument.tier].shortLabel
                  : `${VECTOR_DOMAIN_WEIGHTS[cell.vector]}x`;
                return (
                  <button
                    key={cell.vector}
                    type="button"
                    className={`bs-pstory__act-card bs-pstory__act-card--${tone} ${
                      activeDomain === cell.vector ? 'is-focus' : ''
                    }`}
                    onClick={() => onInspect?.(activeItem.entry.slug, cell.vector)}
                  >
                    <span className="bs-pstory__act-icon-wrap" aria-hidden="true">
                      <FontAwesomeIcon icon={IMPACT_VECTOR_ICONS[cell.vector]} />
                    </span>
                    <span className="bs-pstory__act-body">
                      <span className="bs-pstory__act-top">
                        <span className="bs-pstory__act-domain">{cell.shortLabel}</span>
                        <span className="bs-pstory__act-score">{sym}</span>
                      </span>
                      <span className="bs-pstory__act-name">
                        {cell.assessment?.act ?? cell.label}
                      </span>
                      <span className="bs-pstory__act-meta">
                        {cell.assessment?.year ? `${cell.assessment.year} · ` : ''}
                        {tierLabel}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="bs-pstory__thesis-note">
              No major documented acts recorded in the 12 policy areas for this administration.
            </p>
          )}

          {quietCells.length > 0 ? (
            <div
              className="bs-pstory__quiet-row"
              aria-label="Areas without documented acts or not applicable in this era"
            >
              <span>Other areas:</span>
              {quietCells.map((cell) => {
                const isNa = cell.state === 'not_applicable';
                return (
                  <span
                    key={cell.vector}
                    className={`bs-pstory__quiet-pill ${isNa ? 'bs-pstory__quiet-pill--na' : ''}`}
                    title={
                      isNa
                        ? `${cell.label}: Not applicable in this era`
                        : `${cell.label}: No major documented act`
                    }
                  >
                    <FontAwesomeIcon icon={IMPACT_VECTOR_ICONS[cell.vector]} aria-hidden="true" />
                    <span>{cell.shortLabel}</span>
                  </span>
                );
              })}
            </div>
          ) : null}
        </div>
      </article>
    </section>
  );
}

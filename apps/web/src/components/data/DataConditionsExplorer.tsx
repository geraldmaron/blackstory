'use client';

import Link from 'next/link';
import React, { useMemo, useState } from 'react';
import type { DataPageValueUnit } from '@repo/domain';
import {
  EXPLORER_DOMAIN_LABELS,
  type DataExplorerModel,
  type ExplorerPresident,
  type ExplorerTrack,
} from '../../app/data/explorer-types';
import type { FigureId } from './figures/figure-ids';
import { formatDataPageValue } from './chart-utils';
import { DataStudioPlaceLens } from './DataStudioPlaceLens';
import { DataStudioSystemLens } from './DataStudioSystemLens';

void React;

type StudioLens = 'time' | 'place' | 'system';
type ChartMode = 'absolute' | 'gap' | 'indexed';

const MAX_TRACKS = 4;
const SVG_W = 960;
const SVG_H = 188;
const LANE_H = 114;
const PRES_LANE_H = 44;
const PAD_L = 76;
const PAD_R = 172;
const PAD_T = 22;
const PAD_B = 26;
const PLOT_W = SVG_W - PAD_L - PAD_R;
const PLOT_H = SVG_H - PAD_T - PAD_B;

const ERA_WINDOWS: readonly {
  readonly id: string;
  readonly label: string;
  readonly start: number;
  readonly end: number;
}[] = [
  { id: 'all', label: '1790-2025', start: 1790, end: 2025 },
  { id: 'reconstruction', label: '1860-1929', start: 1860, end: 1929 },
  { id: 'rights', label: '1930-1968', start: 1930, end: 1968 },
  { id: 'modern', label: '1969-2025', start: 1969, end: 2025 },
];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function yearToX(year: number, startYear: number, endYear: number): number {
  const span = Math.max(1, endYear - startYear);
  return PAD_L + ((year - startYear) / span) * PLOT_W;
}

function axisTicks(startYear: number, endYear: number): readonly number[] {
  const span = endYear - startYear;
  const step = span > 150 ? 30 : span > 80 ? 20 : span > 35 ? 10 : 5;
  const first = Math.ceil(startYear / step) * step;
  const ticks: number[] = [];
  for (let y = first; y <= endYear; y += step) ticks.push(y);
  return ticks;
}

function nearestObservation(track: ExplorerTrack, focusYear: number) {
  let best = track.points[0];
  let bestDist = Infinity;
  for (const pt of track.points) {
    const dist = Math.abs(pt.year - focusYear);
    if (dist < bestDist) {
      best = pt;
      bestDist = dist;
    }
  }
  return best;
}

function formatAxisBound(value: number, unit: DataPageValueUnit, mode: ChartMode): string {
  if (mode === 'indexed') return `${Math.round(value)}`;
  if (unit === 'usd') {
    const sign = value < 0 ? '-' : '';
    const abs = Math.abs(value);
    return abs >= 1_000 ? `${sign}$${Math.round(abs / 1_000)}k` : `${sign}$${Math.round(abs)}`;
  }
  if (unit === 'per_1k') {
    return `${Number(value.toFixed(1))} /1k`;
  }
  if (unit === 'per_100k') {
    return `${Number(value.toFixed(1))} /100k`;
  }
  if (unit === 'years') {
    return `${Number(value.toFixed(1))} yr`;
  }
  if (mode === 'gap' && unit === 'percent') {
    return `${Number(value.toFixed(1))} pp`;
  }
  return formatDataPageValue(Number(value.toFixed(1)), unit);
}

function shortLawTag(title: string): string {
  if (title.includes('Emancipation Proclamation')) return 'Emancipation';
  if (title.includes('Thirteenth')) return '13th Amend.';
  if (title.includes('Fourteenth')) return '14th Amend.';
  if (title.includes('Fifteenth')) return '15th Amend.';
  if (title.includes('Separate Car')) return 'Separate Car';
  if (title.includes('Guinn')) return 'Guinn v. US';
  if (title.includes('Racial Integrity')) return 'Racial Integrity';
  if (title.includes('Fair Labor')) return 'Fair Labor';
  if (title.includes('Readjustment') || title.includes('G.I.')) return 'GI Bill';
  if (title.includes('Executive Order')) return 'Exec. Order';
  if (title.includes('Civil Rights Act of 1964')) return '1964 CRA';
  if (title.includes('Voting Rights Act')) return '1965 VRA';
  if (title.includes('Fair Housing')) return '1968 FHA';
  if (title.includes('Brown v. Board')) return 'Brown';
  if (title.includes('Plessy')) return 'Plessy';
  if (title.includes('Anti-Drug')) return 'Anti-Drug Act';
  if (title.includes('Fair Sentencing')) return 'Fair Sentencing';
  if (title.includes('Shelby')) return 'Shelby Co.';
  if (title.includes('1983')) return 'Sec. 1983';
  const short = title.split(' ').slice(0, 2).join(' ');
  return short.length > 14 ? `${short.slice(0, 13)}.` : short;
}

function niceUpperBound(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const padded = raw * 1.06;
  const mag = 10 ** Math.floor(Math.log10(padded));
  const norm = padded / mag;
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const step = steps.find((s) => s >= norm) ?? 10;
  return Number((step * mag).toPrecision(6));
}

function niceLowerBound(raw: number): number {
  if (!Number.isFinite(raw) || raw >= 0) return 0;
  return -niceUpperBound(Math.abs(raw));
}

function endTag(label: string): string {
  const lower = label.toLowerCase();
  if (lower.includes('enslaved')) return 'Enslaved (% US)';
  if (lower.includes('white-to-black')) return 'Ratio';
  if (lower.includes('white / white')) return 'White/NH';
  if (lower.includes('white') && lower.includes('non-hispanic')) return 'White NH';
  if (lower.includes('black share')) return 'Black (% US)';
  if (lower.startsWith('black')) return 'Black';
  if (lower.startsWith('white')) return 'White';
  if (lower.startsWith('crack')) return 'Crack';
  if (lower.startsWith('powder')) return 'Powder';
  return label.length > 14 ? `${label.slice(0, 13)}.` : label;
}

function formatTrackReadout(
  track: ExplorerTrack,
  focusYear: number,
  effectiveMode: ChartMode,
  indexBaseYear?: number,
): string {
  if (focusYear < track.startYear || focusYear > track.endYear) {
    return `Not measured in ${focusYear} (${track.startYear}-${track.endYear})`;
  }
  const exact = track.points.find((p) => p.year === focusYear);
  const pt = exact ?? nearestObservation(track, focusYear);
  if (!pt) return 'No observation';
  const primary = track.series[0];
  const comparison = track.series.find((s) => s.role === 'comparison');
  const secondary = track.series.find((s) => s.role === 'secondary');
  const pVal = primary ? pt.values[primary.id] : undefined;
  const cVal = comparison ? pt.values[comparison.id] : undefined;
  const sVal = secondary ? pt.values[secondary.id] : undefined;
  const yrPrefix = exact ? `${pt.year}` : `Nearest ${pt.year}`;

  if (effectiveMode === 'indexed' && indexBaseYear !== undefined && primary) {
    if (pt.year < indexBaseYear) {
      return `${yrPrefix}: before ${indexBaseYear} index base`;
    }
    const basePt = track.points.find((q) => q.year === indexBaseYear);
    const baseA = basePt?.values[primary.id];
    const baseB = comparison ? basePt?.values[comparison.id] : undefined;
    if (typeof pVal === 'number' && typeof baseA === 'number' && baseA > 0) {
      const idxA = Math.round((pVal / baseA) * 100);
      if (typeof cVal === 'number' && typeof baseB === 'number' && baseB > 0 && comparison) {
        const idxB = Math.round((cVal / baseB) * 100);
        return `${yrPrefix} (${indexBaseYear}=100): ${endTag(primary.label)} ${idxA} vs ${endTag(comparison.label)} ${idxB}`;
      }
      return `${yrPrefix} (${indexBaseYear}=100): ${endTag(primary.label)} ${idxA}`;
    }
  }

  if (typeof pVal === 'number' && typeof cVal === 'number' && primary && comparison) {
    const signedGap = track.adverseDirection === 'higher_is_worse' ? pVal - cVal : cVal - pVal;
    const absGap = Math.abs(signedGap);
    const magStr =
      track.unit === 'percent'
        ? `${Number(absGap.toFixed(1))} pp`
        : formatAxisBound(absGap, track.unit, 'absolute');
    const dirStr =
      signedGap === 0
        ? '0 gap'
        : signedGap > 0
          ? effectiveMode === 'gap'
            ? `+${magStr} adverse gap`
            : `${magStr} gap`
          : `${endTag(primary.label)} ahead by ${magStr}`;
    return `${yrPrefix}: ${endTag(primary.label)} ${formatAxisBound(pVal, track.unit, 'absolute')} vs ${endTag(comparison.label)} ${formatAxisBound(cVal, track.unit, 'absolute')} (${dirStr})`;
  }
  if (
    effectiveMode === 'gap' &&
    primary &&
    comparison &&
    typeof pVal === 'number' &&
    typeof cVal !== 'number'
  ) {
    return `${yrPrefix}: gap not available (${endTag(primary.label)} ${formatAxisBound(pVal, track.unit, 'absolute')}; no comparison reading)`;
  }
  if (typeof pVal === 'number' && typeof sVal === 'number' && primary && secondary) {
    return `${yrPrefix}: ${endTag(primary.label)} ${formatAxisBound(pVal, track.unit, 'absolute')} (${endTag(secondary.label)} ${formatAxisBound(sVal, track.unit, 'absolute')})`;
  }
  if (typeof pVal === 'number') {
    return `${yrPrefix}: ${formatDataPageValue(pVal, track.unit)}`;
  }
  return 'No observation';
}

export function DataConditionsExplorer({
  model,
  figureCount,
}: {
  readonly model: DataExplorerModel;
  readonly figureCount?: number;
}) {
  const initialPreset = model.presets[0];
  const [lens, setLens] = useState<StudioLens>('time');
  const [chartMode, setChartMode] = useState<ChartMode>('absolute');
  const [activePresetId, setActivePresetId] = useState<string>(initialPreset?.id ?? '');
  const [windowStart, setWindowStart] = useState<number>(initialPreset?.startYear ?? 1860);
  const [windowEnd, setWindowEnd] = useState<number>(initialPreset?.endYear ?? model.maxYear);
  const [focusYear, setFocusYear] = useState<number>(initialPreset?.focusYear ?? 1920);
  const [pinned, setPinned] = useState<boolean>(false);
  const [pickerOpen, setPickerOpen] = useState<boolean>(false);
  const [selectedIds, setSelectedIds] = useState<readonly FigureId[]>(
    () =>
      initialPreset?.trackIds.slice(0, MAX_TRACKS) ??
      model.tracks.slice(0, 3).map((t) => t.figureId),
  );
  const [showPresStrip, setShowPresStrip] = useState<boolean>(true);

  const trackById = useMemo(
    () => new Map(model.tracks.map((track) => [track.figureId, track])),
    [model.tracks],
  );

  const activeTracks = useMemo(
    () =>
      selectedIds
        .map((id) => trackById.get(id))
        .filter((track): track is ExplorerTrack => track !== undefined),
    [selectedIds, trackById],
  );

  const activePreset = useMemo(
    () => model.presets.find((p) => p.id === activePresetId),
    [model.presets, activePresetId],
  );

  const activeDomains = useMemo(
    () => new Set(activeTracks.map((track) => track.domain)),
    [activeTracks],
  );

  const ticks = useMemo(() => axisTicks(windowStart, windowEnd), [windowStart, windowEnd]);

  const sittingPresidents = useMemo(
    () =>
      model.presidents.filter((p) =>
        p.termSpans.some(([start, end]) => focusYear >= start && focusYear <= end),
      ),
    [model.presidents, focusYear],
  );

  const windowLawEvents = useMemo(
    () =>
      model.lawEvents.filter(
        (ev) => ev.effectiveYear >= windowStart && ev.effectiveYear <= windowEnd,
      ),
    [model.lawEvents, windowStart, windowEnd],
  );

  const labeledLaws = useMemo(() => {
    const picked: { readonly law: (typeof windowLawEvents)[number]; readonly lx: number }[] = [];
    let lastLx = -Infinity;
    for (const law of windowLawEvents) {
      const rawX = yearToX(law.effectiveYear, windowStart, windowEnd);
      const lx = clamp(rawX, PAD_L + 46, SVG_W - PAD_R - 46);
      if (lx - lastLx < 146) continue;
      picked.push({ law, lx });
      lastLx = lx;
    }
    return picked;
  }, [windowLawEvents, windowStart, windowEnd]);

  const nearbyLaws = useMemo(
    () =>
      model.lawEvents.filter(
        (ev) =>
          Math.abs(ev.effectiveYear - focusYear) <= 5 &&
          (ev.domains.some((d) => activeDomains.has(d)) || windowLawEvents.length <= 6),
      ),
    [model.lawEvents, focusYear, activeDomains, windowLawEvents.length],
  );

  const visibleArchiveBuckets = useMemo(
    () => model.archiveByDecade.filter((b) => b.decade + 9 >= windowStart && b.decade <= windowEnd),
    [model.archiveByDecade, windowStart, windowEnd],
  );

  const peakArchiveBucket = useMemo(() => {
    let best = visibleArchiveBuckets[0];
    for (const b of visibleArchiveBuckets) {
      if (!best || b.count > best.count) best = b;
    }
    return best;
  }, [visibleArchiveBuckets]);

  const maxDecadeArchive = Math.max(1, peakArchiveBucket?.count ?? 1);

  const overlappingPresidencies = useMemo(
    () =>
      model.presidents.filter((p) =>
        p.termSpans.some(([s, e]) => e >= windowStart && s <= windowEnd),
      ),
    [model.presidents, windowStart, windowEnd],
  );

  const applyPreset = (presetId: string) => {
    const preset = model.presets.find((p) => p.id === presetId);
    if (!preset) return;
    setActivePresetId(preset.id);
    setWindowStart(preset.startYear);
    setWindowEnd(Math.min(preset.endYear, model.maxYear));
    setFocusYear(clamp(preset.focusYear, preset.startYear, preset.endYear));
    setPinned(false);
    setSelectedIds(preset.trackIds.slice(0, MAX_TRACKS));
  };

  const applyEraWindow = (start: number, end: number) => {
    const clampedEnd = Math.min(end, model.maxYear);
    setActivePresetId('');
    setWindowStart(start);
    setWindowEnd(clampedEnd);
    setFocusYear((prev) => clamp(prev, start, clampedEnd));
    setPinned(false);
  };

  const toggleTrack = (id: FigureId) => {
    setActivePresetId('');
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.length <= 1 ? prev : prev.filter((item) => item !== id);
      if (prev.length >= MAX_TRACKS) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const inspectTrackFromSystem = (figureId: FigureId) => {
    const target = trackById.get(figureId);
    if (!target) return;
    setLens('time');
    setActivePresetId('');
    setSelectedIds((prev) =>
      prev.includes(figureId) ? prev : [figureId, ...prev].slice(0, MAX_TRACKS),
    );
    setWindowStart(Math.max(model.minYear, target.startYear));
    setWindowEnd(Math.min(model.maxYear, target.endYear));
    setFocusYear(target.endYear);
    setPinned(false);
  };

  const yearFromPointer = (event: React.MouseEvent<SVGSVGElement>): number | undefined => {
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return undefined;
    const svgX = ((event.clientX - rect.left) / rect.width) * SVG_W;
    if (svgX < PAD_L || svgX > SVG_W - PAD_R) return undefined;
    const ratio = clamp((svgX - PAD_L) / PLOT_W, 0, 1);
    return clamp(
      Math.round(windowStart + ratio * (windowEnd - windowStart)),
      windowStart,
      windowEnd,
    );
  };

  const handleSvgMove = (event: React.MouseEvent<SVGSVGElement>) => {
    if (pinned) return;
    const yr = yearFromPointer(event);
    if (yr !== undefined) setFocusYear(yr);
  };

  const handleSvgClick = (event: React.MouseEvent<SVGSVGElement>) => {
    const yr = yearFromPointer(event);
    if (yr === undefined) return;
    setFocusYear(yr);
    setPinned((wasPinned) => (wasPinned && yr === focusYear ? false : true));
  };

  const timeTakeaway =
    activePreset?.finding ??
    `Comparing ${activeTracks.map((t) => t.shortLabel.toLowerCase()).join(', ')} on one synchronized ${windowStart} to ${windowEnd} axis.`;

  const primaryNearbyLaw = nearbyLaws[0];

  return (
    <section id="explorer" className="bs-dx" aria-labelledby="explorer-heading">
      {/* Row 1: Compact Studio Masthead + Inline 3-Lens Switcher */}
      <header className="bs-dx__bar">
        <div className="bs-dx__bar-title">
          <p className="bs-kicker bs-kicker--light">Interactive Data Studio · 1790 to 2025</p>
          <h2 id="explorer-heading" className="bs-dx__title">
            Structural patterns across time, place, and systems
          </h2>
        </div>

        <nav className="bs-dx__lenses" aria-label="Analytical lenses">
          <button
            type="button"
            className={lens === 'time' ? 'bs-dx__lens bs-dx__lens--active' : 'bs-dx__lens'}
            aria-pressed={lens === 'time'}
            onClick={() => setLens('time')}
          >
            <span>1. Time</span>
            <small>Arcs &amp; law</small>
          </button>
          <button
            type="button"
            className={lens === 'place' ? 'bs-dx__lens bs-dx__lens--active' : 'bs-dx__lens'}
            aria-pressed={lens === 'place'}
            onClick={() => setLens('place')}
          >
            <span>2. Place</span>
            <small>50 states &amp; VRA</small>
          </button>
          <button
            type="button"
            className={lens === 'system' ? 'bs-dx__lens bs-dx__lens--active' : 'bs-dx__lens'}
            aria-pressed={lens === 'system'}
            onClick={() => setLens('system')}
          >
            <span>3. Systems</span>
            <small>Gap plate</small>
          </button>
        </nav>
      </header>

      {lens === 'place' ? <DataStudioPlaceLens states={model.states} /> : null}

      {lens === 'system' ? (
        <DataStudioSystemLens items={model.systemPlate} onInspectTrack={inspectTrackFromSystem} />
      ) : null}

      {lens === 'time' ? (
        <div className="bs-dx-time">
          {/* Row 2: Single-line thematic stories + chart mode + era zoom + inline track drawer */}
          <div className="bs-dx-time__controls">
            <div className="bs-dx-time__group" role="group" aria-label="Thematic storylines">
              {model.presets.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={preset.id === activePresetId}
                  className={
                    preset.id === activePresetId ? 'bs-dx__pill bs-dx__pill--active' : 'bs-dx__pill'
                  }
                  onClick={() => applyPreset(preset.id)}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="bs-dx-time__right">
              <div className="bs-dx-segmented" role="group" aria-label="Chart representation mode">
                {(
                  [
                    { id: 'absolute', label: 'Absolute' },
                    { id: 'gap', label: 'Disparity gap' },
                    { id: 'indexed', label: 'Indexed = 100' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={chartMode === m.id}
                    className={chartMode === m.id ? 'bs-dx-seg bs-dx-seg--active' : 'bs-dx-seg'}
                    onClick={() => setChartMode(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="bs-dx-time__eras" role="group" aria-label="Era zoom">
                {ERA_WINDOWS.map((win) => {
                  const active =
                    windowStart === win.start && windowEnd === Math.min(win.end, model.maxYear);
                  return (
                    <button
                      key={win.id}
                      type="button"
                      aria-pressed={active}
                      className={active ? 'bs-dx__era bs-dx__era--active' : 'bs-dx__era'}
                      onClick={() => applyEraWindow(win.start, win.end)}
                    >
                      {win.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-expanded={pickerOpen}
                className={pickerOpen ? 'bs-dx__era bs-dx__era--active' : 'bs-dx__era'}
                onClick={() => setPickerOpen((v) => !v)}
              >
                Tracks ({activeTracks.length}/{MAX_TRACKS})
              </button>
            </div>
          </div>

          {pickerOpen ? (
            <div className="bs-dx__picker-grid" role="group" aria-label="Select indicator tracks">
              {model.tracks.map((track) => {
                const checked = selectedIds.includes(track.figureId);
                return (
                  <button
                    key={track.figureId}
                    type="button"
                    aria-pressed={checked}
                    disabled={checked && selectedIds.length <= 1}
                    className={
                      checked ? 'bs-dx__track-btn bs-dx__track-btn--active' : 'bs-dx__track-btn'
                    }
                    onClick={() => toggleTrack(track.figureId)}
                  >
                    <span className="bs-dx__track-btn-id">{track.figureId}</span>
                    <span>{track.shortLabel}</span>
                    <span className="bs-dx__track-btn-span">
                      {track.startYear}-{track.endYear}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}

          <p className="bs-dx__takeaway">{timeTakeaway}</p>

          {/* Live Synchronized Year Readout Strip directly above the tracks */}
          <div className="bs-dx__readout" aria-live="polite">
            <div className="bs-dx__readout-yr">
              <strong className="bs-dx__focus-badge">{focusYear}</strong>
              <span className="bs-dx__readout-hint">
                {pinned ? (
                  <button type="button" className="bs-dx__unpin" onClick={() => setPinned(false)}>
                    Pinned · resume hover
                  </button>
                ) : (
                  'Hover charts to scrub · click to pin'
                )}
              </span>
            </div>

            <div className="bs-dx__readout-ctx">
              {sittingPresidents.length > 0 ? (
                <span>
                  <em>President:</em>{' '}
                  {sittingPresidents.map((p, i) => (
                    <React.Fragment key={p.slug}>
                      {i > 0 ? ', ' : ''}
                      <Link href={p.href}>{p.name}</Link>
                    </React.Fragment>
                  ))}
                </span>
              ) : null}
              {primaryNearbyLaw ? (
                <span>
                  <em>Law:</em>{' '}
                  <Link href={`/law/${primaryNearbyLaw.slug}`}>
                    {primaryNearbyLaw.effectiveYear} {shortLawTag(primaryNearbyLaw.title)}
                  </Link>
                </span>
              ) : null}
            </div>

            <div className="bs-dx__readout-actions">
              {overlappingPresidencies.length > 0 ? (
                <button
                  type="button"
                  className={showPresStrip ? 'bs-dx__era bs-dx__era--active' : 'bs-dx__era'}
                  aria-pressed={showPresStrip}
                  onClick={() => setShowPresStrip((v) => !v)}
                >
                  Presidencies lane
                </button>
              ) : null}
              <a href="#counted" className="bs-dx__fig-link">
                {figureCount ?? model.tracks.length} figures
              </a>
            </div>
          </div>

          <div className="bs-dx__tracks">
            {activeTracks.map((track) => {
              const primary = track.series[0]!;
              const comparison = track.series.find((s) => s.role === 'comparison');
              const secondary = track.series.find((s) => s.role === 'secondary');
              const hasComparison = comparison !== undefined;
              const inWindow = track.points.filter(
                (pt) => pt.year >= windowStart && pt.year <= windowEnd,
              );
              const pts = inWindow;
              const hasWindowData = pts.length > 0;

              // In indexed mode, require a single shared base year inside the active window where
              // every plotted series has a positive value so two lines never index to 100 on
              // different years (or divide by 0).
              const sharedIndexBase =
                chartMode === 'indexed' && hasWindowData
                  ? pts.find((q) => {
                      const pv = q.values[primary.id];
                      const cv = comparison ? q.values[comparison.id] : undefined;
                      if (typeof pv !== 'number' || pv <= 0) return false;
                      if (comparison) return typeof cv === 'number' && cv > 0;
                      return true;
                    })
                  : undefined;
              const effectiveMode: ChartMode =
                chartMode === 'gap' && !hasComparison
                  ? 'absolute'
                  : chartMode === 'indexed' && !sharedIndexBase
                    ? 'absolute'
                    : chartMode;

              const transformed = pts.map((pt) => {
                const pVal = pt.values[primary.id];
                const cVal = comparison ? pt.values[comparison.id] : undefined;
                const sVal = secondary ? pt.values[secondary.id] : undefined;

                if (
                  effectiveMode === 'gap' &&
                  typeof pVal === 'number' &&
                  typeof cVal === 'number'
                ) {
                  const gap =
                    track.adverseDirection === 'higher_is_worse' ? pVal - cVal : cVal - pVal;
                  return { year: pt.year, a: gap, b: undefined };
                }
                if (effectiveMode === 'indexed' && sharedIndexBase) {
                  const baseA = sharedIndexBase.values[primary.id];
                  const baseB = comparison ? sharedIndexBase.values[comparison.id] : undefined;
                  return {
                    year: pt.year,
                    a:
                      pt.year >= sharedIndexBase.year &&
                      typeof pVal === 'number' &&
                      typeof baseA === 'number' &&
                      baseA > 0
                        ? (pVal / baseA) * 100
                        : undefined,
                    b:
                      pt.year >= sharedIndexBase.year &&
                      typeof cVal === 'number' &&
                      typeof baseB === 'number' &&
                      baseB > 0
                        ? (cVal / baseB) * 100
                        : undefined,
                  };
                }
                return { year: pt.year, a: pVal, b: cVal ?? sVal };
              });

              const nums = transformed.flatMap((d) => [
                ...(typeof d.a === 'number' ? [d.a] : []),
                ...(typeof d.b === 'number' ? [d.b] : []),
              ]);
              const rawMin = nums.length > 0 ? Math.min(...nums) : 0;
              const rawMax = nums.length > 0 ? Math.max(...nums) : 100;
              // Zero-anchored clean bounds in absolute and gap modes; axis labels always print the
              // exact scale top/bottom (yMax/yMin) so gridlines and plotted points never disagree.
              const yMin =
                effectiveMode === 'gap'
                  ? niceLowerBound(rawMin)
                  : effectiveMode === 'indexed'
                    ? Math.max(0, Math.floor((rawMin * 0.9) / 10) * 10)
                    : niceLowerBound(rawMin);
              const yMax =
                effectiveMode === 'gap'
                  ? niceUpperBound(Math.max(1, rawMax))
                  : effectiveMode === 'indexed'
                    ? niceUpperBound(Math.max(110, rawMax))
                    : niceUpperBound(rawMax);
              const axisTopLabel = yMax;
              const axisBotLabel = yMin;
              const valToY = (v: number) =>
                PAD_T + PLOT_H - ((v - yMin) / Math.max(0.001, yMax - yMin)) * PLOT_H;

              const pairedPts = transformed.filter(
                (d) =>
                  d.year >= windowStart &&
                  d.year <= windowEnd &&
                  typeof d.a === 'number' &&
                  typeof d.b === 'number',
              );
              const ribbonPath =
                effectiveMode === 'absolute' && pairedPts.length >= 2 && hasComparison
                  ? [
                      ...pairedPts.map(
                        (d, idx) =>
                          `${idx === 0 ? 'M' : 'L'}${yearToX(d.year, windowStart, windowEnd).toFixed(1)} ${valToY(d.a!).toFixed(1)}`,
                      ),
                      ...[...pairedPts]
                        .reverse()
                        .map(
                          (d) =>
                            `L${yearToX(d.year, windowStart, windowEnd).toFixed(1)} ${valToY(d.b!).toFixed(1)}`,
                        ),
                      'Z',
                    ].join(' ')
                  : undefined;

              const gapPts = transformed.filter(
                (d) => d.year >= windowStart && d.year <= windowEnd && typeof d.a === 'number',
              );
              const gapAreaPath =
                effectiveMode === 'gap' && gapPts.length >= 2
                  ? [
                      ...gapPts.map(
                        (d, idx) =>
                          `${idx === 0 ? 'M' : 'L'}${yearToX(d.year, windowStart, windowEnd).toFixed(1)} ${valToY(d.a!).toFixed(1)}`,
                      ),
                      `L${yearToX(gapPts.at(-1)!.year, windowStart, windowEnd).toFixed(1)} ${valToY(0).toFixed(1)}`,
                      `L${yearToX(gapPts[0]!.year, windowStart, windowEnd).toFixed(1)} ${valToY(0).toFixed(1)}`,
                      'Z',
                    ].join(' ')
                  : undefined;

              const aLinePts = gapPts;
              const bLinePts = transformed.filter(
                (d) => d.year >= windowStart && d.year <= windowEnd && typeof d.b === 'number',
              );
              const lastA = aLinePts.at(-1);
              const lastB = bLinePts.at(-1);
              const focusX = yearToX(focusYear, windowStart, windowEnd);

              const visibleBreaks = track.breaks.filter(
                (b) => b.endYear >= windowStart && b.startYear <= windowEnd,
              );

              const visibleAnnotations: {
                readonly year: number;
                readonly label: string;
                readonly alignEnd: boolean;
              }[] = [];
              if (effectiveMode === 'absolute' && hasWindowData) {
                let lastAnnRight = -Infinity;
                for (const ann of track.annotations) {
                  if (ann.year < windowStart || ann.year > windowEnd) continue;
                  const ax = yearToX(ann.year, windowStart, windowEnd);
                  const estW = ann.label.length * 6.8 + 8;
                  const alignEnd = ax + 4 + estW > SVG_W - PAD_R;
                  const annLeft = alignEnd ? ax - 4 - estW : ax + 4;
                  const annRight = alignEnd ? ax - 4 : ax + 4 + estW;
                  if (annLeft < PAD_L || annLeft < lastAnnRight + 10) continue;
                  visibleAnnotations.push({ ...ann, alignEnd });
                  lastAnnRight = annRight;
                }
              }

              let aEndY = lastA && typeof lastA.a === 'number' ? valToY(lastA.a) : undefined;
              let bEndY =
                lastB && typeof lastB.b === 'number' && effectiveMode !== 'gap'
                  ? valToY(lastB.b)
                  : undefined;
              if (aEndY !== undefined && bEndY !== undefined && Math.abs(aEndY - bEndY) < 15) {
                const mid = (aEndY + bEndY) / 2;
                if (aEndY <= bEndY) {
                  aEndY = Math.max(PAD_T + 8, mid - 8);
                  bEndY = Math.min(PAD_T + PLOT_H - 4, mid + 8);
                } else {
                  bEndY = Math.max(PAD_T + 8, mid - 8);
                  aEndY = Math.min(PAD_T + PLOT_H - 4, mid + 8);
                }
              }

              const preGapEnd =
                track.startYear > windowStart ? Math.min(track.startYear, windowEnd) : undefined;
              const preGapWidth =
                preGapEnd !== undefined ? yearToX(preGapEnd, windowStart, windowEnd) - PAD_L : 0;

              // Built-in Du Bois zoomed inset when a short-span modern series (e.g. D-27 2018-2023)
              // occupies < 18% of the synchronized window and has ample quiet space on the left.
              const showZoomInset =
                hasWindowData &&
                preGapEnd !== undefined &&
                preGapWidth > 360 &&
                aLinePts.length >= 2 &&
                (track.endYear - track.startYear) / Math.max(1, windowEnd - windowStart) < 0.18;

              const insetX = PAD_L + 14;
              const insetY = PAD_T + 8;
              const insetW = 368;
              const insetH = PLOT_H - 16;
              const insetSpan = Math.max(1, track.endYear - track.startYear);
              const insetToX = (yr: number) =>
                insetX + 64 + ((yr - track.startYear) / insetSpan) * (insetW - 208);
              const insetToY = (v: number) =>
                insetY + insetH - 16 - ((v - yMin) / Math.max(0.001, yMax - yMin)) * (insetH - 36);
              let insetAEndY = lastA && typeof lastA.a === 'number' ? insetToY(lastA.a) : undefined;
              let insetBEndY =
                lastB && typeof lastB.b === 'number' && effectiveMode !== 'gap'
                  ? insetToY(lastB.b)
                  : undefined;
              if (
                insetAEndY !== undefined &&
                insetBEndY !== undefined &&
                Math.abs(insetAEndY - insetBEndY) < 13
              ) {
                const mid = (insetAEndY + insetBEndY) / 2;
                if (insetAEndY <= insetBEndY) {
                  insetAEndY = Math.max(insetY + 22, mid - 7);
                  insetBEndY = Math.min(insetY + insetH - 14, mid + 7);
                } else {
                  insetBEndY = Math.max(insetY + 22, mid - 7);
                  insetAEndY = Math.min(insetY + insetH - 14, mid + 7);
                }
              }

              return (
                <article key={track.figureId} className="bs-dx__track">
                  <header className="bs-dx__track-head">
                    <div className="bs-dx__track-title-wrap">
                      <span className="bs-dx__domain">{EXPLORER_DOMAIN_LABELS[track.domain]}</span>
                      <h3 className="bs-dx__track-title">{track.title}</h3>
                    </div>
                    <div className="bs-dx__track-links">
                      <span className="bs-dx__live-kpi">
                        {formatTrackReadout(track, focusYear, effectiveMode, sharedIndexBase?.year)}
                      </span>
                      {!hasWindowData ? (
                        <span className="bs-dx__mode-note">Outside active window</span>
                      ) : chartMode === 'gap' && hasComparison ? (
                        <span className="bs-dx__mode-note">Zero-anchored gap</span>
                      ) : chartMode === 'gap' && !hasComparison ? (
                        <span className="bs-dx__mode-note">Single-group level</span>
                      ) : chartMode === 'indexed' && sharedIndexBase ? (
                        <span className="bs-dx__mode-note">Base {sharedIndexBase.year} = 100</span>
                      ) : chartMode === 'indexed' ? (
                        <span className="bs-dx__mode-note">No positive baseline (level)</span>
                      ) : null}
                      <a href={`#${track.figureId}`} className="bs-dx__fig-link">
                        {track.figureId}
                      </a>
                    </div>
                  </header>

                  <svg
                    className="bs-dx__svg"
                    viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                    role="img"
                    aria-label={`${track.title} synchronized timeline`}
                    onMouseMove={handleSvgMove}
                    onClick={handleSvgClick}
                  >
                    {/* Pre-publication agency silence band or full out-of-window message */}
                    {!hasWindowData ? (
                      <g>
                        <rect
                          x={PAD_L}
                          y={PAD_T}
                          width={PLOT_W}
                          height={PLOT_H}
                          className="bs-dx__pregap"
                        />
                        <text
                          x={PAD_L + PLOT_W / 2}
                          y={PAD_T + PLOT_H / 2 + 4}
                          textAnchor="middle"
                          className="bs-dx__ann-text"
                        >
                          No observations in {windowStart}-{windowEnd} (series spans{' '}
                          {track.startYear}-{track.endYear})
                        </text>
                      </g>
                    ) : preGapEnd !== undefined ? (
                      <g>
                        <rect
                          x={PAD_L}
                          y={PAD_T}
                          width={Math.max(4, preGapWidth)}
                          height={PLOT_H}
                          className="bs-dx__pregap"
                        />
                        {!showZoomInset && preGapWidth > 130 ? (
                          <text
                            x={PAD_L + 10}
                            y={PAD_T + PLOT_H / 2 + 3}
                            className="bs-dx__ann-text"
                          >
                            Series begins {track.startYear}
                          </text>
                        ) : null}
                      </g>
                    ) : null}

                    {/* Built-in Zoomed Inset for short-span series so modern arcs are never squished */}
                    {showZoomInset ? (
                      <g className="bs-dx__inset">
                        <rect
                          x={insetX}
                          y={insetY}
                          width={insetW}
                          height={insetH}
                          className="bs-dx__inset-box"
                        />
                        <line
                          x1={insetX + insetW}
                          y1={insetY + insetH / 2}
                          x2={yearToX(track.startYear, windowStart, windowEnd)}
                          y2={insetY + insetH / 2}
                          className="bs-dx__ann-line"
                        />
                        <text x={insetX + 10} y={insetY + 13} className="bs-dx__inset-title">
                          ZOOMED DETAIL · {track.startYear} TO {track.endYear}
                        </text>
                        <text
                          x={insetX + 58}
                          y={insetToY(yMax) + 4}
                          textAnchor="end"
                          className="bs-dx__axis-text"
                        >
                          {formatAxisBound(yMax, track.unit, effectiveMode)}
                        </text>
                        <text
                          x={insetX + 58}
                          y={insetToY(yMin) + 3}
                          textAnchor="end"
                          className="bs-dx__axis-text"
                        >
                          {formatAxisBound(yMin, track.unit, effectiveMode)}
                        </text>
                        {effectiveMode === 'gap' && yMin < 0 && yMax > 0 ? (
                          <line
                            x1={insetToX(track.startYear)}
                            y1={insetToY(0)}
                            x2={insetToX(track.endYear)}
                            y2={insetToY(0)}
                            className="bs-dx__baseline"
                          />
                        ) : null}
                        {effectiveMode === 'gap' && gapPts.length >= 2 ? (
                          <path
                            d={[
                              ...gapPts.map(
                                (d, idx) =>
                                  `${idx === 0 ? 'M' : 'L'}${insetToX(d.year).toFixed(1)} ${insetToY(d.a!).toFixed(1)}`,
                              ),
                              `L${insetToX(gapPts.at(-1)!.year).toFixed(1)} ${insetToY(0).toFixed(1)}`,
                              `L${insetToX(gapPts[0]!.year).toFixed(1)} ${insetToY(0).toFixed(1)}`,
                              'Z',
                            ].join(' ')}
                            className="bs-dx__ribbon"
                          />
                        ) : null}
                        {effectiveMode === 'absolute' && pairedPts.length >= 2 && hasComparison ? (
                          <path
                            d={[
                              ...pairedPts.map(
                                (d, idx) =>
                                  `${idx === 0 ? 'M' : 'L'}${insetToX(d.year).toFixed(1)} ${insetToY(d.a!).toFixed(1)}`,
                              ),
                              ...[...pairedPts]
                                .reverse()
                                .map(
                                  (d) =>
                                    `L${insetToX(d.year).toFixed(1)} ${insetToY(d.b!).toFixed(1)}`,
                                ),
                              'Z',
                            ].join(' ')}
                            className="bs-dx__ribbon"
                          />
                        ) : null}
                        {bLinePts.length >= 2 ? (
                          <path
                            d={bLinePts
                              .map(
                                (d, idx) =>
                                  `${idx === 0 ? 'M' : 'L'}${insetToX(d.year).toFixed(1)} ${insetToY(d.b!).toFixed(1)}`,
                              )
                              .join(' ')}
                            className="bs-dx__line bs-dx__line--comparison"
                          />
                        ) : null}
                        <path
                          d={aLinePts
                            .map(
                              (d, idx) =>
                                `${idx === 0 ? 'M' : 'L'}${insetToX(d.year).toFixed(1)} ${insetToY(d.a!).toFixed(1)}`,
                            )
                            .join(' ')}
                          className="bs-dx__line bs-dx__line--primary"
                        />
                        {aLinePts.map((d) => (
                          <circle
                            key={`in-a-${d.year}`}
                            cx={insetToX(d.year)}
                            cy={insetToY(d.a!)}
                            r={d.year === focusYear ? 4.5 : 2.8}
                            className="bs-dx__dot bs-dx__dot--primary"
                          />
                        ))}
                        {bLinePts.map((d) => (
                          <circle
                            key={`in-b-${d.year}`}
                            cx={insetToX(d.year)}
                            cy={insetToY(d.b!)}
                            r={d.year === focusYear ? 4 : 2.2}
                            className="bs-dx__dot bs-dx__dot--comparison"
                          />
                        ))}
                        {lastA && typeof lastA.a === 'number' && insetAEndY !== undefined ? (
                          <text
                            x={insetToX(lastA.year) + 6}
                            y={insetAEndY + 3}
                            className="bs-dx__end-val bs-dx__end-val--primary"
                          >
                            {effectiveMode === 'gap' ? 'Gap' : endTag(primary.label)}:{' '}
                            {formatAxisBound(lastA.a, track.unit, effectiveMode)}
                          </text>
                        ) : null}
                        {lastB &&
                        typeof lastB.b === 'number' &&
                        insetBEndY !== undefined &&
                        effectiveMode !== 'gap' ? (
                          <text
                            x={insetToX(lastB.year) + 6}
                            y={insetBEndY + 3}
                            className="bs-dx__end-val bs-dx__end-val--comp"
                          >
                            {endTag((comparison ?? secondary)?.label ?? '')}:{' '}
                            {formatAxisBound(lastB.b, track.unit, effectiveMode)}
                          </text>
                        ) : null}
                        <text
                          x={insetToX(track.startYear)}
                          y={insetY + insetH - 4}
                          className="bs-dx__axis-text"
                        >
                          {track.startYear}
                        </text>
                        <text
                          x={insetToX(track.endYear)}
                          y={insetY + insetH - 4}
                          textAnchor="end"
                          className="bs-dx__axis-text"
                        >
                          {track.endYear}
                        </text>
                      </g>
                    ) : null}

                    {visibleBreaks.map((brk, idx) => {
                      const x1 = yearToX(
                        Math.max(windowStart, brk.startYear),
                        windowStart,
                        windowEnd,
                      );
                      const x2 = Math.max(
                        x1 + 4,
                        yearToX(Math.min(windowEnd, brk.endYear), windowStart, windowEnd),
                      );
                      return (
                        <rect
                          key={`${brk.startYear}-${idx}`}
                          x={x1}
                          y={PAD_T}
                          width={x2 - x1}
                          height={PLOT_H}
                          className="bs-dx__break-band"
                        >
                          <title>{brk.label}</title>
                        </rect>
                      );
                    })}

                    {ribbonPath ? <path d={ribbonPath} className="bs-dx__ribbon" /> : null}
                    {gapAreaPath ? <path d={gapAreaPath} className="bs-dx__ribbon" /> : null}

                    <line
                      x1={PAD_L}
                      y1={PAD_T}
                      x2={SVG_W - PAD_R}
                      y2={PAD_T}
                      className="bs-dx__grid"
                    />
                    <line
                      x1={PAD_L}
                      y1={PAD_T + PLOT_H / 2}
                      x2={SVG_W - PAD_R}
                      y2={PAD_T + PLOT_H / 2}
                      className="bs-dx__grid bs-dx__grid--mid"
                    />
                    <line
                      x1={PAD_L}
                      y1={PAD_T + PLOT_H}
                      x2={SVG_W - PAD_R}
                      y2={PAD_T + PLOT_H}
                      className="bs-dx__grid"
                    />
                    {effectiveMode === 'indexed' && hasWindowData ? (
                      <line
                        x1={PAD_L}
                        y1={valToY(100)}
                        x2={SVG_W - PAD_R}
                        y2={valToY(100)}
                        className="bs-dx__baseline"
                      />
                    ) : null}
                    {effectiveMode === 'gap' && hasWindowData && yMin < 0 && yMax > 0 ? (
                      <g>
                        <line
                          x1={PAD_L}
                          y1={valToY(0)}
                          x2={SVG_W - PAD_R}
                          y2={valToY(0)}
                          className="bs-dx__baseline"
                        />
                        {Math.abs(valToY(0) - PAD_T) > 14 &&
                        Math.abs(valToY(0) - (PAD_T + PLOT_H)) > 14 ? (
                          <text
                            x={PAD_L - 8}
                            y={valToY(0) + 3}
                            textAnchor="end"
                            className="bs-dx__axis-text"
                          >
                            0
                          </text>
                        ) : null}
                      </g>
                    ) : null}

                    {ticks.map((tick) => {
                      const tx = yearToX(tick, windowStart, windowEnd);
                      return (
                        <g key={tick}>
                          <line
                            x1={tx}
                            y1={PAD_T + PLOT_H}
                            x2={tx}
                            y2={PAD_T + PLOT_H + 4}
                            className="bs-dx__grid"
                          />
                          <text
                            x={tx}
                            y={SVG_H - 6}
                            textAnchor="middle"
                            className="bs-dx__axis-text"
                          >
                            {tick}
                          </text>
                        </g>
                      );
                    })}

                    {hasWindowData ? (
                      <>
                        <text
                          x={PAD_L - 8}
                          y={PAD_T + 4}
                          textAnchor="end"
                          className="bs-dx__axis-text"
                        >
                          {formatAxisBound(axisTopLabel, track.unit, effectiveMode)}
                        </text>
                        <text
                          x={PAD_L - 8}
                          y={PAD_T + PLOT_H}
                          textAnchor="end"
                          className="bs-dx__axis-text"
                        >
                          {formatAxisBound(axisBotLabel, track.unit, effectiveMode)}
                        </text>
                      </>
                    ) : null}

                    {bLinePts.length >= 2 ? (
                      <path
                        d={bLinePts
                          .map(
                            (d, idx) =>
                              `${idx === 0 ? 'M' : 'L'}${yearToX(d.year, windowStart, windowEnd).toFixed(1)} ${valToY(d.b!).toFixed(1)}`,
                          )
                          .join(' ')}
                        className="bs-dx__line bs-dx__line--comparison"
                      />
                    ) : null}
                    {bLinePts.map((d) => (
                      <circle
                        key={`b-${d.year}`}
                        cx={yearToX(d.year, windowStart, windowEnd)}
                        cy={valToY(d.b!)}
                        r={d.year === focusYear ? 4.5 : 2}
                        className="bs-dx__dot bs-dx__dot--comparison"
                      />
                    ))}

                    {aLinePts.length >= 2 ? (
                      <path
                        d={aLinePts
                          .map(
                            (d, idx) =>
                              `${idx === 0 ? 'M' : 'L'}${yearToX(d.year, windowStart, windowEnd).toFixed(1)} ${valToY(d.a!).toFixed(1)}`,
                          )
                          .join(' ')}
                        className="bs-dx__line bs-dx__line--primary"
                      />
                    ) : null}
                    {aLinePts.map((d) => (
                      <circle
                        key={`a-${d.year}`}
                        cx={yearToX(d.year, windowStart, windowEnd)}
                        cy={valToY(d.a!)}
                        r={d.year === focusYear ? 5 : 2.5}
                        className="bs-dx__dot bs-dx__dot--primary"
                      />
                    ))}

                    {lastA && typeof lastA.a === 'number' && aEndY !== undefined ? (
                      <text
                        x={yearToX(lastA.year, windowStart, windowEnd) + 6}
                        y={aEndY + 3}
                        className="bs-dx__end-val bs-dx__end-val--primary"
                      >
                        {effectiveMode === 'gap' ? 'Gap' : endTag(primary.label)}:{' '}
                        {formatAxisBound(lastA.a, track.unit, effectiveMode)}
                      </text>
                    ) : null}
                    {lastB &&
                    typeof lastB.b === 'number' &&
                    bEndY !== undefined &&
                    effectiveMode !== 'gap' ? (
                      <text
                        x={yearToX(lastB.year, windowStart, windowEnd) + 6}
                        y={bEndY + 3}
                        className="bs-dx__end-val bs-dx__end-val--comp"
                      >
                        {endTag((comparison ?? secondary)?.label ?? '')}:{' '}
                        {formatAxisBound(lastB.b, track.unit, effectiveMode)}
                      </text>
                    ) : null}

                    {visibleAnnotations.map((ann) => {
                      const x = yearToX(ann.year, windowStart, windowEnd);
                      return (
                        <g key={`${track.figureId}-${ann.year}`}>
                          <line
                            x1={x}
                            y1={14}
                            x2={x}
                            y2={PAD_T + PLOT_H}
                            className="bs-dx__ann-line"
                          />
                          <text
                            x={ann.alignEnd ? x - 4 : x + 4}
                            y={13}
                            textAnchor={ann.alignEnd ? 'end' : 'start'}
                            className="bs-dx__ann-text"
                          >
                            {ann.label}
                          </text>
                        </g>
                      );
                    })}

                    <line
                      x1={focusX}
                      y1={PAD_T - 4}
                      x2={focusX}
                      y2={PAD_T + PLOT_H + 4}
                      className="bs-dx__cursor"
                    />
                  </svg>

                  {visibleBreaks.length > 0 ? (
                    <p className="bs-dx__breaks">
                      <span>Series breaks:</span> {visibleBreaks.map((b) => b.label).join(' · ')}
                    </p>
                  ) : null}
                </article>
              );
            })}
          </div>

          {/* Synchronized Context Lanes: Archive Density + Laws + Optional SVG Presidential Vector Balance Ribbon */}
          <div className="bs-dx__context-lanes">
            <div className="bs-dx__lane">
              <div className="bs-dx__lane-head">
                <h3 className="bs-dx__lane-title">
                  BlackStory catalog density (not an agency series) &amp; federal legal milestones
                </h3>
                <span className="bs-dx__lane-note">
                  {peakArchiveBucket
                    ? `Peak archive density: ${peakArchiveBucket.count} records (${peakArchiveBucket.decade}s)`
                    : 'Hover or click timeline to inspect year'}
                </span>
              </div>
              <svg
                className="bs-dx__svg bs-dx__svg--lane"
                viewBox={`0 0 ${SVG_W} ${LANE_H}`}
                role="img"
                aria-label="Synchronized archive records per decade and federal legal milestones"
                onMouseMove={handleSvgMove}
                onClick={handleSvgClick}
              >
                <text x={PAD_L - 8} y={34} textAnchor="end" className="bs-dx__axis-text">
                  Records
                </text>
                <line x1={PAD_L} y1={52} x2={SVG_W - PAD_R} y2={52} className="bs-dx__grid" />

                {visibleArchiveBuckets.map((bucket) => {
                  const x1 = yearToX(Math.max(windowStart, bucket.decade), windowStart, windowEnd);
                  const x2 = yearToX(
                    Math.min(windowEnd, bucket.decade + 10),
                    windowStart,
                    windowEnd,
                  );
                  const h = (bucket.count / maxDecadeArchive) * 38;
                  const active = focusYear >= bucket.decade && focusYear < bucket.decade + 10;
                  return (
                    <rect
                      key={bucket.decade}
                      x={x1 + 1}
                      y={52 - h}
                      width={Math.max(2, x2 - x1 - 2)}
                      height={Math.max(1, h)}
                      className={
                        active ? 'bs-dx__hist-bar bs-dx__hist-bar--active' : 'bs-dx__hist-bar'
                      }
                    >
                      <title>{`${bucket.decade}s: ${bucket.count} published archive records`}</title>
                    </rect>
                  );
                })}

                <text x={PAD_L - 8} y={76} textAnchor="end" className="bs-dx__axis-text">
                  Laws
                </text>
                <line x1={PAD_L} y1={73} x2={SVG_W - PAD_R} y2={73} className="bs-dx__baseline" />

                {windowLawEvents.map((law) => {
                  const x = yearToX(law.effectiveYear, windowStart, windowEnd);
                  const near = Math.abs(law.effectiveYear - focusYear) <= 4;
                  return (
                    <circle
                      key={law.slug}
                      cx={x}
                      cy={73}
                      r={near ? 4.5 : 3}
                      className={
                        near ? 'bs-dx__law-node bs-dx__law-node--active' : 'bs-dx__law-node'
                      }
                    >
                      <title>{`${law.effectiveYear}: ${law.title}`}</title>
                    </circle>
                  );
                })}

                {labeledLaws.map(({ law, lx }) => (
                  <text
                    key={`lbl-${law.slug}`}
                    x={lx}
                    y={90}
                    textAnchor="middle"
                    className="bs-dx__ann-text"
                  >
                    {law.effectiveYear} {shortLawTag(law.title)}
                  </text>
                ))}

                {ticks.map((tick) => {
                  const tx = yearToX(tick, windowStart, windowEnd);
                  return (
                    <text
                      key={tick}
                      x={tx}
                      y={108}
                      textAnchor="middle"
                      className="bs-dx__axis-text"
                    >
                      {tick}
                    </text>
                  );
                })}

                <line
                  x1={yearToX(focusYear, windowStart, windowEnd)}
                  y1={8}
                  x2={yearToX(focusYear, windowStart, windowEnd)}
                  y2={94}
                  className="bs-dx__cursor"
                />
              </svg>
            </div>

            {/* Synchronized neutral presidential term spans (no editorial score colors on /data) */}
            {showPresStrip && overlappingPresidencies.length > 0 ? (
              <div className="bs-dx__lane bs-dx__lane--pres">
                <div className="bs-dx__lane-head">
                  <h3 className="bs-dx__lane-title">
                    Presidencies in office · contemporaneous federal context (non-causal)
                  </h3>
                  <Link href="/presidents" className="bs-dx__fig-link">
                    View presidential record
                  </Link>
                </div>
                <svg
                  className="bs-dx__svg bs-dx__svg--lane"
                  viewBox={`0 0 ${SVG_W} ${PRES_LANE_H}`}
                  role="img"
                  aria-label="Synchronized presidential terms in office for historical time context"
                  onMouseMove={handleSvgMove}
                  onClick={handleSvgClick}
                >
                  <text x={PAD_L - 8} y={24} textAnchor="end" className="bs-dx__axis-text">
                    Terms
                  </text>
                  {overlappingPresidencies.map((pres: ExplorerPresident) => {
                    const isSitting = pres.termSpans.some(
                      ([s, e]) => focusYear >= s && focusYear <= e,
                    );
                    return pres.termSpans
                      .filter(([s, e]) => e >= windowStart && s <= windowEnd)
                      .map(([s, e], idx) => {
                        const x1 = yearToX(Math.max(windowStart, s), windowStart, windowEnd);
                        const x2 = yearToX(Math.min(windowEnd, e), windowStart, windowEnd);
                        const w = Math.max(3, x2 - x1 - 1);
                        const surname = pres.name.split(' ').at(-1) ?? pres.name;
                        return (
                          <g key={`${pres.slug}-${idx}`}>
                            <rect
                              x={x1}
                              y={10}
                              width={w}
                              height={20}
                              className={`bs-dx__pres-bar bs-dx__pres-bar--mixed${isSitting ? ' bs-dx__pres-bar--sitting' : ''}`}
                            >
                              <title>{`${pres.name} (${pres.eraLabel})`}</title>
                            </rect>
                            {w >= 44 ? (
                              <text
                                x={x1 + w / 2}
                                y={24}
                                textAnchor="middle"
                                className="bs-dx__pres-lbl"
                              >
                                {surname}
                              </text>
                            ) : null}
                          </g>
                        );
                      });
                  })}
                  <line
                    x1={yearToX(focusYear, windowStart, windowEnd)}
                    y1={4}
                    x2={yearToX(focusYear, windowStart, windowEnd)}
                    y2={36}
                    className="bs-dx__cursor"
                  />
                </svg>
              </div>
            ) : null}

            <div className="bs-dx__scrubber-row">
              <span className="bs-dx__bound">{windowStart}</span>
              <input
                aria-label="Scrub focus year across all visualizations"
                className="bs-dx__range"
                type="range"
                min={windowStart}
                max={windowEnd}
                step={1}
                value={focusYear}
                onChange={(e) => {
                  setFocusYear(Number(e.target.value));
                  setPinned(true);
                }}
              />
              <span className="bs-dx__bound">{windowEnd}</span>
              <strong className="bs-dx__focus-badge">{focusYear}</strong>
            </div>
          </div>

          {/* Compact Pinned Year Dossier Footer */}
          <div className="bs-dx__inspector" aria-live="polite">
            <div className="bs-dx__insp-col">
              <h4 className="bs-dx__subhead">Legal &amp; federal context ({focusYear})</h4>
              {nearbyLaws.length > 0 ? (
                <ul className="bs-dx__insp-list">
                  {nearbyLaws.slice(0, 3).map((law) => (
                    <li key={law.slug}>
                      <strong>{law.effectiveYear}:</strong>{' '}
                      <Link href={`/law/${law.slug}`} className="bs-dx__law-link">
                        {law.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="bs-dx__muted">
                  No federal milestone in our catalog within 5 years of {focusYear}.
                </p>
              )}
            </div>

            <div className="bs-dx__insp-col">
              <h4 className="bs-dx__subhead">Presidency in office ({focusYear})</h4>
              {sittingPresidents.length > 0 ? (
                <p className="bs-dx__sitting">
                  {sittingPresidents.map((p, idx) => (
                    <React.Fragment key={p.slug}>
                      {idx > 0 ? ', ' : ''}
                      <Link href={p.href} className="bs-dx__law-link">
                        {p.name}
                      </Link>{' '}
                      ({p.eraLabel})
                    </React.Fragment>
                  ))}
                </p>
              ) : (
                <p className="bs-dx__muted">Outside documented presidential term range.</p>
              )}
              <p className="bs-dx__p02-tiny">
                Overlapping dates mark contemporaneous federal context, not single-office causation.
              </p>
            </div>

            <div className="bs-dx__insp-col bs-dx__insp-links">
              <h4 className="bs-dx__subhead">Connected surfaces</h4>
              <Link href="/records">Browse archive records</Link>
              <Link href="/law">Open Law &amp; Rights</Link>
              <Link href="/lives">Open Lives across decades</Link>
              <Link href="/sources#data-agencies">Inspect agency sources</Link>
            </div>
          </div>
        </div>
      ) : null}

      <div className="bs-dx__ledger-bridge">
        <span className="bs-kicker bs-kicker--light">
          Reference Ledger · {figureCount ?? model.tracks.length} Published Reference Figures
        </span>
        <span className="bs-dx__muted">
          Every figure below includes its Plain view, downloadable CSV numbers table, source
          citation, and methodological limits.
        </span>
      </div>
    </section>
  );
}

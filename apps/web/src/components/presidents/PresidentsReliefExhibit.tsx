'use client';

/**
 * Interactive Blender Architectural Relief Exhibit for `/presidents`.
 *
 * Renders a 36-frame orthographic scroll-scrubbed relief sequence + detached modern
 * fiscal plate in both Light (Archival Parchment) and Dark (Obsidian) themes, with
 * exact 3D-to-2D projected leader-line labels, 12-track plan labels, and a live
 * 45-president hover inspector bar that opens the slide-over Evidence Inspector Drawer.
 */
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { PRESIDENTS_RELIEF_MEDIA } from '../../lib/exhibit-media';

void React;

type ReliefPresidentMeta = {
  readonly slug: string;
  readonly short: string;
  readonly year: string;
  readonly era: string;
  readonly enslavementFlag: string;
  readonly structuralNet: number;
  readonly structuralAdv: number;
  readonly structuralHarm: number;
  readonly documentedCount: number;
  readonly eraApplicableCount: number;
};

type FramePresidentPt = {
  readonly top: readonly [number, number];
  readonly mid: readonly [number, number];
  readonly bot: readonly [number, number];
};

type FrameData = {
  readonly presidents: readonly FramePresidentPt[];
  readonly tracks: readonly { readonly label: string; readonly xy: readonly [number, number] }[];
};

type FiscalPin = {
  readonly slug: string;
  readonly label: string;
  readonly span: string;
  readonly annualizedNcsesRealUsd: number;
  readonly annualizedEdBaselineRealUsd: number | null;
  readonly isolatedEmergencyRealUsd: number;
  readonly isolatedDebtDischargeRealUsd: number;
  readonly base: readonly [number, number];
  readonly ncsesTop: readonly [number, number];
  readonly emTop: readonly [number, number] | null;
  readonly debtTop: readonly [number, number] | null;
};

type CoordsPayload = {
  readonly presidents: readonly ReliefPresidentMeta[];
  readonly frames: readonly FrameData[];
  readonly fiscal: readonly FiscalPin[];
};

type LandmarkSpec = {
  readonly slug: string;
  readonly side: 'top' | 'bot';
  readonly dy: number;
};

const TOTAL_FRAMES = 36;

const CAPTIONS = [
  '01 · Wide Establishing Elevation: 45 Presidencies (1789 to Present)',
  '02 · The Durability Cut: Constitutional Monoliths vs. Executive Plates (1965 to Present)',
  '03 · Top-Down Plan View: All 12 Policy Tracks Across 237 Years',
  '04 · Modern Fiscal Detach: Recurring Baselines vs. Isolated Emergency Relief (FY 2024 USD)',
] as const;

const CH1_LANDMARKS: readonly LandmarkSpec[] = [
  { slug: 'george-washington', side: 'top', dy: -0.11 },
  { slug: 'andrew-jackson', side: 'bot', dy: 0.08 },
  { slug: 'abraham-lincoln', side: 'top', dy: -0.09 },
  { slug: 'andrew-johnson', side: 'bot', dy: 0.17 },
  { slug: 'ulysses-s-grant', side: 'top', dy: -0.17 },
  { slug: 'rutherford-b-hayes', side: 'bot', dy: 0.07 },
  { slug: 'franklin-d-roosevelt', side: 'top', dy: -0.09 },
  { slug: 'lyndon-b-johnson', side: 'top', dy: -0.17 },
  { slug: 'barack-obama', side: 'top', dy: -0.08 },
  { slug: 'donald-trump', side: 'bot', dy: 0.08 },
];

const CH2_LANDMARKS: readonly LandmarkSpec[] = [
  { slug: 'lyndon-b-johnson', side: 'top', dy: -0.09 },
  { slug: 'richard-nixon', side: 'bot', dy: 0.09 },
  { slug: 'ronald-reagan', side: 'bot', dy: 0.17 },
  { slug: 'bill-clinton', side: 'top', dy: -0.24 },
  { slug: 'barack-obama', side: 'top', dy: -0.06 },
  { slug: 'joe-biden', side: 'top', dy: -0.15 },
  { slug: 'donald-trump', side: 'bot', dy: 0.09 },
];

const CH3_LANDMARKS: readonly LandmarkSpec[] = [
  { slug: 'george-washington', side: 'top', dy: -0.22 },
  { slug: 'abraham-lincoln', side: 'top', dy: -0.22 },
  { slug: 'rutherford-b-hayes', side: 'bot', dy: 0.22 },
  { slug: 'franklin-d-roosevelt', side: 'top', dy: -0.22 },
  { slug: 'lyndon-b-johnson', side: 'bot', dy: 0.22 },
  { slug: 'barack-obama', side: 'top', dy: -0.22 },
  { slug: 'donald-trump', side: 'bot', dy: 0.22 },
];

const FISCAL_SLOT_X = [0.15, 0.38, 0.62, 0.85] as const;

function fmtSigned(n: number): string {
  return n > 0 ? `+${n}` : `${n}`;
}

function fmtUsd(usd: number): string {
  if (usd >= 1e9) return `$${(usd / 1e9).toFixed(2)}B`;
  return `$${(usd / 1e6).toFixed(1)}M`;
}

function readTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light';
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

export function PresidentsReliefExhibit({
  onInspect,
}: {
  readonly onInspect: (slug: string) => void;
}) {
  const scrollyRef = useRef<HTMLDivElement | null>(null);
  const aspectRef = useRef<HTMLDivElement | null>(null);

  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [coords, setCoords] = useState<CoordsPayload | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [isFiscal, setIsFiscal] = useState(false);
  const [activeChapter, setActiveChapter] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  // Watch data-theme attribute so light/dark toggle swaps Blender frames immediately
  useEffect(() => {
    setTheme(readTheme());
    const observer = new MutationObserver(() => {
      setTheme(readTheme());
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, []);

  // Load 3D->2D projected coordinates
  useEffect(() => {
    let active = true;
    fetch(`${PRESIDENTS_RELIEF_MEDIA}/coords.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: CoordsPayload | null) => {
        if (active && data) setCoords(data);
      })
      .catch(() => {
        // Non-fatal: relief images still render even if coords fail
      });
    return () => {
      active = false;
    };
  }, []);

  // Preload active theme WebP frames for smooth zero-flicker scrubbing
  useEffect(() => {
    if (typeof window === 'undefined') return;
    for (let i = 1; i <= TOTAL_FRAMES; i++) {
      const img = new window.Image();
      img.src = `${PRESIDENTS_RELIEF_MEDIA}/${theme}-${String(i).padStart(2, '0')}.webp`;
    }
    const fiscal = new window.Image();
    fiscal.src = `${PRESIDENTS_RELIEF_MEDIA}/${theme}-fiscal.webp`;
  }, [theme]);

  // Scroll-driven frame scrubbing
  useEffect(() => {
    function handleScroll() {
      const el = scrollyRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      const progress = Math.min(1, Math.max(0, -rect.top / scrollable));
      setProgressPct(Math.round(progress * 100));

      if (progress >= 0.78) {
        setIsFiscal(true);
        setActiveChapter(3);
      } else {
        setIsFiscal(false);
        const norm = progress / 0.78;
        const idx = Math.min(TOTAL_FRAMES - 1, Math.max(0, Math.round(norm * (TOTAL_FRAMES - 1))));
        setFrameIdx(idx);
        setActiveChapter(idx < 12 ? 0 : idx < 24 ? 1 : 2);
      }
    }

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
    };
  }, []);

  const currentFrameData = coords?.frames[frameIdx];
  const hoveredPresident =
    hoveredIdx !== null && coords ? (coords.presidents[hoveredIdx] ?? null) : null;

  const landmarks = frameIdx < 12 ? CH1_LANDMARKS : frameIdx < 25 ? CH2_LANDMARKS : CH3_LANDMARKS;

  const frameSrc = `${PRESIDENTS_RELIEF_MEDIA}/${theme}-${String(frameIdx + 1).padStart(2, '0')}.webp`;
  const fiscalSrc = `${PRESIDENTS_RELIEF_MEDIA}/${theme}-fiscal.webp`;

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!coords || isFiscal || !currentFrameData || !aspectRef.current) return;
    const rect = aspectRef.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    let bestIdx = -1;
    let bestDist = 0.04;
    for (let i = 0; i < currentFrameData.presidents.length; i++) {
      const px = currentFrameData.presidents[i]!.mid[0];
      const d = Math.abs(px - nx);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx !== -1 && bestIdx !== hoveredIdx) {
      setHoveredIdx(bestIdx);
    }
  }

  function handleStageClick() {
    if (hoveredPresident && !isFiscal) {
      onInspect(hoveredPresident.slug);
    }
  }

  return (
    <section className="bs-relief" aria-labelledby="pres-relief-heading">
      <header className="bs-relief__intro">
        <p className="bs-kicker bs-kicker--light">
          Architectural Relief · 45 Presidencies x 12 Policy Domains (1789 to Present)
        </p>
        <h2 id="pres-relief-heading" className="bs-relief__title">
          237 years of executive power in physical relief
        </h2>
        <p className="bs-relief__lead">
          Scroll to glide the orthographic camera across all 45 presidencies. Height above the datum
          encodes advances, depth below encodes harms, block solidity encodes legal durability, and
          the front foundation plinth marks enslavers outside score arithmetic. Hover or click any
          column to inspect that president&apos;s evidence drawer.
        </p>

        <div className="bs-relief__legend">
          <div className="bs-relief__legend-item">
            <span className="bs-relief__swatch bs-relief__swatch--forest" aria-hidden="true" />
            <div>
              <strong>Height Above = Advances</strong>
              <span>Documented constitutional, statutory, and executive gains.</span>
            </div>
          </div>
          <div className="bs-relief__legend-item">
            <span className="bs-relief__swatch bs-relief__swatch--mahogany" aria-hidden="true" />
            <div>
              <strong>Depth Below = Harms</strong>
              <span>Documented reversals and harms, never cancelled into one flat bar.</span>
            </div>
          </div>
          <div className="bs-relief__legend-item">
            <span className="bs-relief__swatch bs-relief__swatch--copper" aria-hidden="true" />
            <div>
              <strong>Width &amp; Copper Cap = Durability</strong>
              <span>
                Full-depth stone = Constitutional (2.0x); thin copper cap = Executive (0.75x).
              </span>
            </div>
          </div>
          <div className="bs-relief__legend-item">
            <span className="bs-relief__swatch bs-relief__swatch--obsidian" aria-hidden="true" />
            <div>
              <strong>Front Plinth = Enslavement Standing</strong>
              <span>
                Continuous dark foundation beneath 1789 to 1860, outside score arithmetic.
              </span>
            </div>
          </div>
        </div>
      </header>

      <div className="bs-relief__scrolly" ref={scrollyRef}>
        <div className="bs-relief__rail">
          <article className={`bs-relief__chapter ${activeChapter === 0 ? 'is-active' : ''}`}>
            <p className="bs-relief__tag">01 · Establishing Elevation (1789 to Present)</p>
            <h3>The asymmetric rhythm of 45 presidencies</h3>
            <p>
              Read left to right from Washington (1789) to the present, the 237-year silhouette
              breaks into five bands separated by copper era lines: 72 years of founding exclusion
              anchored by the dark enslavement plinth, Lincoln and Grant&apos;s Reconstruction peaks
              flanking Andrew Johnson&apos;s deep harm cuts, a 55-year Jim Crow trough, and the
              modern era.
            </p>
            <div className="bs-relief__links">
              <button type="button" onClick={() => onInspect('george-washington')}>
                Washington (-81)
              </button>
              <button type="button" onClick={() => onInspect('abraham-lincoln')}>
                Lincoln (+57)
              </button>
              <button type="button" onClick={() => onInspect('andrew-johnson')}>
                A. Johnson (-68)
              </button>
              <button type="button" onClick={() => onInspect('ulysses-s-grant')}>
                Grant (+55)
              </button>
            </div>
          </article>

          <article className={`bs-relief__chapter ${activeChapter === 1 ? 'is-active' : ''}`}>
            <p className="bs-relief__tag">02 · The Durability Cut (1965 to Present)</p>
            <h3>Bedrock statutes vs. reversible executive plates</h3>
            <p>
              Zooming into the modern era connects the physical geometry directly to legal
              durability. Lyndon B. Johnson&apos;s 1964 Civil Rights Act, 1965 Voting Rights Act,
              and 1968 Fair Housing Act stand as wide, deep stone monoliths that endure across
              succeeding administrations.
            </p>
            <p>
              By contrast, executive orders under Obama, Trump, and Biden appear as narrow,
              copper-capped plates, signed on Day One and frequently lifted four years later.
            </p>
            <div className="bs-relief__links">
              <button type="button" onClick={() => onInspect('lyndon-b-johnson')}>
                LBJ (+99)
              </button>
              <button type="button" onClick={() => onInspect('ronald-reagan')}>
                Reagan (-23)
              </button>
              <button type="button" onClick={() => onInspect('barack-obama')}>
                Obama (+53)
              </button>
              <button type="button" onClick={() => onInspect('donald-trump')}>
                Trump (-26)
              </button>
              <button type="button" onClick={() => onInspect('joe-biden')}>
                Biden (+46)
              </button>
            </div>
          </article>

          <article className={`bs-relief__chapter ${activeChapter === 2 ? 'is-active' : ''}`}>
            <p className="bs-relief__tag">03 · Top-Down Plan View (12 Policy Tracks)</p>
            <h3>Where gains concentrate and reversals recur</h3>
            <p>
              Pivoting overhead reveals all 12 policy domains as labeled parallel tracks running
              from 1789 to the present, from Freedom and Voting at the front edge through Courts,
              Housing, Education, Funding, and Health toward the rear.
            </p>
            <p>
              Both forest advances and flush mahogany harm inlays are visible together: gains
              cluster densely in Voting, Civil Rights, and Education, while Courts, Justice, and
              Housing show recurring reversals across centuries.
            </p>
          </article>

          <article className={`bs-relief__chapter ${activeChapter === 3 ? 'is-active' : ''}`}>
            <p className="bs-relief__tag">04 · Modern Fiscal Detach (1965 to Present)</p>
            <h3>Recurring HBCU baselines vs. one-time emergency towers</h3>
            <p>
              Financial allocations sit on a physically detached modern plinth so dollar totals
              never distort constitutional scores and pre-1965 eras are never plotted as $0.
            </p>
            <p>
              Front plinth (matte forest): recurring annualized Multi-Agency S&amp;E (NSF/NCSES) and
              ED Title III baselines in Constant FY 2024 USD. Rear air-gapped ledge (matte copper):
              one-time CARES HEERF I ($660.8M), ARP HEERF III ($3.08B), and the $1.82B Capital
              Financing debt discharge enacted Dec. 2020 and executed in 2021.
            </p>
            <div className="bs-relief__links">
              <Link href="/presidents/joe-biden#fiscal-ledger" prefetch={false}>
                Biden Fiscal Ledger
              </Link>
              <Link href="/presidents/donald-trump#fiscal-ledger" prefetch={false}>
                Trump Fiscal Ledger
              </Link>
              <Link href="/presidents/george-washington#fiscal-ledger" prefetch={false}>
                Pre-Emancipation Regime
              </Link>
            </div>
          </article>
        </div>

        <div className="bs-relief__stage">
          <div className="bs-relief__viewport">
            <div
              className="bs-relief__aspect"
              ref={aspectRef}
              onMouseMove={handleMouseMove}
              onClick={handleStageClick}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- static immutable exhibit WebP */}
              <img
                src={frameSrc}
                alt="Orthographic architectural relief of 45 U.S. presidencies"
                className="bs-relief__img"
              />
              {/* eslint-disable-next-line @next/next/no-img-element -- static immutable exhibit WebP */}
              <img
                src={fiscalSrc}
                alt="Detached modern HBCU fiscal relief separating recurring baselines from one-time emergency relief"
                className={`bs-relief__img bs-relief__img--fiscal ${isFiscal ? 'is-visible' : ''}`}
              />

              {/* Exact 3D->2D SVG leader lines & hover crosshair */}
              <svg
                className="bs-relief__svg"
                viewBox="0 0 1000 562.5"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {coords && isFiscal
                  ? coords.fiscal.map((pin, idx) => {
                      const [bx, by] = pin.base;
                      const sx = FISCAL_SLOT_X[idx] ?? bx;
                      return (
                        <g key={pin.slug}>
                          <line
                            x1={bx * 1000}
                            y1={by * 562.5}
                            x2={sx * 1000}
                            y2={0.855 * 562.5}
                            stroke="currentColor"
                            strokeOpacity="0.34"
                            strokeWidth="1.25"
                          />
                          <circle
                            cx={bx * 1000}
                            cy={by * 562.5}
                            r="3"
                            fill="currentColor"
                            fillOpacity="0.45"
                          />
                          {pin.emTop ? (
                            <>
                              <line
                                x1={pin.emTop[0] * 1000}
                                y1={pin.emTop[1] * 562.5}
                                x2={Math.max(0.14, pin.emTop[0] - 0.08) * 1000}
                                y2={Math.max(0.08, pin.emTop[1] - 0.07) * 562.5}
                                stroke="var(--bs-copper-ink)"
                                strokeWidth="1.25"
                              />
                              <circle
                                cx={pin.emTop[0] * 1000}
                                cy={pin.emTop[1] * 562.5}
                                r="3"
                                fill="var(--bs-copper-ink)"
                              />
                            </>
                          ) : null}
                          {pin.debtTop ? (
                            <>
                              <line
                                x1={pin.debtTop[0] * 1000}
                                y1={pin.debtTop[1] * 562.5}
                                x2={Math.min(0.87, pin.debtTop[0] + 0.12) * 1000}
                                y2={Math.max(0.14, pin.debtTop[1] - 0.05) * 562.5}
                                stroke="var(--bs-copper-ink)"
                                strokeWidth="1.25"
                              />
                              <circle
                                cx={pin.debtTop[0] * 1000}
                                cy={pin.debtTop[1] * 562.5}
                                r="3"
                                fill="var(--bs-copper-ink)"
                              />
                            </>
                          ) : null}
                        </g>
                      );
                    })
                  : null}

                {coords && !isFiscal && currentFrameData
                  ? landmarks.map((lm) => {
                      const idx = coords.presidents.findIndex((p) => p.slug === lm.slug);
                      if (idx < 0) return null;
                      const pt = currentFrameData.presidents[idx]!;
                      const anchor = lm.side === 'top' ? pt.top : pt.bot;
                      if (anchor[0] < 0.02 || anchor[0] > 0.98) return null;
                      const lx = Math.min(0.91, Math.max(0.09, anchor[0]));
                      const ly = Math.min(0.94, Math.max(0.07, anchor[1] + lm.dy));
                      return (
                        <g key={lm.slug}>
                          <line
                            x1={anchor[0] * 1000}
                            y1={anchor[1] * 562.5}
                            x2={lx * 1000}
                            y2={ly * 562.5}
                            stroke="currentColor"
                            strokeOpacity="0.34"
                            strokeWidth="1.25"
                          />
                          <circle
                            cx={anchor[0] * 1000}
                            cy={anchor[1] * 562.5}
                            r="3"
                            fill="currentColor"
                            fillOpacity="0.45"
                          />
                        </g>
                      );
                    })
                  : null}

                {coords &&
                !isFiscal &&
                hoveredIdx !== null &&
                currentFrameData?.presidents[hoveredIdx] ? (
                  <g>
                    <line
                      x1={currentFrameData.presidents[hoveredIdx]!.mid[0] * 1000}
                      y1="28"
                      x2={currentFrameData.presidents[hoveredIdx]!.mid[0] * 1000}
                      y2="534"
                      stroke="var(--bs-copper-ink)"
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                    />
                    <circle
                      cx={currentFrameData.presidents[hoveredIdx]!.mid[0] * 1000}
                      cy={currentFrameData.presidents[hoveredIdx]!.mid[1] * 562.5}
                      r="5"
                      fill="var(--bs-copper-ink)"
                    />
                  </g>
                ) : null}
              </svg>

              {/* HTML Tracked Labels */}
              <div className="bs-relief__labels">
                {coords && isFiscal
                  ? coords.fiscal.map((pin, idx) => {
                      const sx = FISCAL_SLOT_X[idx] ?? pin.base[0];
                      const edStr = pin.annualizedEdBaselineRealUsd
                        ? ` · T-III ${fmtUsd(pin.annualizedEdBaselineRealUsd)}/yr`
                        : '';
                      return (
                        <React.Fragment key={pin.slug}>
                          <Link
                            href={`/presidents/${pin.slug}#fiscal-ledger`}
                            prefetch={false}
                            className="bs-relief__pin bs-relief__pin--fiscal-base"
                            style={{ left: `${(sx * 100).toFixed(2)}%`, top: '90%' }}
                          >
                            <span>{pin.label}</span>
                            <span className="bs-relief__pin-yr">
                              S&amp;E {fmtUsd(pin.annualizedNcsesRealUsd)}/yr{edStr}
                            </span>
                          </Link>

                          {pin.emTop ? (
                            <Link
                              href={`/presidents/${pin.slug}#fiscal-ledger`}
                              prefetch={false}
                              className="bs-relief__pin bs-relief__pin--tower"
                              style={{
                                left: `${(Math.max(0.14, pin.emTop[0] - 0.08) * 100).toFixed(2)}%`,
                                top: `${(Math.max(0.08, pin.emTop[1] - 0.07) * 100).toFixed(2)}%`,
                              }}
                            >
                              <span>
                                {pin.slug === 'donald-trump' ? 'CARES HEERF I' : 'ARP HEERF III'}
                              </span>
                              <span className="bs-relief__pin-score bs-relief__pin-score--copper">
                                {fmtUsd(pin.isolatedEmergencyRealUsd)}
                              </span>
                            </Link>
                          ) : null}

                          {pin.debtTop ? (
                            <Link
                              href={`/presidents/${pin.slug}#fiscal-ledger`}
                              prefetch={false}
                              className="bs-relief__pin bs-relief__pin--tower"
                              style={{
                                left: `${(Math.min(0.87, pin.debtTop[0] + 0.12) * 100).toFixed(2)}%`,
                                top: `${(Math.max(0.14, pin.debtTop[1] - 0.05) * 100).toFixed(2)}%`,
                              }}
                            >
                              <span>Debt Discharge</span>
                              <span className="bs-relief__pin-score bs-relief__pin-score--copper">
                                {fmtUsd(pin.isolatedDebtDischargeRealUsd)}
                              </span>
                            </Link>
                          ) : null}
                        </React.Fragment>
                      );
                    })
                  : null}

                {coords && !isFiscal && currentFrameData
                  ? landmarks.map((lm) => {
                      const idx = coords.presidents.findIndex((p) => p.slug === lm.slug);
                      if (idx < 0) return null;
                      const p = coords.presidents[idx]!;
                      const pt = currentFrameData.presidents[idx]!;
                      const anchor = lm.side === 'top' ? pt.top : pt.bot;
                      if (anchor[0] < 0.02 || anchor[0] > 0.98) return null;
                      const lx = Math.min(0.91, Math.max(0.09, anchor[0]));
                      const ly = Math.min(0.94, Math.max(0.07, anchor[1] + lm.dy));
                      return (
                        <button
                          key={lm.slug}
                          type="button"
                          className={`bs-relief__pin ${hoveredIdx === idx ? 'is-hovered' : ''}`}
                          style={{
                            left: `${(lx * 100).toFixed(2)}%`,
                            top: `${(ly * 100).toFixed(2)}%`,
                          }}
                          onMouseEnter={() => setHoveredIdx(idx)}
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspect(p.slug);
                          }}
                        >
                          <span>{p.short}</span>
                          <span className="bs-relief__pin-yr">{p.year}</span>
                          <span
                            className={`bs-relief__pin-score ${
                              p.structuralNet >= 0
                                ? 'bs-relief__pin-score--adv'
                                : 'bs-relief__pin-score--harm'
                            }`}
                          >
                            {fmtSigned(p.structuralNet)}
                          </span>
                        </button>
                      );
                    })
                  : null}

                {coords && !isFiscal && currentFrameData?.tracks
                  ? currentFrameData.tracks.map((tr) => (
                      <span
                        key={tr.label}
                        className="bs-relief__track-label"
                        style={{ left: '6px', top: `${(tr.xy[1] * 100).toFixed(2)}%` }}
                      >
                        {tr.label}
                      </span>
                    ))
                  : null}
              </div>
            </div>
          </div>

          <div className="bs-relief__inspector">
            <div className="bs-relief__inspector-info">
              {hoveredPresident ? (
                <>
                  <strong className="bs-relief__inspector-name">
                    {hoveredPresident.short} ({hoveredPresident.year})
                  </strong>
                  <span
                    className={`bs-relief__pill ${
                      hoveredPresident.structuralNet >= 0
                        ? 'bs-relief__pill--adv'
                        : 'bs-relief__pill--harm'
                    }`}
                  >
                    Structural {fmtSigned(hoveredPresident.structuralNet)}
                  </span>
                  <span className="bs-relief__inspector-meta">
                    +{hoveredPresident.structuralAdv} adv / -{hoveredPresident.structuralHarm} harm
                    {' · '}
                    {hoveredPresident.documentedCount} of {hoveredPresident.eraApplicableCount}{' '}
                    areas
                    {hoveredPresident.enslavementFlag === 'enslaved_in_office'
                      ? ' · Enslaved people in office'
                      : hoveredPresident.enslavementFlag === 'enslaved_before_office'
                        ? ' · Enslaved people prior to office'
                        : ''}
                  </span>
                </>
              ) : (
                <>
                  <strong className="bs-relief__inspector-name">
                    Hover any column on the relief
                  </strong>
                  <span className="bs-relief__inspector-meta">
                    45 U.S. presidencies (1789 to present) · Click any column or label to open the
                    evidence drawer
                  </span>
                </>
              )}
            </div>

            {hoveredPresident ? (
              <div className="bs-relief__inspector-actions">
                <button
                  type="button"
                  className="bs-relief__inspector-btn"
                  onClick={() => onInspect(hoveredPresident.slug)}
                >
                  Inspect evidence
                </button>
                <Link
                  href={`/presidents/${hoveredPresident.slug}`}
                  prefetch={false}
                  className="bs-relief__inspector-link"
                >
                  Full record &rarr;
                </Link>
              </div>
            ) : null}
          </div>

          <div className="bs-relief__caption-bar">
            <span className="bs-relief__caption-text">{CAPTIONS[activeChapter]}</span>
            <div className="bs-relief__progress">
              <div className="bs-relief__bar" aria-hidden="true">
                <div className="bs-relief__bar-fill" style={{ width: `${progressPct}%` }} />
              </div>
              <span>
                {isFiscal
                  ? 'Plate 04 · Fiscal'
                  : `Frame ${String(frameIdx + 1).padStart(2, '0')} / ${TOTAL_FRAMES}`}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Mature, flat-matte architectural skeleton loading states for BlackStory public routes.
 *
 * Mirrors each route's exact Obsidian -> Archive Paper visual register and grid geometry
 * to eliminate layout shift and weak "Loading..." text screens while respecting brand
 * matte discipline (no gradients, no shimmer sweeps) and `prefers-reduced-motion`.
 */
import React from 'react';

void React;

function Bar({
  w,
  h = 14,
  tone = 'paper',
  radius = 6,
  className = '',
}: {
  readonly w: string;
  readonly h?: number;
  readonly tone?: 'obsidian' | 'paper' | 'copper';
  readonly radius?: number;
  readonly className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`bs-skel bs-skel--${tone} ${className}`.trim()}
      style={{ width: w, height: h, borderRadius: radius }}
    />
  );
}

function OpenerSkeleton({
  kicker,
  title,
  statusLabel,
  showPortrait = false,
}: {
  readonly kicker: string;
  readonly title?: string;
  readonly statusLabel: string;
  readonly showPortrait?: boolean;
}) {
  return (
    <header className="bs-opener">
      <div className="bs-opener__inner">
        <span className="ds-visually-hidden" role="status" aria-live="polite">
          {statusLabel}
        </span>
        <div className={showPortrait ? 'bs-skel-opener-split' : undefined}>
          <div className="bs-skel-stack">
            <p className="bs-kicker">{kicker}</p>
            {title ? (
              <h1 className="bs-opener__title">{title}</h1>
            ) : (
              <Bar w="min(520px, 85%)" h={46} tone="obsidian" radius={8} />
            )}
            <div className="bs-skel-stack bs-skel-stack--tight" style={{ marginTop: 12 }}>
              <Bar w="min(620px, 96%)" h={16} tone="obsidian" />
              <Bar w="min(480px, 78%)" h={16} tone="obsidian" />
            </div>
            <div className="bs-skel-row" style={{ marginTop: 14 }}>
              <Bar w="110px" h={13} tone="copper" />
              <Bar w="135px" h={13} tone="obsidian" />
              <Bar w="120px" h={13} tone="obsidian" />
            </div>
          </div>
          {showPortrait ? (
            <span
              aria-hidden="true"
              className="bs-skel bs-skel--obsidian bs-skel-opener-portrait"
            />
          ) : null}
        </div>
      </div>
    </header>
  );
}

export function StoriesIndexSkeleton() {
  return (
    <main id="main" className="bs-surface bs-surface--obsidian" aria-busy="true">
      <OpenerSkeleton
        kicker="Reading · Stories & Chapters"
        title="Stories"
        statusLabel="Loading stories"
      />
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__bar">
          <Bar w="140px" h={12} />
          <Bar w="110px" h={12} />
        </div>
        <div className="bs-folio__layout bs-folio__layout--wide">
          <div className="bs-skel-stories-grid" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="bs-skel-card">
                <span className="bs-skel bs-skel--paper bs-skel-card__media" />
                <div className="bs-skel-card__body">
                  <Bar w="96px" h={11} />
                  <Bar w="84%" h={22} />
                  <Bar w="96%" h={14} />
                  <Bar w="78%" h={14} />
                </div>
              </div>
            ))}
          </div>

          <div className="bs-skel-ledger" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="bs-skel-ledger__row">
                <Bar w="72px" h={12} />
                <div className="bs-skel-stack bs-skel-stack--tight" style={{ flex: 1 }}>
                  <Bar w="56%" h={18} />
                  <Bar w="82%" h={13} />
                </div>
                <Bar w="84px" h={12} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

export function PresidentsIndexSkeleton() {
  return (
    <main id="main" className="bs-surface bs-surface--obsidian" aria-busy="true">
      <OpenerSkeleton
        kicker="Presidential Archive · Most Recent to Oldest"
        title="Presidents"
        statusLabel="Loading presidential records"
      />
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__bar">
          <Bar w="168px" h={12} />
          <Bar w="132px" h={12} />
        </div>
        <div className="bs-folio__layout bs-folio__layout--wide">
          <div className="bs-pres-shell" aria-hidden="true">
            {/* Scoring explainer skeleton */}
            <div className="bs-skel-panel">
              <div className="bs-skel-row bs-skel-row--between">
                <Bar w="240px" h={22} />
                <Bar w="190px" h={26} radius={999} />
              </div>
              <Bar w="88%" h={14} />
              <Bar w="72%" h={14} />
              <div className="bs-skel-row">
                {[0, 1, 2, 3, 4].map((i) => (
                  <Bar key={i} w="112px" h={28} radius={999} />
                ))}
              </div>
            </div>

            {/* Controls bar skeleton */}
            <div className="bs-skel-row">
              <Bar w="148px" h={44} radius={8} />
              <Bar w="200px" h={44} radius={8} />
              <Bar w="min(320px, 100%)" h={44} radius={8} />
            </div>

            {/* 2-column presidential card skeletons */}
            <div className="bs-pres-grid">
              {[0, 1, 2, 3].map((i) => (
                <div key={i} className="bs-skel-pres-card">
                  <div
                    className="bs-skel-row bs-skel-row--between"
                    style={{ alignItems: 'flex-start' }}
                  >
                    <div className="bs-skel-row" style={{ alignItems: 'flex-start', flex: 1 }}>
                      <span className="bs-skel bs-skel--paper bs-skel-portrait" />
                      <div className="bs-skel-stack bs-skel-stack--tight" style={{ flex: 1 }}>
                        <Bar w="140px" h={12} />
                        <Bar w="190px" h={24} />
                        <Bar w="165px" h={12} />
                      </div>
                    </div>
                    <Bar w="110px" h={74} radius={8} />
                  </div>
                  <div className="bs-skel-stack bs-skel-stack--tight">
                    <Bar w="96%" h={14} />
                    <Bar w="84%" h={14} />
                  </div>
                  <div className="bs-pres-matrix">
                    {Array.from({ length: 12 }).map((_, idx) => (
                      <Bar key={idx} w="100%" h={46} radius={7} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export function BooksIndexSkeleton() {
  return (
    <main id="main" className="bs-surface bs-surface--obsidian" aria-busy="true">
      <OpenerSkeleton
        kicker="Archive · Banned & Challenged Books"
        title="Banned books"
        statusLabel="Loading banned books"
      />
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__bar">
          <Bar w="136px" h={12} />
          <Bar w="112px" h={12} />
        </div>
        <div className="bs-folio__layout bs-folio__layout--wide">
          <div className="bs-skel-books-grid" aria-hidden="true">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bs-skel-card">
                <span className="bs-skel bs-skel--paper bs-skel-book-cover" />
                <div className="bs-skel-card__body">
                  <Bar w="82%" h={18} />
                  <Bar w="60%" h={13} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

export function LawIndexSkeleton() {
  return (
    <main id="main" className="bs-surface bs-surface--obsidian" aria-busy="true">
      <OpenerSkeleton
        kicker="Archive · Statutes, Constitutions & Rulings"
        title="Law"
        statusLabel="Loading legal chronology"
      />
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__bar">
          <Bar w="150px" h={12} />
          <Bar w="96px" h={12} />
        </div>
        <div className="bs-folio__layout bs-folio__layout--wide">
          <div className="bs-skel-ledger" aria-hidden="true">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="bs-skel-ledger__row">
                <Bar w="68px" h={24} />
                <div className="bs-skel-stack bs-skel-stack--tight" style={{ flex: 1 }}>
                  <Bar w="62%" h={18} />
                  <Bar w="90%" h={14} />
                  <Bar w="44%" h={12} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

export function StoryDetailSkeleton({ kind = 'story' }: { readonly kind?: 'story' | 'president' }) {
  return (
    <main id="main" className="bs-surface bs-surface--obsidian" aria-busy="true">
      <OpenerSkeleton
        kicker={kind === 'president' ? 'Presidents · On the record' : 'Reading · Story'}
        statusLabel={kind === 'president' ? 'Loading presidential record' : 'Loading story'}
        showPortrait={kind === 'president'}
      />
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__bar">
          <Bar w="140px" h={12} />
          <Bar w="110px" h={12} />
        </div>
        <div className="bs-folio__layout">
          <div className="bs-skel-stack" aria-hidden="true">
            {kind === 'president' ? (
              <div className="bs-skel-panel" style={{ marginBottom: 16 }}>
                <div className="bs-skel-row bs-skel-row--between">
                  <Bar w="220px" h={24} />
                  <Bar w="112px" h={70} radius={8} />
                </div>
                <div className="bs-pres-matrix">
                  {Array.from({ length: 12 }).map((_, idx) => (
                    <Bar key={idx} w="100%" h={48} radius={7} />
                  ))}
                </div>
              </div>
            ) : null}
            <Bar w="42%" h={26} />
            <Bar w="98%" h={16} />
            <Bar w="95%" h={16} />
            <Bar w="91%" h={16} />
            <Bar w="78%" h={16} />
            <Bar w="36%" h={24} className="bs-skel-spacer" />
            <Bar w="97%" h={16} />
            <Bar w="92%" h={16} />
            <Bar w="84%" h={16} />
          </div>
          <aside className="bs-folio__rail" aria-hidden="true">
            <div className="bs-skel-panel">
              <Bar w="110px" h={12} />
              <Bar w="85%" h={14} />
              <Bar w="74%" h={14} />
              <Bar w="90%" h={14} />
              <Bar w="68%" h={14} />
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

export function RecordDetailSkeleton() {
  return (
    <main id="main" className="bs-surface bs-surface--obsidian" aria-busy="true">
      <div className="bs-dossier-obsidian">
        <div className="bs-container">
          <span className="ds-visually-hidden" role="status" aria-live="polite">
            Loading record
          </span>
          <div className="bs-skel-record-bento" aria-hidden="true">
            <div className="bs-skel-stack">
              <Bar w="180px" h={12} tone="copper" />
              <Bar w="min(480px, 90%)" h={44} tone="obsidian" radius={8} />
              <Bar w="min(540px, 95%)" h={16} tone="obsidian" />
              <Bar w="min(420px, 80%)" h={16} tone="obsidian" />
              <div className="bs-skel-row" style={{ marginTop: 18 }}>
                <Bar w="120px" h={52} tone="obsidian" radius={8} />
                <Bar w="120px" h={52} tone="obsidian" radius={8} />
                <Bar w="120px" h={52} tone="obsidian" radius={8} />
              </div>
              <div className="bs-skel-row" style={{ marginTop: 10 }}>
                <Bar w="150px" h={44} tone="copper" radius={8} />
                <Bar w="130px" h={44} tone="obsidian" radius={8} />
              </div>
            </div>
            <span className="bs-skel bs-skel--obsidian bs-skel-record-map" />
          </div>
        </div>
      </div>
      <div className="bs-dissolve" aria-hidden="true" />
      <div className="bs-folio">
        <div className="bs-folio__bar">
          <Bar w="110px" h={12} />
          <Bar w="128px" h={12} />
        </div>
        <div className="bs-folio__layout">
          <div className="bs-skel-stack" aria-hidden="true">
            <Bar w="38%" h={26} />
            <Bar w="96%" h={16} />
            <Bar w="94%" h={16} />
            <Bar w="88%" h={16} />
            <Bar w="70%" h={16} />
          </div>
          <aside className="bs-folio__rail" aria-hidden="true">
            <div className="bs-skel-panel">
              <Bar w="120px" h={12} />
              <Bar w="86%" h={15} />
              <Bar w="72%" h={15} />
              <Bar w="92%" h={15} />
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}

export function NearbyListSkeleton() {
  return (
    <div className="bs-skel-nearby" aria-busy="true">
      <span className="ds-visually-hidden" role="status" aria-live="polite">
        Loading nearby records
      </span>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="bs-skel-nearby__row" aria-hidden="true">
          <Bar w="74%" h={16} tone="obsidian" />
          <Bar w="52%" h={12} tone="obsidian" />
          <Bar w="90%" h={13} tone="obsidian" />
        </div>
      ))}
    </div>
  );
}

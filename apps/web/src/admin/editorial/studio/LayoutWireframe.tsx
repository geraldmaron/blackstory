/**
 * Miniature architectural wireframes for the 7 BlackStory presentation layouts.
 * Drawn strictly with BlackStory CSS material tokens (Obsidian, Archive Paper, Copper, Sand).
 */
import React from 'react';
import type { StoryLayout } from '@repo/schemas/public-stories';

void React;

export function LayoutWireframe({
  layout,
  compact = false,
}: {
  readonly layout: StoryLayout;
  readonly compact?: boolean;
}) {
  return (
    <span
      className={
        compact ? 'ds-layout-wireframe ds-layout-wireframe--compact' : 'ds-layout-wireframe'
      }
      aria-hidden="true"
    >
      <svg viewBox="0 0 120 74" fill="none" xmlns="http://www.w3.org/2000/svg">
        {layout === 'chapter' && (
          <>
            {/* Obsidian opener dissolving into Archive Paper folio + sticky TOC rail */}
            <rect width="120" height="74" rx="4" fill="var(--ds-reg-paper)" />
            <rect width="120" height="30" rx="4" fill="var(--ds-reg-ink)" />
            <rect y="26" width="120" height="4" fill="var(--ds-reg-ink)" />
            <rect x="0" y="0" width="120" height="2.5" fill="var(--ds-reg-copper)" />
            <rect x="10" y="9" width="24" height="2.5" rx="1" fill="var(--ds-reg-sand)" />
            <rect x="10" y="15" width="66" height="4.5" rx="1" fill="var(--ds-reg-paper)" />
            <rect x="10" y="22" width="44" height="2.5" rx="1" fill="var(--ds-fixed-stone)" />
            {/* Sticky left TOC rail */}
            <rect x="10" y="38" width="22" height="2" rx="1" fill="var(--ds-reg-copper)" />
            <rect x="10" y="44" width="18" height="2" rx="1" fill="var(--ds-reg-rule-paper)" />
            <rect x="10" y="50" width="20" height="2" rx="1" fill="var(--ds-reg-rule-paper)" />
            {/* Main folio prose */}
            <rect x="42" y="38" width="66" height="3" rx="1" fill="var(--ds-reg-ink)" />
            <rect x="42" y="45" width="62" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
            <rect x="42" y="51" width="54" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
            <rect x="42" y="58" width="66" height="8" rx="2" fill="var(--ds-reg-paper-warm)" />
          </>
        )}

        {layout === 'article' && (
          <>
            {/* Warm Archive Paper editorial essay masthead + single clean column */}
            <rect width="120" height="74" rx="4" fill="var(--ds-reg-paper)" />
            <rect x="0" y="0" width="120" height="2.5" fill="var(--ds-reg-sand)" />
            <rect x="16" y="10" width="22" height="2.5" rx="1" fill="var(--ds-reg-copper-ink)" />
            <rect x="16" y="16" width="84" height="5" rx="1" fill="var(--ds-reg-ink)" />
            <rect x="16" y="24" width="60" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
            <rect
              x="16"
              y="31"
              width="88"
              height="16"
              rx="2"
              fill="var(--ds-reg-paper-warm)"
              stroke="var(--ds-reg-rule-paper)"
            />
            <rect x="16" y="53" width="82" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
            <rect x="16" y="59" width="74" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
            <rect x="16" y="65" width="62" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
          </>
        )}

        {layout === 'entry' && (
          <>
            {/* Compact split header with right portrait plate */}
            <rect width="120" height="74" rx="4" fill="var(--ds-reg-paper)" />
            <rect x="10" y="10" width="20" height="2.5" rx="1" fill="var(--ds-reg-copper-ink)" />
            <rect x="10" y="16" width="52" height="4.5" rx="1" fill="var(--ds-reg-ink)" />
            <rect x="10" y="24" width="46" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
            <rect x="10" y="30" width="40" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
            <rect x="72" y="10" width="38" height="28" rx="2" fill="var(--ds-reg-ink)" />
            <rect x="76" y="30" width="22" height="2.5" rx="1" fill="var(--ds-reg-sand)" />
            <line x1="10" y1="45" x2="110" y2="45" stroke="var(--ds-reg-rule-paper)" />
            <rect x="10" y="51" width="96" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
            <rect x="10" y="57" width="84" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
            <rect x="10" y="63" width="64" height="2.5" rx="1" fill="var(--ds-reg-copper-ink)" />
          </>
        )}

        {layout === 'visual_essay' && (
          <>
            {/* Centered obsidian visual masthead + multi-up gallery plates */}
            <rect width="120" height="74" rx="4" fill="var(--ds-reg-ink)" />
            <rect x="44" y="9" width="32" height="2.5" rx="1" fill="var(--ds-reg-sand)" />
            <rect x="26" y="15" width="68" height="4.5" rx="1" fill="var(--ds-reg-paper)" />
            <rect
              x="10"
              y="26"
              width="100"
              height="20"
              rx="2"
              fill="var(--ds-reg-ink-elev)"
              stroke="var(--ds-reg-copper-ink)"
            />
            <rect
              x="10"
              y="51"
              width="47"
              height="15"
              rx="2"
              fill="var(--ds-reg-ink-elev)"
              stroke="var(--ds-reg-ink-hover)"
            />
            <rect
              x="63"
              y="51"
              width="47"
              height="15"
              rx="2"
              fill="var(--ds-reg-ink-elev)"
              stroke="var(--ds-reg-ink-hover)"
            />
          </>
        )}

        {layout === 'dossier' && (
          <>
            {/* Structured evidence ledger + classification stat bar */}
            <rect width="120" height="74" rx="4" fill="var(--ds-reg-paper)" />
            <rect x="0" y="0" width="4" height="74" fill="var(--ds-reg-copper)" />
            <rect x="12" y="9" width="28" height="2.5" rx="1" fill="var(--ds-reg-copper-ink)" />
            <rect x="12" y="15" width="76" height="4.5" rx="1" fill="var(--ds-reg-ink)" />
            {/* 3-up evidence classification cells */}
            <rect
              x="12"
              y="25"
              width="30"
              height="14"
              rx="2"
              fill="var(--ds-reg-paper-warm)"
              stroke="var(--ds-reg-rule-paper)"
            />
            <rect
              x="46"
              y="25"
              width="30"
              height="14"
              rx="2"
              fill="var(--ds-reg-paper-warm)"
              stroke="var(--ds-reg-rule-paper)"
            />
            <rect
              x="80"
              y="25"
              width="30"
              height="14"
              rx="2"
              fill="var(--ds-reg-paper-warm)"
              stroke="var(--ds-reg-rule-paper)"
            />
            <rect x="16" y="30" width="16" height="3" rx="1" fill="var(--ds-reg-copper-ink)" />
            <rect x="50" y="30" width="14" height="3" rx="1" fill="var(--ds-reg-ink)" />
            <rect x="84" y="30" width="18" height="3" rx="1" fill="var(--ds-reg-ink)" />
            {/* Structured ledger lines */}
            <rect
              x="12"
              y="46"
              width="98"
              height="8"
              rx="2"
              fill="var(--ds-reg-paper-surface)"
              stroke="var(--ds-reg-rule-paper)"
            />
            <rect
              x="12"
              y="58"
              width="98"
              height="8"
              rx="2"
              fill="var(--ds-reg-paper-surface)"
              stroke="var(--ds-reg-rule-paper)"
            />
          </>
        )}

        {layout === 'timeline' && (
          <>
            {/* Obsidian span header + copper-ruled chronological spine */}
            <rect width="120" height="74" rx="4" fill="var(--ds-reg-paper)" />
            <rect width="120" height="22" rx="4" fill="var(--ds-reg-ink)" />
            <rect y="18" width="120" height="4" fill="var(--ds-reg-ink)" />
            <rect x="12" y="8" width="46" height="4" rx="1" fill="var(--ds-reg-paper)" />
            <rect x="82" y="9" width="26" height="2.5" rx="1" fill="var(--ds-reg-sand)" />
            {/* Vertical copper chronology rail */}
            <line x1="26" y1="28" x2="26" y2="68" stroke="var(--ds-reg-copper)" strokeWidth="2" />
            <circle cx="26" cy="34" r="3.5" fill="var(--ds-reg-copper)" />
            <circle cx="26" cy="49" r="3.5" fill="var(--ds-reg-copper)" />
            <circle cx="26" cy="63" r="3.5" fill="var(--ds-reg-copper)" />
            <rect x="36" y="31" width="68" height="6" rx="1.5" fill="var(--ds-reg-paper-warm)" />
            <rect x="36" y="46" width="58" height="6" rx="1.5" fill="var(--ds-reg-paper-warm)" />
            <rect x="36" y="60" width="64" height="6" rx="1.5" fill="var(--ds-reg-paper-warm)" />
          </>
        )}

        {layout === 'profile' && (
          <>
            {/* Biographic portrait plate + metadata & cited acts */}
            <rect width="120" height="74" rx="4" fill="var(--ds-reg-paper)" />
            <rect x="10" y="10" width="32" height="38" rx="2" fill="var(--ds-reg-ink)" />
            <circle cx="26" cy="24" r="6" fill="var(--ds-reg-sand)" />
            <path
              d="M16 40C18 34 34 34 36 40"
              stroke="var(--ds-reg-copper)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <rect x="50" y="12" width="22" height="2.5" rx="1" fill="var(--ds-reg-copper-ink)" />
            <rect x="50" y="18" width="54" height="5" rx="1" fill="var(--ds-reg-ink)" />
            <rect x="50" y="27" width="44" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
            <rect x="50" y="34" width="26" height="10" rx="2" fill="var(--ds-reg-paper-warm)" />
            <rect x="80" y="34" width="26" height="10" rx="2" fill="var(--ds-reg-paper-warm)" />
            <rect x="10" y="55" width="98" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
            <rect x="10" y="61" width="84" height="2.5" rx="1" fill="var(--ds-reg-muted-stone)" />
          </>
        )}
      </svg>
    </span>
  );
}

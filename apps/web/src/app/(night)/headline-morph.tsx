'use client';

/**
 * The front page's headline tells the name in place: the first word of "History, pinned to
 * place." becomes His story, Her story, Their story, Your story and then BlackStory, once, and
 * holds there (owner, 2026-12-09). The words, their order and their timing are
 * `lib/story/hero-headline-morph.ts`.
 *
 * "History" is set as "His" + "tory" from the first paint, so the first change only opens a gap
 * and lets an "s" in. After that the first word rolls and "story" moves only to make room.
 *
 * The changing word is drawn from attributes (CSS `content`) and the word itself is written once,
 * out of sight: the heading's own text is "History, pinned to place." at every moment, for a
 * crawler, a translator and a reader with no script.
 *
 * The heading's accessible name is the brand line and never changes (page.tsx gives the h1 its
 * label and writes the sequence out for a screen reader). Under reduced motion or "Hold still"
 * the line stays as it is.
 */
import React, { useEffect, useRef, useState } from 'react';
import { HERO_HEADLINE_PHASES } from '../../lib/story/hero-headline-morph';
import { nightStill } from '../../components/night/NightStage';

void React;

const PREFIXES = HERO_HEADLINE_PHASES.filter((phase) => phase.storySplit).map(
  (phase) => phase.prefix,
);
const INITIALS = ['s', 'S'] as const;
const LAST = HERO_HEADLINE_PHASES.length - 1;

const place = (i: number, now: number) => (i === now ? 'on' : i < now ? 'past' : 'next');

export function HeadlineMorph() {
  const [at, setAt] = useState(0);
  /** Each alternative's width in em, so the word's box can ease from one to the next. */
  const [em, setEm] = useState<{
    readonly pre: readonly number[];
    readonly s: readonly number[];
  } | null>(null);
  const rootRef = useRef<HTMLSpanElement | null>(null);

  // Read once the display face is in: a width taken from the fallback face would be wrong.
  useEffect(() => {
    let dead = false;
    void document.fonts.ready.then(() => {
      const root = rootRef.current;
      if (dead || !root) return;
      const size = Number.parseFloat(getComputedStyle(root).fontSize) || 1;
      const read = (slot: string) =>
        [...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"] > span`)].map(
          (el) => el.getBoundingClientRect().width / size,
        );
      setEm({ pre: read('pre'), s: read('s') });
    });
    return () => {
      dead = true;
    };
  }, []);

  useEffect(() => {
    if (!em || at >= LAST) return undefined;
    const phase = HERO_HEADLINE_PHASES[at]!;
    let timer = 0;
    const go = () => {
      // shortcut: "Hold still" is asked again each second, not subscribed to; subscribe if the
      // stage ever publishes it.
      if (nightStill()) timer = window.setTimeout(go, 1000);
      else setAt(at + 1);
    };
    timer = window.setTimeout(go, phase.transitionMs + phase.dwellMs);
    return () => window.clearTimeout(timer);
  }, [at, em]);

  const phase = HERO_HEADLINE_PHASES[at]!;
  // "History" already holds the first prefix: it is "His" + "tory".
  const pre = Math.max(0, at - 1);
  const s = !phase.storySplit ? -1 : INITIALS.indexOf(phase.storyInitial);
  return (
    <span
      className="ds-night-morph"
      ref={rootRef}
      style={{ '--morph-ms': `${phase.transitionMs}ms` } as React.CSSProperties}
    >
      <span className="ds-visually-hidden">{HERO_HEADLINE_PHASES[0]!.subjectLabel},</span>
      <span
        className="ds-night-morph__slot"
        data-slot="pre"
        style={em ? { width: `${em.pre[pre]}em` } : undefined}
      >
        {PREFIXES.map((prefix, i) => (
          <span key={prefix} data-t={prefix} data-at={place(i, pre)} />
        ))}
      </span>
      <span
        className="ds-night-morph__gap"
        {...(phase.storySplit && !phase.wordmark ? { 'data-open': '' } : {})}
      />
      <span
        className="ds-night-morph__slot"
        data-slot="s"
        style={{ width: s < 0 ? 0 : em ? `${em.s[s]}em` : undefined }}
      >
        {INITIALS.map((letter, i) => (
          <span key={letter} data-t={letter} data-at={place(i, s)} />
        ))}
      </span>
      <span data-t="tory," />
    </span>
  );
}

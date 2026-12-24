'use client';

import React, { useRef, useState } from 'react';
import type { SchematicExhibitSpec } from '@repo/public-contracts/schematic-exhibits';
import { ExhibitFrame, Receipt, Segmented } from '@repo/ui';
import { useReducedMotion } from '../../lib/motion/use-reduced-motion';
import { ExhibitFullscreenButton, useExhibitFullscreen } from '../patterns/ExpandableExhibit';
import './schematic-exhibit.css';

void React;

function Steps({
  exhibit,
  mediaBase,
}: {
  readonly exhibit: SchematicExhibitSpec;
  readonly mediaBase: string;
}) {
  return (
    <ol className="bs-schematic-steps">
      {exhibit.steps.map(({ id, title, caption }, index) => (
        <li key={id}>
          <div className="bs-schematic-steps__head">
            <span className="bs-schematic-steps__num">{index + 1}</span>
            <strong className="bs-schematic-steps__title">{title}</strong>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element -- Local compressed Blender plates served at native 16:9 aspect. */}
          <img
            src={`${mediaBase}/${id}.webp`}
            width={960}
            height={540}
            alt={title}
            loading="lazy"
          />
          <p>{caption}</p>
        </li>
      ))}
    </ol>
  );
}

/**
 * Reusable present-day Blender schematic exhibit, kept separate from primary photographs and
 * claim receipts. Supports static multi-step sequences or animation + steps toggle.
 */
export function SchematicExhibit({
  exhibit,
  mediaBase,
  videoSrc,
}: {
  readonly exhibit: SchematicExhibitSpec;
  readonly mediaBase: string;
  readonly videoSrc?: string | undefined;
}) {
  const reduced = useReducedMotion();
  const hasVideo = Boolean(videoSrc);
  const [mode, setMode] = useState<'animation' | 'steps'>(hasVideo ? 'animation' : 'steps');
  const [failed, setFailed] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { expanded, toggle, triggerRef } = useExhibitFullscreen(rootRef);
  const showStepsOnly = !hasVideo || reduced || failed;
  const descId = `${exhibit.id}-description`;

  return (
    <div
      ref={rootRef}
      className={expanded ? 'bs-schematic bs-schematic--fullscreen' : 'bs-schematic'}
      role={expanded ? 'dialog' : undefined}
      aria-modal={expanded ? true : undefined}
      aria-label={expanded ? `${exhibit.title} fullscreen view` : undefined}
    >
      {expanded ? (
        <div className="ds-expandable-modal__bar bs-schematic__fs-bar">
          <span className="ds-expandable-modal__title">{exhibit.title}</span>
          <ExhibitFullscreenButton
            expanded
            onClick={toggle}
            label={`Exit fullscreen for ${exhibit.title}`}
          />
        </div>
      ) : null}
      <div className="bs-schematic__inner">
        <div className="bs-prose">
          <p id={descId}>{exhibit.description}</p>
        </div>
        {failed ? <p role="status">Playback unavailable. Showing the steps.</p> : null}
        <div className="bs-schematic__controls">
          {!showStepsOnly ? (
            <Segmented
              label={`${exhibit.title} view`}
              value={mode}
              onChange={(v) => setMode(v as 'animation' | 'steps')}
              options={[
                { value: 'animation', label: 'Animation' },
                { value: 'steps', label: 'Steps' },
              ]}
            />
          ) : (
            <span />
          )}
          <ExhibitFullscreenButton
            buttonRef={triggerRef}
            expanded={expanded}
            onClick={toggle}
            label={
              expanded
                ? `Exit fullscreen for ${exhibit.title}`
                : `Expand ${exhibit.title} fullscreen`
            }
          />
        </div>
        <ExhibitFrame
          id={`${exhibit.id}-mechanism`}
          kind="figure"
          basis={exhibit.label}
          receipt={
            <Receipt
              source={exhibit.citation.label}
              href={exhibit.citation.href}
              detail={exhibit.note}
            />
          }
        >
          {showStepsOnly || mode === 'steps' ? (
            <Steps exhibit={exhibit} mediaBase={mediaBase} />
          ) : (
            <>
              <video
                controls
                playsInline
                muted
                preload="none"
                poster={`${mediaBase}/${exhibit.posterStepId ?? exhibit.steps[0]!.id}.webp`}
                src={videoSrc}
                width={960}
                height={540}
                aria-label={exhibit.videoAriaLabel ?? exhibit.title}
                aria-describedby={descId}
                onError={() => setFailed(true)}
              />
              <noscript>
                <Steps exhibit={exhibit} mediaBase={mediaBase} />
              </noscript>
            </>
          )}
        </ExhibitFrame>
      </div>
    </div>
  );
}

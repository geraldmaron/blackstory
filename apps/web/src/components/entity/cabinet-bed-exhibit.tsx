'use client';

import React, { useRef, useState } from 'react';
import { cabinetBed as exhibit } from '@repo/public-contracts/cabinet-bed';
import { ExhibitFrame, Receipt, Segmented } from '@repo/ui';
import { CABINET_MEDIA as base } from '../../lib/exhibit-media';
import { CABINET_VIDEO } from '../../lib/invention-exhibit-media';
import { useReducedMotion } from '../../lib/motion/use-reduced-motion';
import { ExhibitFullscreenButton, useExhibitFullscreen } from '../patterns/ExpandableExhibit';
import './cabinet-bed-exhibit.css';

void React;

function Steps() {
  return (
    <ol className="bs-cabinet-steps">
      {exhibit.steps.map(({ id, title, caption }) => (
        <li key={id}>
          {/* eslint-disable-next-line @next/next/no-img-element -- Local compressed diagrams, served at their native aspect. */}
          <img
            src={base + '/' + id + '.webp'}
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

/** A present-day diagram, kept separate from the primary photograph and claim receipts. */
export function CabinetBedExhibit() {
  const reduced = useReducedMotion();
  const [mode, setMode] = useState('animation');
  const [failed, setFailed] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { expanded, toggle, triggerRef } = useExhibitFullscreen(rootRef);
  const still = reduced || failed;
  return (
    <div
      ref={rootRef}
      className={expanded ? 'bs-cabinet bs-cabinet--fullscreen' : 'bs-cabinet'}
      role={expanded ? 'dialog' : undefined}
      aria-modal={expanded ? true : undefined}
      aria-label={expanded ? `${exhibit.label} fullscreen view` : undefined}
    >
      {expanded ? (
        <div className="ds-expandable-modal__bar">
          <span className="ds-expandable-modal__title">{exhibit.label}</span>
          <ExhibitFullscreenButton
            expanded
            onClick={toggle}
            label="Exit fullscreen for folding cabinet bed diagram"
          />
        </div>
      ) : null}
      <div className="bs-cabinet__inner">
        <div className="bs-prose">
          <p id="cabinet-description">{exhibit.description}</p>
        </div>
        {failed ? <p role="status">Playback unavailable. Showing the steps.</p> : null}
        <div className="bs-cabinet__controls">
          {!still ? (
            <Segmented
              label="Cabinet bed view"
              value={mode}
              onChange={setMode}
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
                ? 'Exit fullscreen for folding cabinet bed diagram'
                : 'Expand folding cabinet bed diagram fullscreen'
            }
          />
        </div>
        <ExhibitFrame
          id={exhibit.id + '-mechanism'}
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
          {still || mode === 'steps' ? (
            <Steps />
          ) : (
            <>
              <video
                controls
                playsInline
                muted
                preload="none"
                poster={base + '/desk.webp'}
                src={CABINET_VIDEO}
                width={960}
                height={540}
                aria-label="Goode’s desk unfolding into a bed"
                aria-describedby="cabinet-description"
                onError={() => setFailed(true)}
              />
              <noscript>
                <Steps />
              </noscript>
            </>
          )}
        </ExhibitFrame>
      </div>
    </div>
  );
}

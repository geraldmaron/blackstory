'use client';

import React, { useState } from 'react';
import { cabinetBed as exhibit } from '@repo/public-contracts/cabinet-bed';
import { ExhibitFrame, Receipt, Segmented } from '@repo/ui';
import { CABINET_MEDIA as base } from '../../lib/exhibit-media';
import { CABINET_VIDEO } from '../../lib/invention-exhibit-media';
import { useReducedMotion } from '../../lib/motion/use-reduced-motion';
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
  const still = reduced || failed;
  return (
    <div className="bs-cabinet">
      <div className="bs-prose">
        <p id="cabinet-description">{exhibit.description}</p>
      </div>
      {failed ? <p role="status">Playback unavailable. Showing the steps.</p> : null}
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
      ) : null}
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
  );
}

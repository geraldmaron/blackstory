'use client';

/**
 * The reader's "Hold still" switch over the world (design-direction-v11.md §4.1): it stops camera
 * motion. The "Read as documents" switch was removed; documents mode still applies where WebGL is
 * missing (map-libre-lifecycle.ts).
 */
import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faPause, faPlay } from '@fortawesome/free-solid-svg-icons';
import {
  HOLD_STILL_KEY,
  READ_AS_DOCUMENTS_KEY,
  holdStill,
  readAsDocuments,
  setWorldPref,
} from '../../lib/map-experience/world-prefs';
import './world-controls.css';

void React;

/**
 * `inline` is the same switch set in a page's own bar instead of fixed over the corner. The front
 * page uses it, because a fixed chip sat over each photograph's credit as its stacked scenes
 * scrolled by; a page that carries it does not draw the fixed one (world-controls.css).
 */
export function WorldControls({ inline = false }: { readonly inline?: boolean } = {}) {
  const pathname = usePathname();
  const [still, setStill] = useState(false);
  const [documents, setDocuments] = useState(false);
  useEffect(() => {
    // The fixed switch survives navigation. The inline switch may have changed the preference.
    setStill(holdStill());
  }, [pathname]);
  useEffect(() => {
    setDocuments(readAsDocuments());
    // The "Read as documents" switch is gone. Clear a choice saved before it was removed, so the
    // next load has the map again instead of leaving the reader with no way out.
    setWorldPref(READ_AS_DOCUMENTS_KEY, false);
  }, []);

  const action = still ? 'Resume map motion' : 'Hold map still';
  return (
    <section
      className={inline ? 'ds-world-controls ds-world-controls--inline' : 'ds-world-controls'}
      aria-label="Map display"
      data-documents={documents ? '' : undefined}
    >
      {documents ? null : (
        <button
          type="button"
          className="ds-world-controls__button"
          aria-pressed={still}
          aria-label={action}
          title={action}
          onClick={() => {
            setWorldPref(HOLD_STILL_KEY, !still);
            setStill(!still);
          }}
        >
          <FontAwesomeIcon
            icon={still ? faPlay : faPause}
            className="ds-world-controls__ico"
            aria-hidden="true"
          />
          <span className="ds-world-controls__label">Hold still</span>
        </button>
      )}
    </section>
  );
}

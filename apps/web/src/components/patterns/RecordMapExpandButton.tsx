'use client';

/**
 * 1-click Expand Map toggle for placed entity dossiers.
 * Sets `data-map-expanded="true"` on the nearest `.ds-recpage` `<main>`, revealing the live
 * 3D NightHold map stage alongside the scrollable dossier rail (Split Atlas mode).
 */
import React, { useEffect, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCompress, faExpand } from '@fortawesome/free-solid-svg-icons';

void React;

export function RecordMapExpandButton() {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const main = document.querySelector<HTMLElement>('main.ds-recpage');
    if (!main) return undefined;
    if (expanded) {
      main.setAttribute('data-map-expanded', 'true');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      main.removeAttribute('data-map-expanded');
    }
    return () => {
      main.removeAttribute('data-map-expanded');
    };
  }, [expanded]);

  return (
    <button
      type="button"
      className="ds-night-btn"
      aria-pressed={expanded}
      onClick={() => setExpanded((prev) => !prev)}
    >
      <FontAwesomeIcon
        icon={expanded ? faCompress : faExpand}
        className="ds-night-ico"
        aria-hidden="true"
      />
      <span>{expanded ? 'Return to record' : 'Expand map'}</span>
    </button>
  );
}

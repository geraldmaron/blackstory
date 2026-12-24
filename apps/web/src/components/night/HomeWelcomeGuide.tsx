'use client';

/**
 * Compact, dismissible orientation strip on `/` so first-time visitors immediately see what
 * BlackStory is and the three fastest ways to explore or get in touch.
 */
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faXmark } from '@fortawesome/free-solid-svg-icons';

void React;

const STORAGE_KEY = 'bs.home_guide_dismissed_v1';

export function HomeWelcomeGuide() {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === '1') {
        setDismissed(true);
      }
    } catch {
      // Storage unavailable (private browsing): keep visible for the visit.
    }
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // Non-fatal.
    }
  };

  if (dismissed) return null;

  return (
    <aside className="bs-welcome-strip" aria-label="Welcome to BlackStory">
      <div className="bs-welcome-strip__head">
        <span className="bs-welcome-strip__kicker">Start here</span>
        <button
          type="button"
          onClick={handleDismiss}
          className="bs-welcome-strip__close"
          aria-label="Dismiss welcome guide"
          title="Dismiss"
        >
          <FontAwesomeIcon icon={faXmark} aria-hidden="true" />
        </button>
      </div>
      <p className="bs-welcome-strip__copy">
        Every pin on this map is a sourced piece of Black American history. Start near your city,
        search the archive, read chapters, or reach out directly.
      </p>
      <div className="bs-welcome-strip__links">
        <Link href="/near">Near me</Link>
        <Link href="/archive">Browse archive</Link>
        <Link href="/memorial">Visit memorial</Link>
        <Link href="/support">Contact Gerald</Link>
      </div>
    </aside>
  );
}

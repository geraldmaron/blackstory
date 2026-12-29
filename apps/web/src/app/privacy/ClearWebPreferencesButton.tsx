'use client';

/**
 * Lightweight browser-side control on `/privacy` to clear saved BlackStory UI preferences
 * (welcome guide dismissal and theme choice). Location coordinates are never stored persistently
 * by the website.
 */
import React, { useState } from 'react';

void React;

const CLEARABLE_LOCAL_KEYS = ['bs.home_guide_dismissed_v1', 'theme', 'bs-theme', 'ds-theme'];

export function ClearWebPreferencesButton() {
  const [cleared, setCleared] = useState(false);

  const handleClear = () => {
    try {
      for (const key of CLEARABLE_LOCAL_KEYS) {
        window.localStorage.removeItem(key);
      }
      setCleared(true);
    } catch {
      setCleared(true);
    }
  };

  return (
    <div style={{ marginTop: '0.75rem' }}>
      <button type="button" className="ds-support__copy-btn" onClick={handleClear}>
        {cleared ? 'Saved browser preferences cleared' : 'Clear saved browser preferences'}
      </button>
    </div>
  );
}

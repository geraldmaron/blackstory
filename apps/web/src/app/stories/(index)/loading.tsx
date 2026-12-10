import React from 'react';
import '../stories.css';

void React;

/** The stories list's shape, held still while it loads. Inside the `(index)` group so it never
 *  wraps a story page, which must read without script. The stage persists from the shell. */
export default function Loading() {
  return (
    <main className="ds-night-main ds-night-doc ds-stories" id="main" data-band="short">
      <header className="ds-night-doc__top" />
      <div className="ds-night-doc__sheet">
        <div className="ds-stories__wrap ds-stories-wait" aria-busy="true">
          <p className="ds-visually-hidden" role="status">
            Loading stories
          </p>
          <span className="ds-stories-wait__rows" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        </div>
      </div>
    </main>
  );
}

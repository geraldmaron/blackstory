/**
 * Plain-language expandable disclosure ("What this means") for domain-specific terms,
 * methodology, precision marks, and scoring rubrics.
 *
 * Uses native `<details>` / `<summary>` so it works without client JavaScript, keeps keyboard
 * and screen-reader semantics native, and stays flat matte in both light and dark themes.
 */

import React from 'react';
import { cx } from '../utils/cx.js';

void React;

export type WhatThisMeansProps = {
  readonly triggerLabel?: string;
  readonly summary: string;
  readonly bullets?: readonly string[];
  readonly learnMoreHref?: string;
  readonly learnMoreLabel?: string;
  readonly compact?: boolean;
  readonly defaultOpen?: boolean;
  readonly className?: string;
};

export function WhatThisMeans({
  triggerLabel = 'What this means',
  summary,
  bullets,
  learnMoreHref,
  learnMoreLabel,
  compact = false,
  defaultOpen = false,
  className,
}: WhatThisMeansProps) {
  return (
    <details
      className={cx('ds-what-this-means', compact && 'ds-what-this-means--compact', className)}
      open={defaultOpen || undefined}
    >
      <summary className="ds-what-this-means__trigger">
        <span className="ds-what-this-means__label">{triggerLabel}</span>
        <span className="ds-what-this-means__chevron" aria-hidden="true" />
      </summary>
      <div className="ds-what-this-means__body">
        <p className="ds-what-this-means__summary">{summary}</p>
        {bullets && bullets.length > 0 ? (
          <ul className="ds-what-this-means__list">
            {bullets.map((bullet) => (
              <li key={bullet}>{bullet}</li>
            ))}
          </ul>
        ) : null}
        {learnMoreHref && learnMoreLabel ? (
          <p className="ds-what-this-means__more">
            <a href={learnMoreHref}>{learnMoreLabel}</a>
          </p>
        ) : null}
      </div>
    </details>
  );
}

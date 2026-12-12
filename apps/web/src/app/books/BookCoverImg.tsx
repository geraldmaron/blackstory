'use client';

import React, { useState } from 'react';

void React;

export function BookCoverImg({
  src,
  title,
  authorNames,
  publishedDate,
}: {
  readonly src?: string | undefined;
  readonly title: string;
  readonly authorNames: string;
  readonly publishedDate: string;
}) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element -- external archival image; avoids Vercel Image Optimization spend */
      <img src={src} alt={`Cover of ${title}`} loading="lazy" onError={() => setFailed(true)} />
    );
  }

  return (
    <div
      style={{
        padding: 18,
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        borderLeft: '4px solid var(--bs-copper)',
        color: 'var(--bs-text-on-dark)',
        background: 'var(--bs-ink)',
      }}
    >
      <span
        style={{
          fontFamily: 'var(--ds-font-mono), monospace',
          fontSize: 10,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: 'var(--bs-sand)',
        }}
      >
        {publishedDate ? publishedDate.slice(0, 4) : 'Archive title'}
      </span>
      <div>
        <div
          style={{
            fontFamily: 'var(--ds-font-display), system-ui, sans-serif',
            fontSize: 16,
            fontWeight: 700,
            lineHeight: 1.2,
          }}
        >
          {title}
        </div>
        <div
          style={{
            marginTop: 6,
            fontFamily: 'var(--ds-font-editorial), Georgia, serif',
            fontSize: 13,
            color: 'var(--bs-muted-on-dark)',
          }}
        >
          {authorNames}
        </div>
      </div>
    </div>
  );
}

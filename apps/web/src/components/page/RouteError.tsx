'use client';

/**
 * What a route's `error.tsx` shows: which part failed, a retry, and a way back to its section.
 * It draws the records outcome block by class so a client error page does not pull the records
 * index into its bundle. The raw error goes to the console, never to the reader.
 */
import React, { useEffect } from 'react';
import { buttonClassName } from '@repo/ui';
import { PageFrame } from './PageFrame';
import './page-kit.css';

void React;

export function RouteError({
  error,
  reset,
  title,
  children,
  back,
}: {
  readonly error: Error;
  readonly reset: () => void;
  readonly title: string;
  readonly children: React.ReactNode;
  readonly back: { readonly href: string; readonly label: string };
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <PageFrame width="read">
      <div className="ds-records-outcome" role="status">
        <h2 className="ds-records-outcome__title">{title}</h2>
        <p className="ds-records-outcome__body">{children}</p>
        <div className="ds-records-outcome__actions">
          <button type="button" className={buttonClassName('primary')} onClick={reset}>
            Try again
          </button>
          <a className={buttonClassName('quiet')} href={back.href}>
            {back.label}
          </a>
        </div>
      </div>
    </PageFrame>
  );
}

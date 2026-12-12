/**
 * Clean-slate Trust & Utility Opener (`TrustMast`) and Archive Paper Folio (`TrustSheet`).
 * Replaces legacy `trust.css` styling with `ui.css` Obsidian Opener + Archive Paper tokens.
 */
import React, { type ReactNode } from 'react';
import { cx } from '@repo/ui';

void React;

export type TrustMastNumeral = {
  readonly value: string;
  readonly label: string;
  readonly decorative?: boolean;
};

export type TrustMastProps = {
  readonly children: ReactNode;
  readonly numeral?: TrustMastNumeral | undefined;
  readonly tools?: ReactNode;
  readonly className?: string;
};

export function TrustMast({ children, numeral, tools, className }: TrustMastProps) {
  return (
    <div className={cx('bs-opener__inner bs-trust-opener', className)}>
      <div>{children}</div>
      {numeral !== undefined ? (
        <div className="bs-opener__meta" aria-hidden={numeral.decorative || undefined}>
          <span>
            <strong style={{ color: 'var(--bs-text-on-dark)' }}>{numeral.value}</strong>{' '}
            {numeral.label}
          </span>
        </div>
      ) : null}
      {tools !== undefined ? <div style={{ marginTop: 20 }}>{tools}</div> : null}
    </div>
  );
}

export function TrustSheet({
  children,
  className,
}: {
  readonly children: ReactNode;
  readonly className?: string;
}) {
  return <div className={cx('bs-prose bs-trust-folio', className)}>{children}</div>;
}

export function TrustBand({
  tone,
  children,
}: {
  readonly tone?: 'ink' | 'sand' | string;
  readonly fixed?: boolean;
  readonly children: ReactNode;
}) {
  const toneClass =
    tone === 'ink'
      ? 'bs-trust-band bs-trust-band--ink'
      : tone === 'sand'
        ? 'bs-trust-band bs-trust-band--sand'
        : 'bs-section';
  return <div className={toneClass}>{children}</div>;
}

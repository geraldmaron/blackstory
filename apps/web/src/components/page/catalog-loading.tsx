/** Shared mature matte skeleton wait for secondary public catalog routes. */
import React from 'react';
import { PageFrame } from './PageFrame';

void React;

export function CatalogLoading({
  label,
  note,
}: {
  readonly label: string;
  readonly note?: string;
}) {
  return (
    <PageFrame
      width="wide"
      masthead={
        <div className="bs-opener__inner">
          <span className="ds-visually-hidden" role="status" aria-live="polite">
            {label}
          </span>
          <div className="bs-skel-stack" aria-hidden="true">
            <span
              className="bs-skel bs-skel--copper"
              style={{ width: '140px', height: 12, borderRadius: 6 }}
            />
            <span
              className="bs-skel bs-skel--obsidian"
              style={{ width: 'min(420px, 85%)', height: 42, borderRadius: 8 }}
            />
            {note ? (
              <p className="bs-opener__lede" style={{ marginTop: 8 }}>
                {note}
              </p>
            ) : (
              <span
                className="bs-skel bs-skel--obsidian"
                style={{ width: 'min(520px, 90%)', height: 15, borderRadius: 6 }}
              />
            )}
          </div>
        </div>
      }
    >
      <div aria-busy="true" className="bs-skel-ledger" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="bs-skel-ledger__row">
            <span
              className="bs-skel bs-skel--paper"
              style={{ width: '74px', height: 14, borderRadius: 6 }}
            />
            <div className="bs-skel-stack bs-skel-stack--tight" style={{ flex: 1 }}>
              <span
                className="bs-skel bs-skel--paper"
                style={{ width: '58%', height: 18, borderRadius: 6 }}
              />
              <span
                className="bs-skel bs-skel--paper"
                style={{ width: '86%', height: 13, borderRadius: 6 }}
              />
            </div>
          </div>
        ))}
      </div>
    </PageFrame>
  );
}

import React from 'react';
import { ATLAS_MEDIA } from '../../lib/exhibit-media';
import { recordMarkFor } from '../../lib/map-experience/geo-precision';

void React;

/** All three views are of an imaginary district. Never pass a record's coordinates. */
export function PrecisionDiagram({ precision }: { readonly precision: string }) {
  const mark = recordMarkFor(precision);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Local Blender plate paired with a visible text equivalent.
    <img
      src={`${ATLAS_MEDIA}/${mark}.webp`}
      width={640}
      height={352}
      loading="lazy"
      data-mark={mark === 'none' ? undefined : mark}
      alt=""
      style={{ display: 'block', width: '100%', height: 'auto' }}
    />
  );
}

const meaning = {
  none: 'The outline represents a whole jurisdiction. No individual site is marked.',
  ring: 'The ring identifies an area. Its center does not locate a building.',
  dot: 'The solid dot identifies a documented site.',
};

export function RecordPrecision({ precision }: { readonly precision: string }) {
  return (
    <figure id="location-key" className="bs-location-key">
      <PrecisionDiagram precision={precision} />
      <figcaption>
        {meaning[recordMarkFor(precision)]}{' '}
        <a href="/methodology#how-a-point-is-drawn">Compare map symbols</a>
      </figcaption>
    </figure>
  );
}

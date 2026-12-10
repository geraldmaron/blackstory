'use client';

/**
 * Beside a record: the nearest records with a real site, each with its distance, and "Next
 * place" (docs/ui/redesign-2026-12.md section 7, rule 8). Only a record that itself has a real
 * site gets one, because a distance measured from a city's middle would invent precision. The
 * same places carry a short shaft on the map, so the list and the map say the same thing.
 */
import React, { useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  eraLabel,
  kindLabel,
  NEAR_MILES,
  nearTo,
  SITED_RANK,
  type Light,
} from '../../lib/night/lights';
import { milesLabel } from '../night/night-math';
import { KindMark } from '../night/NightCloth';
import { useNightStage } from '../night/NightStage';

void React;

const SHOWN = 4;

export function RecordNearby({ light }: { readonly light: Light }) {
  const { engine, lights } = useNightStage();
  const near = useMemo(
    () =>
      lights && light.rank >= SITED_RANK
        ? nearTo(lights, light.c)
            .sited.filter((entry) => entry.light.id !== light.id)
            .slice(0, SHOWN)
        : [],
    [lights, light],
  );
  useEffect(() => {
    engine?.setNear(near.map((entry) => entry.light));
  }, [engine, near]);

  const next = near[0];
  if (!next) return null;
  return (
    <section className="ds-recpage__near" aria-labelledby="record-near-title">
      <h2 id="record-near-title" className="ds-night-eyebrow">
        {next.miles <= NEAR_MILES ? 'Nearby' : 'Nearest on the record'}
      </h2>
      <ol className="ds-night-rows">
        {near.map(({ light: other, miles }) => (
          <li key={other.id}>
            <Link className="ds-night-row" href={other.href} prefetch={false}>
              <KindMark kind={other.kind} />
              <b>{other.name}</b>
              <small>
                {kindLabel(other.kind)} · {eraLabel(other)}
              </small>
              <span className="ds-night-row__d">{milesLabel(miles)}</span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="ds-night-actions">
        <Link
          className="ds-night-btn is-primary"
          href={next.light.href}
          prefetch={false}
          aria-label={`Next place: ${next.light.name}`}
        >
          Next place <span aria-hidden="true">→</span>
        </Link>
      </p>
    </section>
  );
}

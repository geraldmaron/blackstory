'use client';

/**
 * Beside a record: the nearest records with a real site, rendered as a clean, scannable
 * proximity list with Font Awesome icons, tabular distance, cardinal direction badge, and
 * proportional proximity bar (zero spatial compass radar).
 */
import React, { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowRight, faCompass, faLocationDot } from '@fortawesome/free-solid-svg-icons';
import {
  eraLabel,
  kindLabel,
  NEAR_MILES,
  nearTo,
  SITED_RANK,
  type Light,
} from '../../lib/night/lights';
import { milesLabel } from '../night/night-math';
import { useNightStage } from '../night/NightStage';

void React;

const SHOWN = 4;
const CARDINALS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

/** Initial geographic bearing in degrees clockwise from north, from point a to point b ([lng, lat]). */
function bearingDeg(a: readonly [number, number], b: readonly [number, number]): number {
  const rad = Math.PI / 180;
  const lat1 = a[1] * rad;
  const lat2 = b[1] * rad;
  const dLng = (b[0] - a[0]) * rad;
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

function cardinal(deg: number): string {
  return CARDINALS[Math.round(deg / 45) % 8] ?? 'N';
}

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
  const maxMiles = Math.max(...near.map((entry) => entry.miles), 0.1);

  return (
    <section className="ds-recpage__near" aria-labelledby="record-near-title">
      <h2 id="record-near-title" className="ds-recpage__near-title">
        <FontAwesomeIcon
          icon={faCompass}
          className="ds-night-ico ds-night-ico--accent"
          aria-hidden="true"
        />
        <span>{next.miles <= NEAR_MILES ? 'Nearby on the map' : 'Nearest on the record'}</span>
      </h2>
      <ol className="ds-spatial-list">
        {near.map(({ light: other, miles }) => {
          const deg = bearingDeg(light.c, other.c);
          const dir = cardinal(deg);
          const fillPct = Math.max(14, Math.min(100, (1 - miles / (maxMiles * 1.15)) * 100));
          return (
            <li key={other.id}>
              <Link className="ds-spatial-card" href={other.href} prefetch={false}>
                <span className="ds-spatial-card__pin" aria-hidden="true">
                  <FontAwesomeIcon icon={faLocationDot} className="ds-night-ico" />
                </span>
                <span className="ds-spatial-card__copy">
                  <b>{other.name}</b>
                  <small>
                    {kindLabel(other.kind)} · {eraLabel(other)}
                  </small>
                </span>
                <span className="ds-spatial-card__dist">
                  <strong>{milesLabel(miles)}</strong>
                  <em>{dir}</em>
                </span>
                <span className="ds-spatial-card__meter" aria-hidden="true">
                  <i style={{ width: `${Math.round(fillPct)}%` }} />
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
      <p className="ds-night-actions">
        <Link
          className="ds-night-btn is-primary"
          href={next.light.href}
          prefetch={false}
          aria-label={`Next place: ${next.light.name}`}
        >
          <span>Next place</span>
          <FontAwesomeIcon icon={faArrowRight} className="ds-night-ico" aria-hidden="true" />
        </Link>
      </p>
    </section>
  );
}

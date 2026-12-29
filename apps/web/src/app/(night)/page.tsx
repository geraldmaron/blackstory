/**
 * `/` is the front page: the country at night, then one place, then a short walk between its
 * records, then "now find the ones near you" (docs/ui/redesign-2026-12.md sections 5 and 8).
 *
 * Everything a reader can read is in this file as server HTML: a real heading for each scene and
 * each record's own published summary, place and count of claims. It reads with no script and no
 * map. `Journey` adds the camera, the year and the lights once the stage is in.
 *
 * What a scene may say about a record: its published name, kind, decades, summary, how exactly it
 * is placed, and how many claims and sources stand behind it. Nothing here says one record led to
 * the next; the line between them on the map is a route, not a cause.
 */
import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faArrowDown,
  faArrowRight,
  faBookOpen,
  faBoxArchive,
  faCalendarDay,
  faChartColumn,
  faClockRotateLeft,
  faCompass,
  faLandmark,
  faLayerGroup,
  faLocationCrosshairs,
  faLocationDot,
  faMapLocationDot,
  faSchool,
  faScroll,
  faUser,
} from '@fortawesome/free-solid-svg-icons';
import { loadDoorPinPlate } from '../../lib/map-experience/door-catalog';
import { confidenceIconFor } from '../../lib/map-experience/confidence-icons';
import type { ConfidenceTier } from '@repo/public-contracts/evidence';
import { listNewestPublicAdditions } from '../../lib/public-data/source';
import { absolutePublicUrl } from '../../lib/seo/metadata-builders';
import {
  eraLabel,
  freshness,
  fromLightRows,
  kindLabel,
  proofLabel,
  SITED_RANK,
  toLightRow,
  type Light,
} from '../../lib/night/lights';
import { precisionInWords } from '../../lib/map-experience/geo-precision';
import { RANK_PRECISION } from '../../lib/night/lights';
import { ABOUT_LINE } from '../about/about-copy';
import { HERO_HEADLINE_PHASES } from '../../lib/story/hero-headline-morph';
import { HeadlineMorph } from './headline-morph';
import { Journey } from './journey';
import { LocateGlyph, NearLink } from '../../components/night/NearLink';

void React;

const ADDED_DAY = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'America/New_York',
});
const ADDED_DATE = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' });

export const metadata: Metadata = {
  description: ABOUT_LINE,
  alternates: { canonical: absolutePublicUrl('/') },
};

const JOURNEY_PLACE = {
  id: 'ent_research_case_20260902_black-wall-street-parrish-street-durham',
  step: 'Parrish Street',
} as const;
const JOURNEY_WALK = [
  { id: 'ent_research_case_20260902_mechanics-and-farmers-bank-durham', step: 'The bank' },
  { id: 'gap_st_joseph_s_ame_church', step: 'The church' },
  { id: 'nrhp-black-heritage-13001026', step: 'The school' },
] as const;

type Shown = {
  readonly sceneId: string;
  readonly step: string;
  readonly light: Light;
  readonly summary: string;
  readonly confidenceTier: ConfidenceTier;
};

const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];

function kindIconFor(kind: string): IconDefinition {
  switch (kind) {
    case 'person':
      return faUser;
    case 'school':
      return faSchool;
    case 'institution':
    case 'organization':
      return faLandmark;
    case 'event':
      return faCalendarDay;
    case 'law':
    case 'case':
      return faScroll;
    default:
      return faLocationDot;
  }
}

/** A heading split into words, so each can rise on its own (night.css). Read as one line. */
function Words({ text }: { readonly text: string }) {
  return (
    <>
      {text.split(' ').map((word, i) => (
        <React.Fragment key={`${word}-${i}`}>
          {i > 0 ? ' ' : null}
          <span className="ds-night-w">
            <span style={{ '--i': i } as React.CSSProperties}>{word}</span>
          </span>
        </React.Fragment>
      ))}
    </>
  );
}

function RecordScene({ shown, first }: { readonly shown: Shown; readonly first: boolean }) {
  const { light, summary, sceneId, confidenceTier } = shown;
  const marks = Math.min(light.claims, 14);
  return (
    <section
      className="ds-night-scene"
      id={sceneId}
      data-light={light.id}
      {...(first ? { 'data-in': '.42' } : {})}
      style={{ '--screens': first ? 2.6 : 2 } as React.CSSProperties}
      aria-labelledby={`${sceneId}-h`}
      tabIndex={-1}
    >
      <div className="ds-night-pin">
        <article className="ds-night-card ds-night-card--bare bs-night-editorial">
          <div className="ds-night-card__in">
            <p className="ds-night-meta">
              <FontAwesomeIcon
                icon={kindIconFor(light.kind)}
                className="ds-night-ico ds-night-ico--accent"
                aria-hidden="true"
              />
              <span>{kindLabel(light.kind)}</span>
              <span className="ds-night-meta__sep" aria-hidden="true">
                ·
              </span>
              <span>{eraLabel(light)}</span>
            </p>
            <h2 id={`${sceneId}-h`}>
              <Words text={light.name} />
            </h2>
            <p className="ds-night-body" id={`${sceneId}-text`} data-clamp="">
              {summary}
            </p>
            <button
              className="ds-night-more"
              type="button"
              data-more=""
              aria-expanded="false"
              aria-controls={`${sceneId}-text`}
              hidden
            >
              Read more
            </button>
            <div className="ds-night-receipt" aria-label="Evidence and placement">
              <div className="ds-night-receipt__row">
                <FontAwesomeIcon
                  icon={confidenceIconFor(confidenceTier)}
                  className="ds-night-ico ds-night-ico--accent"
                  aria-hidden="true"
                />
                <span className="ds-night-ev" aria-hidden="true">
                  {Array.from({ length: marks }, (_, n) => (
                    <i key={n} style={{ '--n': n } as React.CSSProperties} />
                  ))}
                </span>
                <span className="ds-night-receipt__text">{proofLabel(light)}</span>
              </div>
              <div className="ds-night-receipt__row">
                <FontAwesomeIcon
                  icon={faLocationCrosshairs}
                  className="ds-night-ico ds-night-ico--muted"
                  aria-hidden="true"
                />
                <span className="ds-night-receipt__text">
                  {precisionInWords(RANK_PRECISION[light.rank] ?? 'city')}
                </span>
              </div>
            </div>
            <p className="ds-night-actions">
              <Link className="ds-night-btn" href={light.href}>
                <span>Open the record</span>
                <FontAwesomeIcon icon={faArrowRight} className="ds-night-ico" aria-hidden="true" />
              </Link>
            </p>
          </div>
        </article>
      </div>
    </section>
  );
}

export default async function HomePage() {
  await connection();
  const [{ features }, additions] = await Promise.all([
    loadDoorPinPlate(),
    listNewestPublicAdditions(),
  ]);
  const byId = new Map(features.map((feature) => [feature.properties.entityId, feature] as const));
  const show = (
    pick: { readonly id: string; readonly step: string },
    sceneId: string,
  ): Shown | null => {
    const feature = byId.get(pick.id);
    const light = feature ? fromLightRows([toLightRow(feature)])[0] : undefined;
    if (!feature || !light || light.rank < SITED_RANK) return null;
    return {
      sceneId,
      step: pick.step,
      light,
      summary: feature.properties.oneLineStory,
      confidenceTier: feature.properties.confidenceTier,
    };
  };
  const place = show(JOURNEY_PLACE, 'the-place');
  const walk = JOURNEY_WALK.flatMap((pick, i) => show(pick, `stop-${i + 1}`) ?? []);
  const shown = [...(place ? [place] : []), ...walk];

  const total = features.length.toLocaleString('en-US');
  const fresh = freshness(additions, byId);
  const lastAdded = fresh ? new Date(fresh.last) : null;
  const firstYears = features
    .map((feature) => Number.parseInt(feature.properties.eraBuckets[0] ?? '', 10))
    .filter(Number.isFinite);
  const earliest = firstYears.length > 0 ? Math.min(...firstYears) : null;
  const steps = [
    { href: '#the-country', label: 'The country' },
    { href: '#by-decade', label: 'By decade' },
    ...shown.map((scene) => ({ href: `#${scene.sceneId}`, label: scene.step })),
    { href: '#near-you', label: 'Near you' },
  ];
  const home = place ?? walk[0] ?? null;
  const city = home ? home.light.place.split(',')[0] : null;

  return (
    <main id="main" className="ds-night-main">
      <Journey
        total={features.length}
        place={place ? { sceneId: place.sceneId, light: place.light } : null}
        walk={walk.map(({ sceneId, light }) => ({ sceneId, light }))}
      >
        <nav className="ds-night-rail" aria-label="Steps in this story">
          <ol>
            {steps.map((step) => (
              <li key={step.href}>
                <a href={step.href}>
                  <span>{step.label}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <section
          className="ds-night-scene ds-night-scene--hero"
          id="the-country"
          data-in="-1"
          style={{ '--screens': 1.25 } as React.CSSProperties}
          aria-labelledby="the-country-h"
          tabIndex={-1}
        >
          <div className="ds-night-pin">
            <div className="ds-night-card ds-night-card--bare">
              <p className="ds-night-stance">History shouldn’t be erased.</p>
              <h1 id="the-country-h" aria-label={HERO_HEADLINE_PHASES[0]!.accessibleLabel}>
                <span aria-hidden="true">
                  <span className="ds-night-w">
                    <span style={{ '--i': 0 } as React.CSSProperties}>
                      <HeadlineMorph />
                    </span>
                  </span>{' '}
                  <br />
                  <span className="ds-night-w">
                    <span style={{ '--i': 1 } as React.CSSProperties}>pinned</span>
                  </span>{' '}
                  <span className="ds-night-w">
                    <span style={{ '--i': 2 } as React.CSSProperties}>to</span>
                  </span>{' '}
                  <em className="ds-night-w">
                    <span style={{ '--i': 3 } as React.CSSProperties}>place.</span>
                  </em>
                </span>
              </h1>
              <p className="ds-visually-hidden">
                The first word of the headline changes in turn.{' '}
                {HERO_HEADLINE_PHASES.map((phase) => phase.subjectLabel).join(', ')}.
              </p>
              <div className="ds-opening ds-night-intent">
                <p>
                  Black history runs through every part of this country, and most of it is hard to
                  find. It’s scattered across courthouse files and old newspapers, and very little
                  of it is gathered in one place.
                </p>
                <p className="ds-night-intent__more">
                  BlackStory brings it together so it’s easy to get to. Every record is placed where
                  it happened and shown with its sources, so you can look up a place or a name and
                  see what Black people built there and how it shaped the country.
                </p>
              </div>
              <div className="ds-night-ledger">
                <p className="ds-night-ledger__item">
                  <FontAwesomeIcon
                    icon={faLayerGroup}
                    className="ds-night-ico ds-night-ico--accent"
                    aria-hidden="true"
                  />
                  <span>
                    <strong data-total="">{total}</strong> sourced records
                  </span>
                </p>
                {fresh && lastAdded ? (
                  <p className="ds-night-ledger__item ds-night-ledger__item--fresh">
                    <FontAwesomeIcon
                      icon={faClockRotateLeft}
                      className="ds-night-ico ds-night-ico--muted"
                      aria-hidden="true"
                    />
                    <span>
                      {fresh.week > 0
                        ? `${fresh.week.toLocaleString('en-US')} added in the last 7 days, latest `
                        : 'Last added '}
                      <time dateTime={ADDED_DATE.format(lastAdded)}>
                        {ADDED_DAY.format(lastAdded)}
                      </time>
                    </span>
                  </p>
                ) : null}
              </div>
              <p className="ds-night-actions">
                <NearLink className="ds-night-btn is-primary">
                  <LocateGlyph />
                  <span>Near me</span>
                </NearLink>
                <a className="ds-night-btn" href="#by-decade">
                  <span>Travel through it</span>
                  <FontAwesomeIcon icon={faArrowDown} className="ds-night-ico" aria-hidden="true" />
                </a>
              </p>
              <nav className="ds-night-doors" aria-label="Direct entry">
                <Link className="ds-night-door" href="/archive">
                  <FontAwesomeIcon
                    icon={faBoxArchive}
                    className="ds-night-ico"
                    aria-hidden="true"
                  />
                  <span>Explore</span>
                </Link>
                <Link className="ds-night-door" href="/law">
                  <FontAwesomeIcon icon={faScroll} className="ds-night-ico" aria-hidden="true" />
                  <span>Law</span>
                </Link>
                <Link className="ds-night-door" href="/data">
                  <FontAwesomeIcon
                    icon={faChartColumn}
                    className="ds-night-ico"
                    aria-hidden="true"
                  />
                  <span>Data</span>
                </Link>
                <Link className="ds-night-door" href="/stories">
                  <FontAwesomeIcon icon={faBookOpen} className="ds-night-ico" aria-hidden="true" />
                  <span>Read</span>
                </Link>
                <Link className="ds-night-door ds-night-door--quiet" href="/memorial">
                  <span>Memorial</span>
                </Link>
              </nav>
            </div>
            <p className="ds-night-cue" aria-hidden="true">
              Scroll
              <i />
            </p>
          </div>
        </section>

        <section
          className="ds-night-scene"
          id="by-decade"
          style={{ '--screens': 2.4 } as React.CSSProperties}
          aria-labelledby="by-decade-h"
          tabIndex={-1}
        >
          <div className="ds-night-pin">
            <div className="ds-night-card ds-night-card--bare bs-night-editorial">
              <div className="ds-night-card__in">
                <h2 className="ds-night-meta" id="by-decade-h">
                  <FontAwesomeIcon
                    icon={faClockRotateLeft}
                    className="ds-night-ico ds-night-ico--accent"
                    aria-hidden="true"
                  />
                  <span>By decade</span>
                </h2>
                <p className="ds-visually-hidden">
                  The map lights each record at the decade its history begins
                  {earliest ? `, from the ${earliest}s to today` : ''}. {total} records are on the
                  map.
                </p>
                <div aria-hidden="true">
                  <p className="ds-night-year" data-year="">
                    2025
                  </p>
                  <p className="ds-night-lede">
                    <span data-count="">{total}</span> <span data-count-noun="">records</span> by
                    this year
                  </p>
                  <p className="ds-night-delta" data-delta="" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {shown.map((scene, i) => (
          <RecordScene key={scene.sceneId} shown={scene} first={scene === place && i === 0} />
        ))}

        <section
          className="ds-night-scene"
          id="near-you"
          data-in=".2"
          data-out="2"
          style={{ '--screens': 1.6 } as React.CSSProperties}
          aria-labelledby="near-you-h"
          tabIndex={-1}
        >
          <div className="ds-night-pin">
            <div className="ds-night-card ds-night-card--bare bs-night-editorial">
              <div className="ds-night-card__in">
                <p className="ds-night-meta">
                  <FontAwesomeIcon
                    icon={faMapLocationDot}
                    className="ds-night-ico ds-night-ico--accent"
                    aria-hidden="true"
                  />
                  <span>
                    {shown.length > 0
                      ? `${NUMBER_WORDS[shown.length] ?? shown.length} records out of ${total}`
                      : `${total} records`}
                  </span>
                </p>
                <h2 id="near-you-h">
                  <Words text="Now find the ones" />{' '}
                  <em className="ds-night-w">
                    <span style={{ '--i': 4 } as React.CSSProperties}>near you.</span>
                  </em>
                </h2>
                <p className="ds-night-actions">
                  <NearLink className="ds-night-btn is-primary">
                    <LocateGlyph />
                    <span>Near me</span>
                  </NearLink>
                  {home && city ? (
                    <NearLink place={{ name: home.light.place, c: home.light.c }}>
                      <FontAwesomeIcon
                        icon={faCompass}
                        className="ds-night-ico"
                        aria-hidden="true"
                      />
                      <span>Explore {city}</span>
                    </NearLink>
                  ) : null}
                  <Link className="ds-night-btn" href="/archive">
                    <FontAwesomeIcon
                      icon={faBoxArchive}
                      className="ds-night-ico"
                      aria-hidden="true"
                    />
                    <span>Browse the archive</span>
                  </Link>
                </p>
                <nav
                  className="ds-night-doors ds-night-doors--compact"
                  aria-label="Continue exploring"
                >
                  <Link className="ds-night-door" href="/law">
                    <FontAwesomeIcon icon={faScroll} className="ds-night-ico" aria-hidden="true" />
                    <span>Law</span>
                  </Link>
                  <Link className="ds-night-door" href="/data">
                    <FontAwesomeIcon
                      icon={faChartColumn}
                      className="ds-night-ico"
                      aria-hidden="true"
                    />
                    <span>Data</span>
                  </Link>
                  <Link className="ds-night-door" href="/stories">
                    <FontAwesomeIcon
                      icon={faBookOpen}
                      className="ds-night-ico"
                      aria-hidden="true"
                    />
                    <span>Read</span>
                  </Link>
                  <Link className="ds-night-door ds-night-door--quiet" href="/memorial">
                    <span>Memorial</span>
                  </Link>
                </nav>
              </div>
            </div>
          </div>
        </section>
      </Journey>
    </main>
  );
}

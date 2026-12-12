/**
 * The night stage's engine (docs/ui/redesign-2026-12.md section 8): everything that runs each
 * frame, kept out of React. It owns the lights and the decade they come on, the chosen record's
 * shaft or ground area, the timeline, the line from a caption to its place, the sky, and the
 * readout in the header. A page hands it a driver (the journey's scroll camera) and tells it
 * which record its caption is about.
 */
import type maplibregl from 'maplibre-gl';
import type { GeoJSONSource, Map as MapLibreMap, Marker, PaddingOptions } from 'maplibre-gl';
import { precisionInWords } from '../../lib/map-experience/geo-precision';
import {
  eraLabel,
  RANK_PRECISION,
  SITED_RANK,
  townCounts,
  type Light,
} from '../../lib/night/lights';
import {
  BUCKET_STARTS,
  bucketOf,
  bucketWords,
  clamp,
  countBy,
  countryZoom,
  disc,
  horizonY,
  smooth,
  type Camera,
  type LngLat,
} from './night-math';
import { nightReadout } from './night-readout';
import { hasBeam, NIGHT, NIGHT_LIGHT_LAYER, NIGHT_TOWN_LAYER } from './night-style';

const RAD = Math.PI / 180;
const EMPTY = { type: 'FeatureCollection' as const, features: [] };
const HANDLERS = [
  'scrollZoom',
  'boxZoom',
  'dragRotate',
  'dragPan',
  'keyboard',
  'doubleClickZoom',
  'touchZoomRotate',
  'touchPitch',
] as const;
/** The ground area drawn for a record that is only this precise, in meters: neighborhood, campus. */
const AREA_METERS: Readonly<Record<number, number>> = { 3: 380, 4: 160 };
/** Below this width the caption sits under the map, not beside it (the shell's phone breakpoint). */
export const PHONE_MAX = 767;

export type NightEls = {
  readonly root: HTMLElement;
  readonly mapBox: HTMLElement;
  readonly stars: HTMLCanvasElement;
  readonly horizonStars: HTMLCanvasElement;
  readonly tether: SVGSVGElement;
  readonly ribbon: HTMLElement;
};

type Beam = {
  readonly c: LngLat;
  readonly h: number;
  readonly color: string;
  readonly main?: true;
};

export const isPhone = (): boolean => window.innerWidth <= PHONE_MAX;
/** The part of the window the caption covers, so the camera centers on what is left. */
export function nightPadding(): PaddingOptions {
  return isPhone()
    ? { top: 118, bottom: Math.round(window.innerHeight * 0.44), left: 0, right: 0 }
    : { left: Math.min(470, Math.round(window.innerWidth * 0.36)), top: 0, right: 0, bottom: 0 };
}
/** The opening camera: a low orbit over the South with the horizon in frame. */
export function openingCamera(): Camera {
  const z = countryZoom(window.innerWidth, isPhone() ? 0.95 : 0.6);
  return [-91, 34.2, z + 0.75, 44, -16];
}
export const placedWords = (light: Pick<Light, 'rank'>): string =>
  precisionInWords(RANK_PRECISION[light.rank] ?? 'city');

/** Sorts after every real year and before the 2100 that lights everything. */
const UNDATED = 2099;

export class NightEngine {
  readonly map: MapLibreMap;
  readonly lights: readonly Light[];
  /** Records per timeline bar, by the decade each one's history begins. */
  readonly hist: number[];
  /** How many lights are on. */
  lit = 0;
  selected: Light | null = null;
  /** Reduced motion or "Hold still": no drift, no orbit, no shimmer, and every move is a cut. */
  still: boolean;
  /** A slow turn around the chosen record, until the reader touches the map. */
  orbiting = false;
  /** The name the header shows when no record is chosen. */
  whereName: () => string = () => 'United States';
  onPick: ((light: Light) => void) | null = null;
  /** Empty map clicked (neither a light nor a town): dismisses an open Inspector. */
  onBlank: (() => void) | null = null;
  /** A town count was pressed: the place its records share. */
  onTown: ((place: string) => void) | null = null;
  /** The light under the pointer, or null once it has left one; `at` is in the map's own pixels. */
  onHover: ((light: Light | null, at: { readonly x: number; readonly y: number }) => void) | null =
    null;
  private hovered: Light | null = null;
  private onDecade: ((bucket: number) => void) | null = null;
  private narrowed = false;

  private readonly gl: typeof maplibregl;
  private readonly els: NightEls;
  private readonly order: number[];
  private readonly years: number[];
  private readonly bars: HTMLElement[];
  private readonly ribbonLabel: HTMLElement | null;
  private readonly ribbonYear: HTMLElement | null;
  private readonly tetherPath: SVGPathElement | null;
  private readonly tetherDot: SVGCircleElement | null;
  private readonly pulse: Marker;
  private readonly pulseEl: HTMLElement;
  private readonly me: Marker;
  private driver: ((now: number, dt: number) => void) | null = null;
  private tied: { card: HTMLElement | null; light: Light | null; vis: number } = {
    card: null,
    light: null,
    vis: 0,
  };
  private beams: Beam[] = [];
  private nearBeams: Beam[] = [];
  private beamT0 = 0;
  private barsOn = -1;
  private raf = 0;
  private last = performance.now();
  private tick = 0;
  private dead = false;
  private readonly onResize = () => this.drawStars();
  /** When the reader last put a hand on the map (performance.now), so a flight can yield to it. */
  touchedAt = 0;
  /** When the stage started: a page that arrives with it cuts to its place instead of flying. */
  readonly born = performance.now();
  /** Nothing of the stage is in view (a document scrolled past it): each frame does no work. */
  asleep = false;
  private readonly stopOrbit = () => {
    this.orbiting = false;
    this.touchedAt = performance.now();
  };

  constructor(
    gl: typeof maplibregl,
    map: MapLibreMap,
    lights: readonly Light[],
    els: NightEls,
    still: boolean,
  ) {
    this.gl = gl;
    this.map = map;
    this.lights = lights;
    this.els = els;
    this.still = still;

    // Lights come on in the order their history begins. A record with no date on file is not
    // claimed for any year: it comes on last, once the count has reached today.
    const begins = (i: number) => lights[i]!.first || UNDATED;
    this.order = lights.map((_, i) => i).sort((a, b) => begins(a) - begins(b));
    this.years = this.order.map(begins);
    this.hist = BUCKET_STARTS.map(() => 0);
    for (const year of this.years)
      if (year >= 1600 && year < UNDATED) this.hist[bucketOf(year)]! += 1;

    this.bars = [...els.ribbon.querySelectorAll<HTMLElement>('[data-bar]')];
    const top = Math.max(1, ...this.hist);
    this.bars.forEach((bar, i) =>
      bar.style.setProperty('--h', ((this.hist[i] ?? 0) / top).toFixed(3)),
    );
    els.ribbon.addEventListener('click', (event) => {
      const bar = (event.target as Element).closest<HTMLElement>('[data-bar]');
      if (bar && this.onDecade) this.onDecade(this.bars.indexOf(bar));
    });
    this.ribbonLabel = els.ribbon.querySelector('[data-ribbon-label]');
    this.ribbonYear = els.ribbon.querySelector('[data-ribbon-year]');
    this.tetherPath = els.tether.querySelector('path');
    this.tetherDot = els.tether.querySelector('circle');

    this.source('rec').setData({
      type: 'FeatureCollection',
      features: lights.map((light) => ({
        type: 'Feature',
        id: light.i + 1,
        geometry: { type: 'Point', coordinates: [light.c[0], light.c[1]] },
        properties: { i: light.i, n: light.name, p: light.rank, s: light.quiet ? 1 : 0 },
      })),
    });

    this.source('town').setData({
      type: 'FeatureCollection',
      features: townCounts(lights).map((town) => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [town.c[0], town.c[1]] },
        properties: { n: town.n, place: town.place, label: `more in ${town.place.split(',')[0]}` },
      })),
    });

    this.pulseEl = Object.assign(document.createElement('div'), { className: 'ds-night-pulse' });
    this.pulse = new gl.Marker({ element: this.pulseEl });
    this.me = new gl.Marker({
      element: Object.assign(document.createElement('div'), { className: 'ds-night-me' }),
    });

    map.on('click', (event) => {
      if (!this.onPick) return;
      const light = this.lightAt(event.point.x, event.point.y, 14);
      if (light) return this.onPick(light);
      const town = this.townAt(event.point.x, event.point.y);
      if (town) return this.onTown?.(town.place);
      this.onBlank?.();
    });
    map.on('mousemove', (event) => {
      if (!this.onPick) return;
      const light = this.lightAt(event.point.x, event.point.y);
      const town = light ? null : this.townAt(event.point.x, event.point.y);
      map.getCanvas().style.cursor = light || town ? 'pointer' : '';
      if (light === this.hovered) return;
      this.hovered = light;
      this.onHover?.(light, event.point);
    });
    map.on('mouseout', () => {
      if (!this.hovered) return;
      this.hovered = null;
      this.onHover?.(null, { x: 0, y: 0 });
    });
    for (const type of ['mousedown', 'touchstart', 'wheel', 'keydown'] as const) {
      map.getCanvas().addEventListener(type, this.stopOrbit, { passive: true });
    }
    window.addEventListener('resize', this.onResize);

    this.interactive(false);
    this.drawStars();
    this.raf = requestAnimationFrame(this.frame);
  }

  private source(id: string): GeoJSONSource {
    return this.map.getSource(id) as GeoJSONSource;
  }

  /**
   * True once the stage is torn down. The layout that owns the stage unmounts before the page
   * inside it, so a page's cleanup still calls in here; every call below is then a no-op.
   */
  get gone(): boolean {
    return this.dead;
  }

  /** The lit record under a point of the map, with a little room: a light is a few pixels wide. */
  lightAt(x: number, y: number, reach = 8): Light | null {
    if (this.dead) return null;
    // A light drawn at no size is still found by the query: one whose year has not come, one a
    // list has put out, and at street level one placed only to a town.
    const street = this.map.getZoom() >= 12.5;
    const hit = this.map
      .queryRenderedFeatures(
        [
          [x - reach, y - reach],
          [x + reach, y + reach],
        ],
        { layers: [NIGHT_LIGHT_LAYER] },
      )
      .find(
        (feature) =>
          feature.state.on && !feature.state.out && (!street || feature.properties.p >= SITED_RANK),
      );
    return hit ? (this.lights[Number(hit.properties.i)] ?? null) : null;
  }

  /** The town count under a point of the map: the town's name and how many records it stands for. */
  townAt(x: number, y: number): { place: string; n: number } | null {
    if (this.dead) return null;
    const hit = this.map.queryRenderedFeatures([x, y], { layers: [NIGHT_TOWN_LAYER] })[0];
    return hit ? { place: String(hit.properties.place), n: Number(hit.properties.n) } : null;
  }

  /** The page's own per-frame work (the journey's camera). One driver at a time. */
  setDriver(driver: ((now: number, dt: number) => void) | null): void {
    this.driver = driver;
  }

  /** Whether the reader steers the map. Off, the canvas takes no focus and no gesture. */
  interactive(yes: boolean): void {
    if (this.dead) return;
    for (const handler of HANDLERS) this.map[handler][yes ? 'enable' : 'disable']();
    // Only the canvas leaves the tab order and the accessibility tree: the attribution control
    // beside it is a licence notice and stays reachable.
    const canvas = this.map.getCanvas();
    canvas.tabIndex = yes ? 0 : -1;
    if (yes) canvas.removeAttribute('aria-hidden');
    else canvas.setAttribute('aria-hidden', 'true');
    this.els.mapBox.style.pointerEvents = yes ? 'auto' : 'none';
  }

  /** Light every record whose history had begun by `year`. Returns how many are on. */
  setYear(year: number): number {
    if (this.dead) return this.lit;
    const want = countBy(this.years, year);
    while (this.lit < want) {
      this.map.setFeatureState({ source: 'rec', id: this.order[this.lit]! + 1 }, { on: true });
      this.lit += 1;
    }
    while (this.lit > want) {
      this.lit -= 1;
      this.map.setFeatureState({ source: 'rec', id: this.order[this.lit]! + 1 }, { on: false });
    }
    return this.lit;
  }

  /** The timeline lit to `year`; `u` is how far along the scrub is. Returns the bar's own line. */
  ribbonAt(u: number, year: number): string {
    this.els.ribbon.style.setProperty('--u', clamp(u).toFixed(4));
    if (!this.selected && this.ribbonYear) setText(this.ribbonYear, u >= 1 ? 'To today' : year);
    const k = u >= 1 ? BUCKET_STARTS.length : bucketOf(year) + 1;
    if (k !== this.barsOn) {
      this.barsOn = k;
      this.bars.forEach((bar, i) => bar.classList.toggle('is-on', i < k));
    }
    return u >= 1
      ? ''
      : `+${(this.hist[k - 1] ?? 0).toLocaleString('en-US')} ${bucketWords(k - 1)}`;
  }

  /**
   * Narrow the map to the records a list holds: every other light goes out. `null` gives the
   * whole archive back.
   */
  only(ids: ReadonlySet<string> | null): void {
    if (this.dead || (!ids && !this.narrowed)) return;
    this.narrowed = !!ids;
    // A town count is of the whole archive, so a narrowed list does not show it.
    for (const id of [NIGHT_TOWN_LAYER, 'town-count', 'town-label'])
      this.map.setLayoutProperty(id, 'visibility', ids ? 'none' : 'visible');
    for (const light of this.lights) {
      this.map.setFeatureState(
        { source: 'rec', id: light.i + 1 },
        { out: ids ? !ids.has(light.id) : false, held: ids ? ids.has(light.id) : false },
      );
    }
  }

  /** A page takes the timeline as its decade filter: a step, by its place on the axis. */
  decadeInput(pick: ((bucket: number) => void) | null): void {
    this.onDecade = pick;
    this.els.ribbon.classList.toggle('is-input', !!pick);
  }

  /** The timeline lit for a span of years, as it is for a chosen record. `null` lights it all. */
  showEra(span: Pick<Light, 'first' | 'last'> | null): void {
    this.focusEra(span);
    // A span is a filter here, not one record's life.
    if (this.ribbonLabel) setText(this.ribbonLabel, 'Records by decade');
  }

  /** With a record chosen the timeline lights only its decades, so a place is also placed in time. */
  private focusEra(light: Pick<Light, 'first' | 'last'> | null): void {
    const from = light?.first ? bucketOf(light.first) : -1;
    const to = light?.first ? bucketOf(light.last) : -2;
    this.els.ribbon.classList.toggle('is-focus', from >= 0);
    this.bars.forEach((bar, i) => bar.classList.toggle('is-era', i >= from && i <= to));
    if (this.ribbonLabel)
      setText(this.ribbonLabel, from >= 0 ? 'On the record' : 'Records by decade');
    if (this.ribbonYear) {
      if (light) setText(this.ribbonYear, from >= 0 ? eraLabel(light) : 'No date on record');
      else setText(this.ribbonYear, 'To today');
    }
  }

  /**
   * Choose a record: a shaft of light for a known site, a dashed area on the ground when the
   * record is only that precise, and nothing sharper than what is stored.
   */
  select(light: Light | null): void {
    if (this.dead) return;
    if (this.selected === light) return;
    this.selected = light;
    this.orbiting = false;
    this.focusEra(light);
    const exact = light !== null && hasBeam(light.rank);
    this.source('sel').setData(
      light && exact
        ? {
            type: 'Feature',
            properties: { color: light.quiet ? NIGHT.quiet : NIGHT.warm },
            geometry: { type: 'Point', coordinates: [light.c[0], light.c[1]] },
          }
        : EMPTY,
    );
    if (!light) {
      this.pulse.remove();
      this.beams = this.nearBeams;
      this.drawBeams(1);
      this.source('area').setData(EMPTY);
      return;
    }
    this.pulseEl.classList.toggle('is-quiet', light.quiet);
    this.pulse.setLngLat([light.c[0], light.c[1]]).addTo(this.map);
    const main: Beam[] = exact
      ? [
          {
            c: light.c,
            h: light.quiet ? 55 : 110,
            color: light.quiet ? NIGHT.paper : NIGHT.sand,
            main: true,
          },
        ]
      : [];
    this.beams = main.concat(this.nearBeams.filter((beam) => beam.c !== light.c));
    const meters = AREA_METERS[light.rank];
    this.source('area').setData(
      meters ? { type: 'FeatureCollection', features: [disc(light.c, meters, {})] } : EMPTY,
    );
    this.beamT0 = performance.now();
    this.drawBeams(this.still ? 1 : 0);
  }

  /** Short shafts on the known sites in a nearby list, so the list and the map say the same thing. */
  setNear(lights: readonly Light[]): void {
    if (this.dead) return;
    this.nearBeams = lights
      .filter((light) => hasBeam(light.rank))
      .map((light) => ({
        c: light.c,
        h: light.quiet ? 26 : 42,
        color: light.quiet ? NIGHT.paper : NIGHT.sand,
      }));
    if (!this.selected) {
      this.beams = this.nearBeams;
      this.drawBeams(1);
    }
  }

  private drawBeams(k: number): void {
    this.source('beam').setData({
      type: 'FeatureCollection',
      features: this.beams.flatMap((beam) => {
        const h = beam.h * (beam.main ? k : 1);
        return [
          disc(beam.c, 2.6, { h, halo: 0 }, 10),
          disc(beam.c, 7.5, { h, halo: 1, color: beam.color }, 16),
        ];
      }),
    });
  }

  /** "You are here": a paper-white dot no record light resembles. `null` takes it away. */
  setMe(c: LngLat | null): void {
    if (this.dead) return;
    if (c) this.me.setLngLat([c[0], c[1]]).addTo(this.map);
    else this.me.remove();
  }

  /** The line between the journey's stops, and how much of it is drawn. */
  setRoute(points: readonly LngLat[] | null): void {
    if (this.dead) return;
    this.source('route').setData(
      points && points.length > 1
        ? {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: points.map((p) => [p[0], p[1]]) },
          }
        : EMPTY,
    );
  }
  setRouteProgress(p: number): void {
    if (this.dead) return;
    this.map.setPaintProperty('route', 'line-gradient', [
      'step',
      ['line-progress'],
      NIGHT.sand,
      clamp(p, 0.0001, 0.9999),
      'rgba(0,0,0,0)',
    ]);
  }

  /** Which caption is about which record. The line between them is drawn each frame. */
  tie(card: HTMLElement | null, light: Light | null, vis: number): void {
    this.tied = { card, light, vis };
  }

  private drawTie(): void {
    const { card, light, vis } = this.tied;
    const { tether } = this.els;
    if (!card || !light || vis < 0.05 || !this.tetherPath || !this.tetherDot) {
      tether.style.opacity = '0';
      return;
    }
    const p = this.map.project([light.c[0], light.c[1]]);
    const r = card.getBoundingClientRect();
    const hidden =
      (p.x > r.left - 14 && p.x < r.right + 14 && p.y > r.top - 14 && p.y < r.bottom + 14) ||
      p.x < 0 ||
      p.y < 0 ||
      p.x > window.innerWidth ||
      p.y > window.innerHeight;
    const h = (card.querySelector('h2') ?? card).getBoundingClientRect();
    const a = isPhone()
      ? [r.left + 40, r.top]
      : [r.right, clamp((h.top + h.bottom) / 2, r.top + 24, r.bottom - 24)];
    const b = isPhone() ? [a[0]!, a[1]! - 24] : [a[0]! + 34, a[1]!];
    const at = (n: number | undefined) => (n ?? 0).toFixed(1);
    this.tetherPath.setAttribute(
      'd',
      `M${at(a[0])} ${at(a[1])}L${at(b[0])} ${at(b[1])}L${p.x.toFixed(1)} ${p.y.toFixed(1)}`,
    );
    this.tetherPath.style.strokeDashoffset = String(this.still ? 0 : 1 - vis);
    this.tetherDot.setAttribute('cx', at(a[0]));
    this.tetherDot.setAttribute('cy', at(a[1]));
    tether.style.opacity = String(hidden ? 0 : vis);
    // The edge of the caption that faces the record's light catches it.
    const angle = Math.atan2(p.x - (r.left + r.width / 2), r.top + r.height / 2 - p.y) / RAD;
    card.style.setProperty('--a', `${angle.toFixed(1)}deg`);
    card.style.setProperty('--lit', hidden ? '0' : vis.toFixed(2));
  }

  private drawStars(): void {
    for (const [canvas, k] of [
      [this.els.stars, 1.12],
      [this.els.horizonStars, 1],
    ] as const) {
      const d = Math.min(window.devicePixelRatio, 2);
      const w = (canvas.width = Math.round(window.innerWidth * k * d));
      const h = (canvas.height = Math.round(window.innerHeight * k * d));
      const g = canvas.getContext('2d');
      if (!g) continue;
      // Seeded: the same sky on every load.
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const count = Math.round((window.innerWidth * window.innerHeight) / 2300);
      for (let i = 0; i < count; i += 1) {
        const tone = rnd();
        const radius = (0.35 + rnd() ** 3 * 1.25) * d;
        g.fillStyle = tone < 0.1 ? '#ffd9b0' : tone < 0.26 ? '#bcd0ff' : '#f4efe5';
        g.globalAlpha = 0.16 + rnd() ** 2 * 0.78;
        g.beginPath();
        g.arc(rnd() * w, rnd() * h, radius, 0, 7);
        g.fill();
      }
    }
  }

  private readonly frame = (now: number): void => {
    if (this.dead) return;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.asleep) {
      this.raf = requestAnimationFrame(this.frame);
      return;
    }
    const { map, els } = this;
    this.driver?.(now, dt);
    if (this.orbiting && !this.still) map.setBearing(map.getBearing() + dt * 2);
    this.drawTie();

    const bearing = map.getBearing();
    const pad = nightPadding();
    document.documentElement.style.setProperty('--night-north', `${(-bearing).toFixed(1)}deg`);
    els.stars.style.transform = `translate3d(${(Math.sin(bearing * RAD) * -3.5).toFixed(2)}%,${((map.getPitch() / 80) * 3).toFixed(2)}%,0)`;
    els.root.style.setProperty(
      '--hz',
      `${horizonY(window.innerHeight, map.getPitch(), Number(pad.top ?? 0), Number(pad.bottom ?? 0)).toFixed(1)}px`,
    );
    els.root.style.setProperty('--sky', smooth(9, 12, map.getZoom()).toFixed(2));
    if ((this.tick += 1) % 6 === 0) {
      const c = map.getCenter();
      nightReadout.set({
        name: this.selected ? this.selected.place : this.whereName(),
        coords: `${Math.abs(c.lat).toFixed(2)}°${c.lat < 0 ? 'S' : 'N'} ${Math.abs(c.lng).toFixed(2)}°${c.lng < 0 ? 'W' : 'E'}`,
      });
    }
    if (!this.still) {
      map.setPaintProperty('rec-glow', 'circle-opacity', 0.3 + 0.07 * Math.sin(now / 1400));
    }
    if (this.beams.length > 0 && this.beamT0) {
      const k = clamp((now - this.beamT0) / 900);
      this.drawBeams(1 - (1 - k) ** 3);
      if (k >= 1) this.beamT0 = 0;
    }
    this.raf = requestAnimationFrame(this.frame);
  };

  destroy(): void {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    document.documentElement.style.removeProperty('--night-north');
    nightReadout.set({ name: 'United States', coords: '' });
    this.pulse.remove();
    this.me.remove();
    this.map.remove();
  }
}

function setText(el: HTMLElement, value: string | number): void {
  const text = String(value);
  if (el.textContent !== text) el.textContent = text;
}

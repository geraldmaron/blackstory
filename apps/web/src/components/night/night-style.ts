/**
 * The night world's map style (docs/ui/redesign-2026-12.md section 8).
 *
 * Cool color is the world: sky, water, relief, distance. Warm color is a record, and nothing else
 * on the map is warm except the major roads, kept faint. A record is one light; a known site gets
 * a shaft, a neighborhood or campus a dashed area on the ground, and a record placed only at a
 * city or county gets no light at street level.
 */
import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';
import {
  OPENFREEMAP_GLYPHS_URL,
  OPENFREEMAP_TILE_SOURCE_URL,
} from '../../lib/map-experience/dignity-style';
import { EXACT_RANK, SITED_RANK } from '../../lib/night/lights';

/**
 * Open terrain tiles for the relief at country scale: a second outside host, which learns the
 * tile coordinates in view above zoom 11 only. Allowed in `lib/web-security/csp.ts`. Whether to
 * keep, proxy or self-host it is the owner's call (redesign-2026-12.md section 12).
 */
export const NIGHT_TERRAIN_HOST = 'https://tiles.mapterhorn.com';

export const NIGHT = {
  copper: '#d07a32',
  sand: '#E9BF85',
  paper: '#F4EFE5',
  quiet: '#aab4cc',
  warm: '#ff9a4d',
} as const;

const SRC = 'ofm';
const FONT = ['Noto Sans Regular'];
const NAME: ExpressionSpecification = ['coalesce', ['get', 'name_en'], ['get', 'name']];
// Lit by its year, and not left out of the set a list has narrowed the map to (`NightEngine.only`).
const on: ExpressionSpecification = [
  'all',
  ['boolean', ['feature-state', 'on'], false],
  ['!', ['boolean', ['feature-state', 'out'], false]],
];
const sited: ExpressionSpecification = ['>=', ['get', 'p'], SITED_RANK];
/** A light's radius once its decade has come: `a` when lit, nothing before. */
// A light a narrowed list holds is drawn larger, so a short list is not lost on a wide map.
const held: ExpressionSpecification = ['boolean', ['feature-state', 'held'], false];
const lit = (a: number): ExpressionSpecification => ['case', held, a * 1.9, a];
const r = (a: number): ExpressionSpecification => ['case', on, lit(a), 0];
/** At street level only a record with a real site or area is a light. */
const rSited = (a: number): ExpressionSpecification => ['case', ['all', on, sited], lit(a), 0];
const zoomed = (...stops: (number | ExpressionSpecification)[]): ExpressionSpecification =>
  ['interpolate', ['linear'], ['zoom'], ...stops] as ExpressionSpecification;
const COOL: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['coalesce', ['get', 'render_height'], 6],
  0,
  '#20263a',
  30,
  '#2d3650',
  120,
  '#475376',
  300,
  '#65739b',
];
const EMPTY = { type: 'FeatureCollection', features: [] } as const;

export const NIGHT_LIGHT_LAYER = 'rec-core';
export const NIGHT_TOWN_LAYER = 'town-ring';

export function buildNightStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'BlackStory night',
    projection: { type: 'globe' },
    glyphs: OPENFREEMAP_GLYPHS_URL,
    sources: {
      [SRC]: {
        type: 'vector',
        url: OPENFREEMAP_TILE_SOURCE_URL,
        attribution:
          '<a href="https://openfreemap.org">OpenFreeMap</a> · <a href="https://www.openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
      dem: {
        type: 'raster-dem',
        tiles: [`${NIGHT_TERRAIN_HOST}/{z}/{x}/{y}.webp`],
        encoding: 'terrarium',
        tileSize: 512,
        maxzoom: 11,
        // North America only: the far north has no tiles.
        bounds: [-170, 5, -50, 72],
        attribution: '<a href="https://mapterhorn.com/attribution">© Mapterhorn</a>',
      },
      area: { type: 'geojson', data: EMPTY },
      beam: { type: 'geojson', data: EMPTY },
      rec: { type: 'geojson', data: EMPTY },
      sel: { type: 'geojson', data: EMPTY },
      town: { type: 'geojson', data: EMPTY },
      route: { type: 'geojson', lineMetrics: true, data: EMPTY },
    },
    // Indigo overhead and an ember band where city light meets the sky.
    sky: {
      'sky-color': '#050919',
      'horizon-color': '#7a4630',
      'fog-color': '#1a2242',
      'sky-horizon-blend': 0.55,
      'horizon-fog-blend': 0.8,
      'fog-ground-blend': 0.32,
      'atmosphere-blend': zoomed(0, 0.9, 4.5, 0.8, 7, 0),
    },
    // The light sits to the right, so text on the left rests on the night side.
    light: { anchor: 'viewport', color: '#ffe3c2', intensity: 0.62, position: [1.3, 110, 60] },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#0a0c14' } },
      {
        id: 'relief',
        type: 'color-relief',
        source: 'dem',
        maxzoom: 11,
        paint: {
          'color-relief-opacity': zoomed(7, 1, 10.5, 0),
          'color-relief-color': [
            'interpolate',
            ['linear'],
            ['elevation'],
            0,
            '#0a0d17',
            150,
            '#0e111b',
            500,
            '#15161d',
            1200,
            '#211c1f',
            2200,
            '#33282a',
            3600,
            '#4a3a36',
          ],
        },
      },
      {
        id: 'hills',
        type: 'hillshade',
        source: 'dem',
        maxzoom: 11,
        paint: {
          'hillshade-shadow-color': '#01020a',
          'hillshade-highlight-color': 'rgba(150,178,255,.3)',
          'hillshade-accent-color': '#04050d',
          'hillshade-illumination-direction': 315,
          'hillshade-exaggeration': zoomed(3, 0.65, 8, 0.5, 10.5, 0),
        },
      },
      {
        id: 'landcover',
        type: 'fill',
        source: SRC,
        'source-layer': 'landcover',
        paint: {
          'fill-color': [
            'match',
            ['get', 'class'],
            'wood',
            '#0a1814',
            'grass',
            '#0d1716',
            'wetland',
            '#08151c',
            'farmland',
            '#12131a',
            'ice',
            '#1a2130',
            '#0e1018',
          ],
          'fill-opacity': zoomed(4, 0.45, 12, 0.85),
        },
      },
      {
        id: 'landuse',
        type: 'fill',
        source: SRC,
        'source-layer': 'landuse',
        minzoom: 9,
        paint: {
          'fill-color': [
            'match',
            ['get', 'class'],
            ['residential', 'suburb', 'neighbourhood'],
            '#11141f',
            ['commercial', 'retail'],
            '#171a2b',
            'industrial',
            '#131522',
            ['school', 'university', 'college', 'hospital'],
            '#161a29',
            ['cemetery', 'stadium', 'pitch'],
            '#0e1816',
            '#10121b',
          ],
          'fill-opacity': 0.9,
        },
      },
      {
        id: 'water',
        type: 'fill',
        source: SRC,
        'source-layer': 'water',
        paint: { 'fill-color': zoomed(3, '#040817' as never, 12, '#06102a' as never) },
      },
      {
        id: 'shore',
        type: 'line',
        source: SRC,
        'source-layer': 'water',
        paint: {
          'line-color': 'rgba(120,160,240,.3)',
          'line-width': zoomed(3, 0.5, 12, 1.4),
          'line-blur': zoomed(3, 1, 12, 4),
        },
      },
      {
        id: 'park',
        type: 'fill',
        source: SRC,
        'source-layer': 'park',
        minzoom: 9,
        paint: { 'fill-color': '#0c1a17', 'fill-opacity': 0.9 },
      },
      {
        id: 'state',
        type: 'line',
        source: SRC,
        'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 4], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': 'rgba(244,239,229,.15)', 'line-width': zoomed(3, 0.5, 9, 1.2) },
      },
      {
        id: 'country',
        type: 'line',
        source: SRC,
        'source-layer': 'boundary',
        filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
        paint: { 'line-color': 'rgba(244,239,229,.3)', 'line-width': 0.9 },
      },
      {
        id: 'road-minor',
        type: 'line',
        source: SRC,
        'source-layer': 'transportation',
        minzoom: 12,
        filter: [
          'in',
          ['get', 'class'],
          ['literal', ['minor', 'service', 'tertiary', 'secondary']],
        ],
        layout: { 'line-cap': 'round' },
        paint: {
          'line-color': 'rgba(255,222,186,.17)',
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, 0.4, 16, 3.5, 18, 10],
        },
      },
      {
        id: 'road-major-glow',
        type: 'line',
        source: SRC,
        'source-layer': 'transportation',
        minzoom: 9,
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
        paint: {
          'line-color': 'rgba(208,122,50,.2)',
          'line-blur': ['interpolate', ['exponential', 1.6], ['zoom'], 9, 2, 16, 14],
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 9, 2.5, 12, 6, 16, 22],
        },
      },
      {
        id: 'road-major',
        type: 'line',
        source: SRC,
        'source-layer': 'transportation',
        minzoom: 6,
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
        layout: { 'line-cap': 'round' },
        paint: {
          'line-color': zoomed(
            6,
            'rgba(214,129,73,.26)' as never,
            13,
            'rgba(232,150,88,.62)' as never,
          ),
          'line-width': [
            'interpolate',
            ['exponential', 1.6],
            ['zoom'],
            6,
            0.4,
            12,
            1.6,
            16,
            6,
            18,
            14,
          ],
        },
      },
      {
        id: 'area',
        type: 'fill',
        source: 'area',
        paint: { 'fill-color': NIGHT.sand, 'fill-opacity': 0.1 },
      },
      {
        id: 'area-line',
        type: 'line',
        source: 'area',
        paint: {
          'line-color': NIGHT.sand,
          'line-opacity': 0.7,
          'line-width': 1.2,
          'line-dasharray': [2, 3],
        },
      },
      {
        id: 'route',
        type: 'line',
        source: 'route',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-width': 2.5,
          'line-blur': 0.6,
          'line-gradient': ['step', ['line-progress'], NIGHT.sand, 0, 'rgba(0,0,0,0)'],
        },
      },
      {
        id: 'rec-glow',
        type: 'circle',
        source: 'rec',
        filter: ['==', ['get', 's'], 0],
        paint: {
          'circle-color': NIGHT.copper,
          'circle-blur': 1,
          'circle-opacity': 0.32,
          'circle-pitch-alignment': 'map',
          'circle-pitch-scale': 'map',
          'circle-radius': zoomed(
            1,
            r(2),
            4,
            r(5),
            8,
            r(12),
            11.5,
            r(22),
            13,
            rSited(34),
            16.5,
            rSited(70),
          ),
        },
      },
      {
        id: 'rec-quiet',
        type: 'circle',
        source: 'rec',
        filter: ['==', ['get', 's'], 1],
        paint: {
          'circle-color': '#b9bec8',
          'circle-blur': 1,
          'circle-opacity': 0.22,
          'circle-pitch-alignment': 'map',
          'circle-pitch-scale': 'map',
          'circle-radius': zoomed(
            1,
            r(2),
            4,
            r(4),
            8,
            r(9),
            11.5,
            r(16),
            13,
            rSited(26),
            16.5,
            rSited(50),
          ),
        },
      },
      {
        id: 'building',
        type: 'fill-extrusion',
        source: SRC,
        'source-layer': 'building',
        minzoom: 13,
        filter: ['!=', ['get', 'hide_3d'], true],
        paint: {
          'fill-extrusion-color': COOL,
          'fill-extrusion-height': zoomed(13, 0, 14.3, ['coalesce', ['get', 'render_height'], 6]),
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.94,
        },
      },
      {
        // Drawn after the buildings, so the chosen record throws a pool of light on them.
        id: 'sel-glow',
        type: 'circle',
        source: 'sel',
        paint: {
          'circle-color': ['get', 'color'],
          'circle-blur': 1,
          'circle-opacity': 0.34,
          'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 12, 30, 15, 120, 17, 300],
        },
      },
      {
        id: 'beam',
        type: 'fill-extrusion',
        source: 'beam',
        filter: ['==', ['get', 'halo'], 0],
        paint: {
          'fill-extrusion-color': '#fff0d9',
          'fill-extrusion-height': ['get', 'h'],
          'fill-extrusion-opacity': 0.95,
          'fill-extrusion-vertical-gradient': false,
        },
      },
      {
        id: 'beam-halo',
        type: 'fill-extrusion',
        source: 'beam',
        filter: ['==', ['get', 'halo'], 1],
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['get', 'h'],
          'fill-extrusion-opacity': 0.26,
          'fill-extrusion-vertical-gradient': false,
        },
      },
      {
        id: 'rec-bloom',
        type: 'circle',
        source: 'rec',
        minzoom: 12.5,
        filter: ['==', ['get', 's'], 0],
        paint: {
          'circle-color': '#ffb066',
          'circle-blur': 1,
          'circle-opacity': 0.36,
          'circle-radius': zoomed(12.5, rSited(14), 16.5, rSited(48)),
        },
      },
      {
        id: NIGHT_LIGHT_LAYER,
        type: 'circle',
        source: 'rec',
        paint: {
          'circle-color': ['case', ['==', ['get', 's'], 1], NIGHT.paper, '#ffdcb3'],
          'circle-radius': zoomed(
            1,
            r(0.7),
            4,
            r(1.6),
            8,
            r(3.2),
            11.5,
            r(4.6),
            13,
            rSited(5.4),
            16.5,
            rSited(7.5),
          ),
        },
      },
      {
        // A record placed only to a town or county is not a spot on a street. At street level
        // those are one ring at the town's center with their count, never separate dots.
        id: NIGHT_TOWN_LAYER,
        type: 'circle',
        source: 'town',
        minzoom: 12,
        paint: {
          'circle-radius': 15,
          'circle-color': 'rgba(8,9,12,.72)',
          'circle-stroke-color': NIGHT.sand,
          'circle-stroke-width': 1.5,
        },
      },
      {
        id: 'town-count',
        type: 'symbol',
        source: 'town',
        minzoom: 12,
        layout: {
          'text-field': ['to-string', ['get', 'n']],
          'text-font': FONT,
          'text-size': 13,
          'text-allow-overlap': true,
        },
        paint: { 'text-color': NIGHT.paper },
      },
      {
        id: 'town-label',
        type: 'symbol',
        source: 'town',
        minzoom: 12,
        layout: {
          'text-field': ['get', 'label'],
          'text-font': FONT,
          'text-size': 11.5,
          'text-anchor': 'top',
          'text-offset': [0, 1.7],
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': NIGHT.paper,
          'text-halo-color': 'rgba(8,9,12,.9)',
          'text-halo-width': 1.2,
        },
      },
      {
        id: 'place-state',
        type: 'symbol',
        source: SRC,
        'source-layer': 'place',
        minzoom: 4.4,
        maxzoom: 7,
        filter: ['==', ['get', 'class'], 'state'],
        layout: {
          'text-field': NAME,
          'text-font': FONT,
          'text-size': 10,
          'text-transform': 'uppercase',
          'text-letter-spacing': 0.2,
          'text-max-width': 7,
        },
        paint: {
          'text-color': 'rgba(244,239,229,.34)',
          'text-halo-color': 'rgba(8,9,12,.8)',
          'text-halo-width': 1,
        },
      },
      {
        id: 'place-city',
        type: 'symbol',
        source: SRC,
        'source-layer': 'place',
        minzoom: 5,
        filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'suburb', 'neighbourhood']]],
        layout: {
          'text-field': NAME,
          'text-font': FONT,
          'text-size': zoomed(5, 10.5, 12, 14),
          'text-letter-spacing': 0.05,
          'text-max-width': 8,
          'symbol-sort-key': ['coalesce', ['get', 'rank'], 20],
        },
        paint: {
          'text-color': 'rgba(244,239,229,.6)',
          'text-halo-color': 'rgba(8,9,12,.9)',
          'text-halo-width': 1.2,
        },
      },
      {
        id: 'road-name',
        type: 'symbol',
        source: SRC,
        'source-layer': 'transportation_name',
        minzoom: 15,
        layout: {
          'symbol-placement': 'line',
          'text-field': NAME,
          'text-font': FONT,
          'text-size': 10.5,
          'text-letter-spacing': 0.06,
        },
        paint: {
          'text-color': 'rgba(244,239,229,.46)',
          'text-halo-color': 'rgba(8,9,12,.9)',
          'text-halo-width': 1,
        },
      },
      {
        // A light always has a name at street level (color is never the only signal).
        id: 'rec-label',
        type: 'symbol',
        source: 'rec',
        minzoom: 14,
        filter: sited,
        layout: {
          'text-field': ['get', 'n'],
          'text-font': FONT,
          'text-size': 12,
          'text-anchor': 'top',
          'text-offset': [0, 0.9],
          'text-max-width': 9,
          'text-optional': true,
        },
        paint: {
          'text-color': NIGHT.paper,
          'text-halo-color': 'rgba(8,9,12,.92)',
          'text-halo-width': 1.4,
        },
      },
    ],
  };
}

/** Whether a light gets a shaft: only a known site does. */
export const hasBeam = (rank: number): boolean => rank >= EXACT_RANK;

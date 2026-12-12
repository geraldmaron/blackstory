/**
 * Clean-sheet MapLibre 3D style for the `/_studio` Savannah architectural map.
 * Anchored strictly to the BlackStory brand palette: Ink `#0C0C0C`, Archive Paper `#F7F3EE`,
 * Sand `#E9BF85`, Copper `#D68149`, Mahogany `#861701`.
 */
import type { ExpressionSpecification, StyleSpecification } from 'maplibre-gl';
import {
  OPENFREEMAP_GLYPHS_URL,
  OPENFREEMAP_TILE_SOURCE_URL,
} from '../../lib/map-experience/dignity-style';
import { NIGHT_TERRAIN_HOST } from '../night/night-style';

const SRC = 'ofm';
const FONT = ['Noto Sans Regular'];
const NAME: ExpressionSpecification = ['coalesce', ['get', 'name_en'], ['get', 'name']];
const EMPTY = { type: 'FeatureCollection', features: [] } as const;

const zoomed = (...stops: (number | ExpressionSpecification)[]): ExpressionSpecification =>
  ['interpolate', ['linear'], ['zoom'], ...stops] as ExpressionSpecification;

const BUILDING_TONE: ExpressionSpecification = [
  'interpolate',
  ['linear'],
  ['coalesce', ['get', 'render_height'], 8],
  0,
  '#1C1714',
  18,
  '#29201B',
  45,
  '#3D2E25',
  110,
  '#5A4134',
];

export function buildStudioMapStyle(): StyleSpecification {
  return {
    version: 8,
    name: 'BlackStory Studio Savannah 3D',
    glyphs: OPENFREEMAP_GLYPHS_URL,
    sources: {
      [SRC]: {
        type: 'vector',
        url: OPENFREEMAP_TILE_SOURCE_URL,
        attribution:
          '<a href="https://openfreemap.org">OpenFreeMap</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
      dem: {
        type: 'raster-dem',
        tiles: [`${NIGHT_TERRAIN_HOST}/{z}/{x}/{y}.webp`],
        encoding: 'terrarium',
        tileSize: 512,
        maxzoom: 11,
        bounds: [-170, 5, -50, 72],
      },
      'studio-primary': { type: 'geojson', data: EMPTY },
      'studio-nearby': { type: 'geojson', data: EMPTY },
      'studio-arc': { type: 'geojson', lineMetrics: true, data: EMPTY },
      'studio-beam': { type: 'geojson', data: EMPTY },
    },
    sky: {
      'sky-color': '#0C0C0C',
      'horizon-color': '#5C2210',
      'fog-color': '#18110E',
      'sky-horizon-blend': 0.55,
      'horizon-fog-blend': 0.72,
      'fog-ground-blend': 0.35,
      'atmosphere-blend': zoomed(8, 0.65, 14, 0.25),
    },
    light: {
      anchor: 'viewport',
      color: '#E9BF85',
      intensity: 0.58,
      position: [1.25, 115, 58],
    },
    layers: [
      {
        id: 'studio-bg',
        type: 'background',
        paint: { 'background-color': '#0C0C0C' },
      },
      {
        id: 'studio-landuse',
        type: 'fill',
        source: SRC,
        'source-layer': 'landuse',
        minzoom: 9,
        paint: {
          'fill-color': [
            'match',
            ['get', 'class'],
            ['park', 'cemetery', 'grass', 'wood'],
            '#141511',
            ['residential', 'neighbourhood', 'suburb'],
            '#13100E',
            ['commercial', 'retail'],
            '#191411',
            '#110E0C',
          ],
          'fill-opacity': 0.92,
        },
      },
      {
        id: 'studio-park',
        type: 'fill',
        source: SRC,
        'source-layer': 'park',
        minzoom: 9,
        paint: {
          'fill-color': '#171913',
          'fill-opacity': 0.9,
        },
      },
      {
        id: 'studio-water',
        type: 'fill',
        source: SRC,
        'source-layer': 'water',
        paint: { 'fill-color': '#060606' },
      },
      {
        id: 'studio-shore',
        type: 'line',
        source: SRC,
        'source-layer': 'water',
        paint: {
          'line-color': 'rgba(214, 129, 73, 0.28)',
          'line-width': zoomed(9, 0.7, 15, 1.8),
          'line-blur': zoomed(9, 0.5, 15, 2.5),
        },
      },
      {
        id: 'studio-road-minor',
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
          'line-color': 'rgba(233, 191, 133, 0.16)',
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 12, 0.5, 16, 3.2, 18, 9],
        },
      },
      {
        id: 'studio-road-major',
        type: 'line',
        source: SRC,
        'source-layer': 'transportation',
        minzoom: 8,
        filter: ['in', ['get', 'class'], ['literal', ['motorway', 'trunk', 'primary']]],
        layout: { 'line-cap': 'round' },
        paint: {
          'line-color': zoomed(
            8,
            'rgba(214, 129, 73, 0.28)' as never,
            14,
            'rgba(233, 191, 133, 0.45)' as never,
          ),
          'line-width': ['interpolate', ['exponential', 1.6], ['zoom'], 8, 0.7, 13, 2.2, 16, 5.5],
        },
      },
      {
        id: 'studio-buildings',
        type: 'fill-extrusion',
        source: SRC,
        'source-layer': 'building',
        minzoom: 12.5,
        filter: ['!=', ['get', 'hide_3d'], true],
        paint: {
          'fill-extrusion-color': BUILDING_TONE,
          'fill-extrusion-height': zoomed(12.5, 0, 14.2, ['coalesce', ['get', 'render_height'], 8]),
          'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
          'fill-extrusion-opacity': 0.94,
        },
      },
      {
        id: 'studio-arc-glow',
        type: 'line',
        source: 'studio-arc',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-color': '#D68149',
          'line-width': 9,
          'line-blur': 7,
          'line-opacity': 0.42,
        },
      },
      {
        id: 'studio-arc-core',
        type: 'line',
        source: 'studio-arc',
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-width': 2.4,
          'line-gradient': [
            'interpolate',
            ['linear'],
            ['line-progress'],
            0,
            '#F7F3EE',
            0.35,
            '#E9BF85',
            0.85,
            '#D68149',
            1,
            '#F7F3EE',
          ],
        },
      },
      {
        id: 'studio-nearby-halo',
        type: 'circle',
        source: 'studio-nearby',
        paint: {
          'circle-color': ['case', ['boolean', ['get', 'active'], false], '#E9BF85', '#D68149'],
          'circle-radius': ['case', ['boolean', ['get', 'active'], false], 22, 11],
          'circle-blur': 0.85,
          'circle-opacity': ['case', ['boolean', ['get', 'active'], false], 0.55, 0.25],
        },
      },
      {
        id: 'studio-nearby-dot',
        type: 'circle',
        source: 'studio-nearby',
        paint: {
          'circle-color': ['case', ['boolean', ['get', 'active'], false], '#F7F3EE', '#E9BF85'],
          'circle-radius': ['case', ['boolean', ['get', 'active'], false], 6.5, 4.2],
          'circle-stroke-color': '#0C0C0C',
          'circle-stroke-width': 1.5,
        },
      },
      {
        id: 'studio-primary-pool',
        type: 'circle',
        source: 'studio-primary',
        paint: {
          'circle-color': '#D68149',
          'circle-radius': zoomed(10, 26, 15, 76, 17, 130),
          'circle-blur': 1,
          'circle-opacity': 0.36,
        },
      },
      {
        id: 'studio-beam-halo',
        type: 'fill-extrusion',
        source: 'studio-beam',
        filter: ['==', ['get', 'halo'], 1],
        paint: {
          'fill-extrusion-color': '#D68149',
          'fill-extrusion-height': ['get', 'h'],
          'fill-extrusion-opacity': 0.28,
          'fill-extrusion-vertical-gradient': false,
        },
      },
      {
        id: 'studio-beam-core',
        type: 'fill-extrusion',
        source: 'studio-beam',
        filter: ['==', ['get', 'halo'], 0],
        paint: {
          'fill-extrusion-color': '#F7F3EE',
          'fill-extrusion-height': ['get', 'h'],
          'fill-extrusion-opacity': 0.94,
          'fill-extrusion-vertical-gradient': false,
        },
      },
      {
        id: 'studio-primary-pin',
        type: 'circle',
        source: 'studio-primary',
        paint: {
          'circle-color': '#F7F3EE',
          'circle-radius': 7,
          'circle-stroke-color': '#D68149',
          'circle-stroke-width': 3,
        },
      },
      {
        id: 'studio-road-label',
        type: 'symbol',
        source: SRC,
        'source-layer': 'transportation_name',
        minzoom: 14.5,
        layout: {
          'symbol-placement': 'line',
          'text-field': NAME,
          'text-font': FONT,
          'text-size': 10,
          'text-letter-spacing': 0.08,
        },
        paint: {
          'text-color': 'rgba(247, 243, 238, 0.5)',
          'text-halo-color': 'rgba(12, 12, 12, 0.92)',
          'text-halo-width': 1.2,
        },
      },
      {
        id: 'studio-nearby-label',
        type: 'symbol',
        source: 'studio-nearby',
        minzoom: 10.5,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': FONT,
          'text-size': 11,
          'text-anchor': 'top',
          'text-offset': [0, 1],
          'text-max-width': 11,
          'text-optional': true,
        },
        paint: {
          'text-color': [
            'case',
            ['boolean', ['get', 'active'], false],
            '#F7F3EE',
            'rgba(233, 191, 133, 0.78)',
          ],
          'text-halo-color': 'rgba(12, 12, 12, 0.95)',
          'text-halo-width': 1.4,
        },
      },
      {
        id: 'studio-primary-label',
        type: 'symbol',
        source: 'studio-primary',
        layout: {
          'text-field': ['get', 'name'],
          'text-font': FONT,
          'text-size': 12.5,
          'text-anchor': 'bottom',
          'text-offset': [0, -1.2],
          'text-allow-overlap': true,
        },
        paint: {
          'text-color': '#F7F3EE',
          'text-halo-color': 'rgba(12, 12, 12, 0.96)',
          'text-halo-width': 1.8,
        },
      },
    ],
  };
}

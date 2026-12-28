/**
 * Remote immutable HTTPS media manifest for the 29 Blender invention exhibits.
 *
 * Stills are served from `https://blackstory.app` under content-digested folders (cached on
 * disk by `expo-image`); MP4 clips stream from the public R2 origin `https://media.blackstory.app`.
 * Zero binary bloat is added to the OTA JS bundle or IPA.
 */
import { CANONICAL_WEB_ORIGIN } from '@/features/entity/share';

export const EXHIBIT_VIDEO_ORIGIN = 'https://media.blackstory.app';

type RemoteInventionMediaEntry = {
  readonly stillsPath: string;
  readonly videoFile: string;
};

export const REMOTE_INVENTION_MEDIA: Readonly<Record<string, RemoteInventionMediaEntry>> =
  Object.freeze({
    'air-cooling-unit': {
      stillsPath: '/exhibits/air-cooling-unit-a8a4561dc875',
      videoFile: 'air-cooling-unit-a794cee886f2.mp4',
    },
    'bus-controller': {
      stillsPath: '/exhibits/bus-controller-db550a571346',
      videoFile: 'bus-controller-6af6ef564ae5.mp4',
    },
    'car-coupling': {
      stillsPath: '/exhibits/car-coupling-73d213ef7a1b',
      videoFile: 'car-coupling-0ac9e3df61dd.mp4',
    },
    'carbon-process': {
      stillsPath: '/exhibits/carbon-process-1768f26ef59a',
      videoFile: 'carbon-process-663613bbbd03.mp4',
    },
    'crop-product-processes': {
      stillsPath: '/exhibits/crop-product-processes-c4ca192b8c6a',
      videoFile: 'crop-product-processes-5ae9dfebd46b.mp4',
    },
    'dough-kneader-roller': {
      stillsPath: '/exhibits/dough-kneader-roller-0f779370ee52',
      videoFile: 'dough-kneader-roller-f3304c388fd7.mp4',
    },
    'dough-kneading-machine': {
      stillsPath: '/exhibits/dough-kneading-machine-5d758cde4ba4',
      videoFile: 'dough-kneading-machine-acabab1c21af.mp4',
    },
    'electret-microphone': {
      stillsPath: '/exhibits/electret-microphone-d331a9ad7ca9',
      videoFile: 'electret-microphone-019b0abede49.mp4',
    },
    'elevator-door': {
      stillsPath: '/exhibits/elevator-door-3c428d6de5f9',
      videoFile: 'elevator-door-5d49377cc429.mp4',
    },
    'far-uv-camera': {
      stillsPath: '/exhibits/far-uv-camera-2c3c0445dd54',
      videoFile: 'far-uv-camera-33bf8c7d53b4.mp4',
    },
    'gamma-electric-cell': {
      stillsPath: '/exhibits/gamma-electric-cell-a30cfb5806d6',
      videoFile: 'gamma-electric-cell-871945bf74a0.mp4',
    },
    'gong-signal-chair': {
      stillsPath: '/exhibits/gong-signal-chair-4b88a5f6ac0b',
      videoFile: 'gong-signal-chair-5efd2a5ee319.mp4',
    },
    hairbrush: {
      stillsPath: '/exhibits/hairbrush-8dc2df2c9699',
      videoFile: 'hairbrush-de98ff0c5cb5.mp4',
    },
    'home-security-system': {
      stillsPath: '/exhibits/home-security-system-8f86b8f6d0c4',
      videoFile: 'home-security-system-461a3fe62238.mp4',
    },
    'ice-cream-disher': {
      stillsPath: '/exhibits/ice-cream-disher-3543c5350cb1',
      videoFile: 'ice-cream-disher-f748f88815c2.mp4',
    },
    'illusion-transmitter': {
      stillsPath: '/exhibits/illusion-transmitter-0dfe6a684185',
      videoFile: 'illusion-transmitter-edfbad0d913b.mp4',
    },
    'ironing-board': {
      stillsPath: '/exhibits/ironing-board-bdfdb2b834fc',
      videoFile: 'ironing-board-67ec519be9d8.mp4',
    },
    'laserphaco-probe': {
      stillsPath: '/exhibits/laserphaco-probe-81a0f3657898',
      videoFile: 'laserphaco-probe-a8369ff5cc0c.mp4',
    },
    'multiple-effect-evaporator': {
      stillsPath: '/exhibits/multiple-effect-evaporator-2eb6f62fa0b1',
      videoFile: 'multiple-effect-evaporator-ff4a90d1e034.mp4',
    },
    'network-performance-monitoring': {
      stillsPath: '/exhibits/network-performance-monitoring-7c751e77c8c0',
      videoFile: 'network-performance-monitoring-46771f70b6a2.mp4',
    },
    'permanent-wave-machine': {
      stillsPath: '/exhibits/permanent-wave-machine-58e0e9860411',
      videoFile: 'permanent-wave-machine-5a4e2eb545f5.mp4',
    },
    planter: {
      stillsPath: '/exhibits/planter-78e15c0677a3',
      videoFile: 'planter-377a71b8d9c7.mp4',
    },
    'precision-resistor': {
      stillsPath: '/exhibits/precision-resistor-2220718c664f',
      videoFile: 'precision-resistor-51b6e05a462c.mp4',
    },
    'railway-telegraph': {
      stillsPath: '/exhibits/railway-telegraph-f3afa3e22528',
      videoFile: 'railway-telegraph-4acd02f82dc1.mp4',
    },
    'safety-hood': {
      stillsPath: '/exhibits/safety-hood-e693a5f60faf',
      videoFile: 'safety-hood-00ebc3a7f1a4.mp4',
    },
    'shoe-lasting-machine': {
      stillsPath: '/exhibits/shoe-lasting-machine-448e54faff6c',
      videoFile: 'shoe-lasting-machine-559c7d006e14.mp4',
    },
    'squirt-gun': {
      stillsPath: '/exhibits/squirt-gun-7882723e25c0',
      videoFile: 'squirt-gun-038e5f63864d.mp4',
    },
    'steam-lubricator': {
      stillsPath: '/exhibits/steam-lubricator-ff56bfa25fab',
      videoFile: 'steam-lubricator-94d0debf42de.mp4',
    },
    'striking-clock': {
      stillsPath: '/exhibits/striking-clock-3cf9fe2e2897',
      videoFile: 'striking-clock-3e6976531cd3.mp4',
    },
  });

export function remoteExhibitStillUri(exhibitId: string, stepId: string): string | undefined {
  const entry = REMOTE_INVENTION_MEDIA[exhibitId];
  if (!entry) return undefined;
  return `${CANONICAL_WEB_ORIGIN}${entry.stillsPath}/${stepId}.webp`;
}

export function remoteExhibitVideoUri(exhibitId: string): string | undefined {
  const entry = REMOTE_INVENTION_MEDIA[exhibitId];
  if (!entry) return undefined;
  return `${EXHIBIT_VIDEO_ORIGIN}/exhibits/${entry.videoFile}`;
}

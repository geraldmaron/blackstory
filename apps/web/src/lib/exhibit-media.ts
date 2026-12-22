// Static media only. The last segment includes the digest of the sorted names and bytes.
// proxy.test.ts checks the files and digest before a changed set can reuse an immutable URL.
import { INVENTION_MEDIA, INVENTION_VIDEO_ORIGIN } from './invention-exhibit-media';

export const ATLAS_MEDIA = '/exhibits/atlas-55dddddd67e7';
export const CABINET_MEDIA = '/exhibits/cabinet-bed-1e40075d65b3';
export const HAYTI_CORRIDOR_MEDIA = '/exhibits/hayti-corridor-de95dff68c38';
export const METHODOLOGY_MEDIA = '/exhibits/methodology-ce77e060d738';
export const PRESIDENTS_RELIEF_MEDIA = '/exhibits/presidents-relief-f260541a18e8';
export const TRAFFIC_SIGNAL_MEDIA = '/exhibits/traffic-signal-d3b220e47576';

const PRESIDENTS_RELIEF_FILES = [
  'coords.json',
  'dark-fiscal.webp',
  'light-fiscal.webp',
  ...Array.from({ length: 36 }, (_, i) => `dark-${String(i + 1).padStart(2, '0')}.webp`),
  ...Array.from({ length: 36 }, (_, i) => `light-${String(i + 1).padStart(2, '0')}.webp`),
];

export const EXHIBIT_MEDIA_BASE: Readonly<Record<string, string>> = {
  'hayti-corridor': HAYTI_CORRIDOR_MEDIA,
  'presidents-relief': PRESIDENTS_RELIEF_MEDIA,
  'traffic-signal': TRAFFIC_SIGNAL_MEDIA,
  ...Object.fromEntries(Object.entries(INVENTION_MEDIA).map(([id, { stills }]) => [id, stills])),
};

/** The clip for an exhibit, or nothing when it has none or its host is not live yet. */
export function exhibitVideoSrc(id: string, videoFile: string | undefined): string | undefined {
  if (!videoFile) return undefined;
  const clip = INVENTION_MEDIA[id]?.video;
  if (clip) return INVENTION_VIDEO_ORIGIN && `${INVENTION_VIDEO_ORIGIN}/exhibits/${clip}`;
  const base = EXHIBIT_MEDIA_BASE[id];
  return base && `${base}/${videoFile}`;
}

export const EXHIBIT_MEDIA = new Set([
  ...[
    'chapters.webp',
    'corrob-echo.webp',
    'corrob-independent.webp',
    'dot.webp',
    'none.webp',
    'ring.webp',
  ].map((file) => ATLAS_MEDIA + '/' + file),
  ...['bed.webp', 'cabinet-bed.mp4', 'desk.webp', 'opening.webp'].map(
    (file) => CABINET_MEDIA + '/' + file,
  ),
  ...['corridor.webp', 'district.webp', 'remnant.webp'].map(
    (file) => HAYTI_CORRIDOR_MEDIA + '/' + file,
  ),
  ...[
    'catalog-surfaces.webp',
    'corrob-echo.webp',
    'corrob-independent.webp',
    'verification-gates.webp',
  ].map((file) => METHODOLOGY_MEDIA + '/' + file),
  ...PRESIDENTS_RELIEF_FILES.map((file) => PRESIDENTS_RELIEF_MEDIA + '/' + file),
  ...['clearance.webp', 'flow.webp', 'reverse.webp', 'traffic-signal.mp4'].map(
    (file) => TRAFFIC_SIGNAL_MEDIA + '/' + file,
  ),
  ...Object.values(INVENTION_MEDIA).flatMap(({ stills, steps }) =>
    steps.map((step) => `${stills}/${step}.webp`),
  ),
]);

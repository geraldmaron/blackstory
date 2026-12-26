// Static media only. The last segment includes the digest of the sorted names and bytes.
// proxy.test.ts checks the files and digest before a changed set can reuse an immutable URL.
import {
  EXHIBIT_VIDEO_ORIGIN,
  INVENTION_MEDIA,
  TRAFFIC_SIGNAL_VIDEO,
} from './invention-exhibit-media';

export const ATLAS_MEDIA = '/exhibits/atlas-55dddddd67e7';
export const CABINET_MEDIA = '/exhibits/cabinet-bed-217a6fd5ab58';
export const HAYTI_CORRIDOR_MEDIA = '/exhibits/hayti-corridor-de95dff68c38';
export const LIVES_RELIEFS_MEDIA = '/exhibits/lives-reliefs-5b16ff4098e7';
export const METHODOLOGY_MEDIA = '/exhibits/methodology-ce77e060d738';
export const PRESIDENTS_RELIEF_MEDIA = '/exhibits/presidents-relief-fac769bc44ff';
export const TRAFFIC_SIGNAL_MEDIA = '/exhibits/traffic-signal-057ac9c50ded';

const PRESIDENTS_RELIEF_FILES = [
  'exhibit-kit.glb',
  'p-abraham-lincoln.webp',
  'p-andrew-jackson.webp',
  'p-andrew-johnson.webp',
  'p-barack-obama.webp',
  'p-benjamin-harrison.webp',
  'p-bill-clinton.webp',
  'p-calvin-coolidge.webp',
  'p-chester-a-arthur.webp',
  'p-donald-trump.webp',
  'p-dwight-d-eisenhower.webp',
  'p-franklin-d-roosevelt.webp',
  'p-franklin-pierce.webp',
  'p-george-h-w-bush.webp',
  'p-george-w-bush.webp',
  'p-george-washington.webp',
  'p-gerald-ford.webp',
  'p-grover-cleveland.webp',
  'p-harry-s-truman.webp',
  'p-herbert-hoover.webp',
  'p-james-a-garfield.webp',
  'p-james-buchanan.webp',
  'p-james-k-polk.webp',
  'p-james-madison.webp',
  'p-james-monroe.webp',
  'p-jimmy-carter.webp',
  'p-joe-biden.webp',
  'p-john-adams.webp',
  'p-john-f-kennedy.webp',
  'p-john-quincy-adams.webp',
  'p-john-tyler.webp',
  'p-lyndon-b-johnson.webp',
  'p-martin-van-buren.webp',
  'p-millard-fillmore.webp',
  'p-richard-nixon.webp',
  'p-ronald-reagan.webp',
  'p-rutherford-b-hayes.webp',
  'p-theodore-roosevelt.webp',
  'p-thomas-jefferson.webp',
  'p-ulysses-s-grant.webp',
  'p-warren-g-harding.webp',
  'p-william-henry-harrison.webp',
  'p-william-howard-taft.webp',
  'p-william-mckinley.webp',
  'p-woodrow-wilson.webp',
  'p-zachary-taylor.webp',
];

const LIVES_RELIEFS_FILES = [
  'lives-count.webp',
  'lives-education.webp',
  'lives-home.webp',
  'lives-place.webp',
  'lives-school.webp',
  'lives-work.webp',
];

export const EXHIBIT_MEDIA_BASE: Readonly<Record<string, string>> = {
  'hayti-corridor': HAYTI_CORRIDOR_MEDIA,
  'lives-reliefs': LIVES_RELIEFS_MEDIA,
  'presidents-relief': PRESIDENTS_RELIEF_MEDIA,
  'traffic-signal': TRAFFIC_SIGNAL_MEDIA,
  ...Object.fromEntries(Object.entries(INVENTION_MEDIA).map(([id, { stills }]) => [id, stills])),
};

/** The clip for an exhibit, or nothing when it has none. */
export function exhibitVideoSrc(id: string): string | undefined {
  if (id === 'traffic-signal') return TRAFFIC_SIGNAL_VIDEO;
  const clip = INVENTION_MEDIA[id]?.video;
  return clip && `${EXHIBIT_VIDEO_ORIGIN}/exhibits/${clip}`;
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
  ...['bed.webp', 'desk.webp', 'opening.webp'].map((file) => CABINET_MEDIA + '/' + file),
  ...['corridor.webp', 'district.webp', 'remnant.webp'].map(
    (file) => HAYTI_CORRIDOR_MEDIA + '/' + file,
  ),
  ...LIVES_RELIEFS_FILES.map((file) => LIVES_RELIEFS_MEDIA + '/' + file),
  ...[
    'catalog-surfaces.webp',
    'corrob-echo.webp',
    'corrob-independent.webp',
    'verification-gates.webp',
  ].map((file) => METHODOLOGY_MEDIA + '/' + file),
  ...PRESIDENTS_RELIEF_FILES.map((file) => PRESIDENTS_RELIEF_MEDIA + '/' + file),
  ...['clearance.webp', 'flow.webp', 'reverse.webp'].map(
    (file) => TRAFFIC_SIGNAL_MEDIA + '/' + file,
  ),
  ...Object.values(INVENTION_MEDIA).flatMap(({ stills, steps }) =>
    steps.map((step) => `${stills}/${step}.webp`),
  ),
]);

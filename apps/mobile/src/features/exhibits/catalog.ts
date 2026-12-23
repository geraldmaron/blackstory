/**
 * Catalog of bundled Blender-rendered 3D patent models and spatial plates.
 * Each item points to its canonical entity record and bundled orthographic preview plate.
 */
import { cabinetBed } from '@repo/public-contracts/cabinet-bed';
import { haytiCorridor, trafficSignal } from '@repo/public-contracts/schematic-exhibits';

export type FeaturedExhibitId = 'cabinet-bed' | 'traffic-signal' | 'hayti-corridor';

export type FeaturedExhibitItem = {
  readonly id: FeaturedExhibitId;
  readonly entityId: string;
  readonly title: string;
  readonly kicker: string;
  readonly hook: string;
  readonly hasAnimation: boolean;
  readonly previewImage: number;
};

export const FEATURED_EXHIBITS: readonly FeaturedExhibitItem[] = [
  {
    id: 'cabinet-bed',
    entityId: cabinetBed.id,
    title: 'Sarah E. Goode’s Cabinet Bed',
    kicker: 'Animated 3D patent · 1885',
    hook: 'A folding desk that opened into a full bed in a single hinge motion.',
    hasAnimation: true,
    previewImage: require('../../../assets/exhibits/cabinet-bed/opening.webp'),
  },
  {
    id: 'traffic-signal',
    entityId: trafficSignal.entityIds[0] ?? 'inv_morgan_traffic_signal',
    title: 'Garrett A. Morgan’s Traffic Signal',
    kicker: 'Animated 3D patent · 1923',
    hook: 'The three-position signal that introduced an all-way clearance pause.',
    hasAnimation: true,
    previewImage: require('../../../assets/exhibits/traffic-signal/clearance.webp'),
  },
  {
    id: 'hayti-corridor',
    entityId: haytiCorridor.entityIds[0] ?? 'ent_hayti_durham_001',
    title: 'Durham’s Hayti Corridor',
    kicker: 'Orthographic spatial plate · 1960s',
    hook: 'How urban renewal and the Durham Freeway divided a thriving Black district.',
    hasAnimation: false,
    previewImage: require('../../../assets/exhibits/hayti-corridor/corridor.webp'),
  },
];

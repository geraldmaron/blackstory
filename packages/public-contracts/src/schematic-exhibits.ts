/**
 * Shared contracts for BlackStory's Blender-rendered explanatory schematics on web and mobile.
 * Primary records and patents are the sources; every diagram is explicitly labeled as an
 * illustrative modern schematic (P-02 / P-03 / P-04).
 */

import { INVENTION_EXHIBITS } from './invention-exhibits.js';

export type SchematicStep = {
  readonly id: string;
  readonly title: string;
  readonly caption: string;
};

export type SchematicExhibitSpec = {
  readonly id: string;
  readonly entityIds: readonly string[];
  readonly kindFilter?: 'invention' | 'place';
  /** Static, non-animated spatial schematics may appear on quiet records when dignified (P-04). */
  readonly allowOnQuiet?: boolean;
  readonly sectionId: string;
  readonly title: string;
  readonly label: string;
  readonly description: string;
  readonly citation: {
    readonly label: string;
    readonly source: string;
    readonly href: string;
  };
  readonly note: string;
  readonly videoFile?: string;
  readonly posterStepId?: string;
  readonly videoAriaLabel?: string;
  readonly steps: readonly SchematicStep[];
};

export const trafficSignal: SchematicExhibitSpec = {
  id: 'traffic-signal',
  entityIds: ['inv_morgan_traffic_signal'],
  kindFilter: 'invention',
  sectionId: 'how-it-worked',
  title: 'How it worked',
  label: 'Modern schematic',
  description:
    'Garrett A. Morgan’s hand-cranked signal added an all-way clearance position between stop and go so crossing traffic and pedestrians could clear the intersection before directions reversed.',
  citation: {
    label: 'Garrett A. Morgan, US patent 1,475,024 (1923)',
    source: 'Google Patents',
    href: 'https://patents.google.com/patent/US1475024A',
  },
  note: 'The drawing simplifies the gears, shaft linkage, and street markings. Proportions and motion are illustrative.',
  videoFile: 'traffic-signal.mp4',
  posterStepId: 'flow',
  videoAriaLabel:
    'Morgan’s three-position traffic signal moving through flow, clearance, and reverse',
  steps: [
    {
      id: 'flow',
      title: 'Flow',
      caption:
        'One pair of arms holds cross traffic horizontal while the perpendicular street remains open.',
    },
    {
      id: 'clearance',
      title: 'All-way clearance',
      caption:
        'Turning the hand crank sets both pairs of arms to half-mast, holding all directions so the intersection clears.',
    },
    {
      id: 'reverse',
      title: 'Reverse',
      caption:
        'Completing the turn opens the cross street and raises the opposing arms to hold the first direction.',
    },
  ],
};

export const haytiCorridor: SchematicExhibitSpec = {
  id: 'hayti-corridor',
  entityIds: ['ent_hayti_durham_001', 'gap_durham_freeway'],
  allowOnQuiet: true,
  sectionId: 'corridor-schematic',
  title: 'How the corridor cut the district',
  label: 'Illustrative schematic',
  description:
    'In the 1960s, urban renewal and construction of the Durham Freeway cut through Durham’s Hayti district south of the rail line, displacing thousands of homes and hundreds of Black-owned businesses while leaving St. Joseph’s AME Church standing south of the highway.',
  citation: {
    label: 'St. Joseph’s Historic Foundation / Hayti Heritage Center & City of Durham',
    source: 'Hayti Heritage Center',
    href: 'https://hayti.org/',
  },
  note: 'Illustrative orthographic schematic of the documented corridor disruption, not a parcel survey or map of exact street addresses.',
  steps: [
    {
      id: 'district',
      title: 'Connected district',
      caption:
        'Continuous north-south and east-west streets south of the rail line, anchored by St. Joseph’s AME Church (marked in copper).',
    },
    {
      id: 'corridor',
      title: 'Clearance corridor',
      caption:
        'The planned highway right-of-way and urban-renewal clearance band crossing the neighborhood’s commercial and residential blocks.',
    },
    {
      id: 'remnant',
      title: 'Divided fabric',
      caption:
        'Cleared lots and severed street crossings flanking the sunken freeway, with St. Joseph’s AME Church preserved south of the cut.',
    },
  ],
};

export const SCHEMATIC_EXHIBITS: readonly SchematicExhibitSpec[] = [
  trafficSignal,
  haytiCorridor,
  ...INVENTION_EXHIBITS,
];

export { INVENTION_EXHIBITS };

export function schematicExhibitForEntity(entityId: string): SchematicExhibitSpec | undefined {
  return SCHEMATIC_EXHIBITS.find((exhibit) => exhibit.entityIds.includes(entityId));
}

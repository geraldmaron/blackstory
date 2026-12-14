/** One explanatory exhibit on both platforms. The patent is the source, the model is an interpretation. */
export const cabinetBed = {
  id: 'inv_goode_cabinet_bed',
  title: 'How it worked',
  label: 'Modern schematic',
  description:
    'In Sarah E. Goode’s design, the writing surface of the desk becomes the headboard of the bed. The center frame stays in place as the two ends swing apart.',
  citation: {
    label: 'Sarah E. Goode, US patent 322,177 (1885)',
    source: 'Google Patents',
    href: 'https://patents.google.com/patent/US322177A/en',
  },
  note: 'The drawing simplifies the hardware. The proportions and motion are illustrative.',
  steps: [
    {
      id: 'desk',
      title: 'Desk',
      caption: 'The two ends of the bed stand upright beneath the writing surface.',
    },
    {
      id: 'opening',
      title: 'Opening',
      caption:
        'The ends swing outward on opposite hinges. The desk turns with the head of the bed.',
    },
    {
      id: 'bed',
      title: 'Bed',
      caption:
        'The writing surface becomes the headboard. The center support rises and the braces straighten.',
    },
  ],
} as const;

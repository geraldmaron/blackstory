/**
 * Media for the invention schematics.
 *
 * Stills ship with the site, in folders named by the digest of their contents, like the other
 * exhibits. Clips do not: blackstory.app is proxied by Cloudflare's free plan, whose CDN terms ask
 * for video to be served from a paid product such as R2. Until the R2 domain exists the origin
 * below stays undefined and every record shows its three captioned stills.
 *
 * To turn the clips on, follow "Invention clips on R2" in docs/security/exhibit-media-hosting.md.
 */
export const INVENTION_VIDEO_ORIGIN: string | undefined = undefined;

export const INVENTION_MEDIA: Readonly<
  Record<
    string,
    { readonly stills: string; readonly steps: readonly string[]; readonly video: string }
  >
> = {
  'air-cooling-unit': {
    stills: '/exhibits/air-cooling-unit-a8a4561dc875',
    steps: ['air-circulating', 'clamped', 'lowered'],
    video: 'air-cooling-unit-a794cee886f2/air-cooling-unit.mp4',
  },
  'bus-controller': {
    stills: '/exhibits/bus-controller-db550a571346',
    steps: ['card-in-control', 'processor', 'request'],
    video: 'bus-controller-6af6ef564ae5/bus-controller.mp4',
  },
  'car-coupling': {
    stills: '/exhibits/car-coupling-73d213ef7a1b',
    steps: ['apart', 'locked', 'released'],
    video: 'car-coupling-0ac9e3df61dd/car-coupling.mp4',
  },
  'carbon-process': {
    stills: '/exhibits/carbon-process-1768f26ef59a',
    steps: ['carbonize', 'enclose', 'stack'],
    video: 'carbon-process-663613bbbd03/carbon-process.mp4',
  },
  'crop-product-processes': {
    stills: '/exhibits/crop-product-processes-c4ca192b8c6a',
    steps: ['break-down', 'keep-the-fine-part', 'separate'],
    video: 'crop-product-processes-5ae9dfebd46b/crop-product-processes.mp4',
  },
  'dough-kneader-roller': {
    stills: '/exhibits/dough-kneader-roller-0f779370ee52',
    steps: ['filled', 'rolled-sheet', 'rolls-closed'],
    video: 'dough-kneader-roller-f3304c388fd7/dough-kneader-roller.mp4',
  },
  'dough-kneading-machine': {
    stills: '/exhibits/dough-kneading-machine-5d758cde4ba4',
    steps: ['dough-returned', 'pestles-driven-down', 'pestles-raised'],
    video: 'dough-kneading-machine-acabab1c21af/dough-kneading-machine.mp4',
  },
  'electret-microphone': {
    stills: '/exhibits/electret-microphone-d331a9ad7ca9',
    steps: ['assembled', 'parts', 'sound'],
    video: 'electret-microphone-019b0abede49/electret-microphone.mp4',
  },
  'elevator-door': {
    stills: '/exhibits/elevator-door-3c428d6de5f9',
    steps: ['arriving', 'at-the-landing', 'between-floors'],
    video: 'elevator-door-5d49377cc429/elevator-door.mp4',
  },
  'far-uv-camera': {
    stills: '/exhibits/far-uv-camera-2c3c0445dd54',
    steps: ['electrons-to-film', 'film-advance', 'ultraviolet-in'],
    video: 'far-uv-camera-33bf8c7d53b4/far-uv-camera.mp4',
  },
  'gamma-electric-cell': {
    stills: '/exhibits/gamma-electric-cell-a30cfb5806d6',
    steps: ['gamma-rays', 'inside', 'voltage'],
    video: 'gamma-electric-cell-871945bf74a0/gamma-electric-cell.mp4',
  },
  'gong-signal-chair': {
    stills: '/exhibits/gong-signal-chair-4b88a5f6ac0b',
    steps: ['pressed', 'signal-stays', 'waiting'],
    video: 'gong-signal-chair-5efd2a5ee319/gong-signal-chair.mp4',
  },
  hairbrush: {
    stills: '/exhibits/hairbrush-8dc2df2c9699',
    steps: ['bolted', 'lifted-out', 'unbolted'],
    video: 'hairbrush-de98ff0c5cb5/hairbrush.mp4',
  },
  'home-security-system': {
    stills: '/exhibits/home-security-system-8f86b8f6d0c4',
    steps: ['camera-at-top', 'camera-lowered', 'door-unlocked'],
    video: 'home-security-system-461a3fe62238/home-security-system.mp4',
  },
  'ice-cream-disher': {
    stills: '/exhibits/ice-cream-disher-3543c5350cb1',
    steps: ['filled', 'released', 'squeezed'],
    video: 'ice-cream-disher-f748f88815c2/ice-cream-disher.mp4',
  },
  'illusion-transmitter': {
    stills: '/exhibits/illusion-transmitter-0dfe6a684185',
    steps: ['capture', 'illusion', 'transmit'],
    video: 'illusion-transmitter-edfbad0d913b/illusion-transmitter.mp4',
  },
  'ironing-board': {
    stills: '/exhibits/ironing-board-bdfdb2b834fc',
    steps: ['inside-seam', 'outside-seam', 'turning'],
    video: 'ironing-board-67ec519be9d8/ironing-board.mp4',
  },
  'laserphaco-probe': {
    stills: '/exhibits/laserphaco-probe-81a0f3657898',
    steps: ['laser-on', 'line-in-place', 'wash-and-draw'],
    video: 'laserphaco-probe-a8369ff5cc0c/laserphaco-probe.mp4',
  },
  'multiple-effect-evaporator': {
    stills: '/exhibits/multiple-effect-evaporator-2eb6f62fa0b1',
    steps: ['first-pan', 'second-pan', 'third-pan'],
    video: 'multiple-effect-evaporator-ff4a90d1e034/multiple-effect-evaporator.mp4',
  },
  'network-performance-monitoring': {
    stills: '/exhibits/network-performance-monitoring-7c751e77c8c0',
    steps: ['collect', 'locate', 'register'],
    video: 'network-performance-monitoring-46771f70b6a2/network-performance-monitoring.mp4',
  },
  'permanent-wave-machine': {
    stills: '/exhibits/permanent-wave-machine-58e0e9860411',
    steps: ['clamp-takes-weight', 'iron-drawn-down', 'whole-machine'],
    video: 'permanent-wave-machine-5a4e2eb545f5/permanent-wave-machine.mp4',
  },
  planter: {
    stills: '/exhibits/planter-78e15c0677a3',
    steps: ['out-of-gear', 'shaken-back', 'shaken-one-way'],
    video: 'planter-377a71b8d9c7/planter.mp4',
  },
  'precision-resistor': {
    stills: '/exhibits/precision-resistor-2220718c664f',
    steps: ['folded', 'sealed', 'wound'],
    video: 'precision-resistor-51b6e05a462c/precision-resistor.mp4',
  },
  'railway-telegraph': {
    stills: '/exhibits/railway-telegraph-f3afa3e22528',
    steps: ['across-the-gap', 'in-the-car', 'key-down'],
    video: 'railway-telegraph-4acd02f82dc1/railway-telegraph.mp4',
  },
  'safety-hood': {
    stills: '/exhibits/safety-hood-e693a5f60faf',
    steps: ['breathe-out', 'fresh-air', 'smoke-in-tube'],
    video: 'safety-hood-00ebc3a7f1a4/safety-hood.mp4',
  },
  'shoe-lasting-machine': {
    stills: '/exhibits/shoe-lasting-machine-448e54faff6c',
    steps: ['draw-over', 'grip', 'tack'],
    video: 'shoe-lasting-machine-559c7d006e14/shoe-lasting-machine.mp4',
  },
  'squirt-gun': {
    stills: '/exhibits/squirt-gun-7882723e25c0',
    steps: ['compress-air', 'draw-air', 'shoot'],
    video: 'squirt-gun-038e5f63864d/squirt-gun.mp4',
  },
  'steam-lubricator': {
    stills: '/exhibits/steam-lubricator-ff56bfa25fab',
    steps: ['flow-set', 'steam-lifts', 'valve-shut'],
    video: 'steam-lubricator-94d0debf42de/steam-lubricator.mp4',
  },
  'striking-clock': {
    stills: '/exhibits/striking-clock-3cf9fe2e2897',
    steps: ['borrowed-watch', 'striking', 'wooden-wheels'],
    video: 'striking-clock-3e6976531cd3/striking-clock.mp4',
  },
};

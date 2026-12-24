/**
 * Explanatory schematics for published invention records, drawn from each patent or named source.
 * Scene sources, evidence notes and the records held back are in
 * docs/ui/prototypes/invention-schematics.md. Edit the copy here and in that folder together.
 */
import type { SchematicExhibitSpec } from './schematic-exhibits.js';

export const INVENTION_EXHIBITS: readonly SchematicExhibitSpec[] = [
  {
    id: 'air-cooling-unit',
    entityIds: ['inv_jones_numero_air_cooling'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Joseph A. Numero and Frederick M. Jones put an engine, refrigerating machinery and blowers in one case that could be fastened under a truck or railroad car. Air from the cargo space was drawn down, cooled and sent back.',
    citation: {
      label: 'Joseph A. Numero and Frederick M. Jones, US patent 2,303,857 (1942)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US2303857A/en',
    },
    note: 'The near side is cut away and some parts are moved or simplified. The second blower, automatic defrosting valve action, water pan, humidifier and electrical controls are not shown. The truck body, colors, arrows and timing are illustrative.',
    videoFile: 'air-cooling-unit.mp4',
    posterStepId: 'air-circulating',
    videoAriaLabel:
      'A refrigeration unit rising to the underside of a truck floor, being fastened, and circulating air through its cooling coils',
    steps: [
      {
        id: 'lowered',
        title: 'One removable unit',
        caption:
          'The whole unit sits below the truck floor, ready to be raised. The copper cooling coils are in an insulated chamber, apart from the engine at right.',
      },
      {
        id: 'clamped',
        title: 'Fastened underneath',
        caption:
          'The case is up against the floor and held by bolts and nuts. Its chambers line up with two ducts that open into the truck.',
      },
      {
        id: 'air-circulating',
        title: 'Air circulating',
        caption:
          'A blower draws air from the ends of the truck, down over the cold coils and across the bottom of the chamber. It then pushes the cooled air up into the truck.',
      },
    ],
  },
  {
    id: 'bus-controller',
    entityIds: ['inv_dean_isa_bus_controller'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Mark E. Dean and Dennis L. Moeller added a control line and simple logic to a microcomputer. A processor on a plug-in card could ask for the computer’s shared wiring, called the bus, and then run it directly.',
    citation: {
      label: 'Mark E. Dean and Dennis L. Moeller, US patent 4,528,626 (1985)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US4528626A/en',
    },
    note: 'This is a block-level schematic. The patent has one drawing, a block diagram, and does not show a real circuit board. We turned its blocks into chips and connectors and kept their positions. Chip shapes, the board and the card are ours, and the data lines are left out, as they are in the patent.',
    videoFile: 'bus-controller.mp4',
    posterStepId: 'card-in-control',
    videoAriaLabel:
      'A schematic circuit board on which control of the shared lines passes from the main processor to a plug-in card',
    steps: [
      {
        id: 'processor',
        title: 'Processor in control',
        caption:
          'The main processor, at upper left, drives the shared lines, in teal, to reach the memory, in yellow. The plug-in card at right waits.',
      },
      {
        id: 'request',
        title: 'The card asks',
        caption:
          'The card sends a request to the direct memory access controller, the large chip at lower center. That chip asks the processor to pause, the processor agrees, and an acknowledgment goes back to the card.',
      },
      {
        id: 'card-in-control',
        title: 'Card in control',
        caption:
          'The card switches on the master line, in copper. The logic chips then keep the processor and the memory access controller off the shared lines, and the card reaches the memory itself.',
      },
    ],
  },
  {
    id: 'car-coupling',
    entityIds: ['inv_beard_car_coupling'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Andrew Jackson Beard’s coupler had a hooked head and a side jaw turning on one pin. A sliding lock held both closed. Turning a rod at the end of the car drew back the lock and opened the head and jaw together.',
    citation: {
      label: 'Andrew Jackson Beard, US patent 594,059 (1897)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US594059A/en',
    },
    note: 'The top of each shank and part of each head are cut away to show the lock. The pairing of two couplers, the spacing of the cars, the end beams, the colors and the timing are ours. The patent draws one coupler.',
    videoFile: 'car-coupling.mp4',
    posterStepId: 'released',
    videoAriaLabel:
      'Two hooked car couplers locked together, then unlocked and opened, then pulled apart',
    steps: [
      {
        id: 'locked',
        title: 'Locked',
        caption:
          'The two hooked heads hold each other. In each coupler, a spring presses the copper lock into a recess in the head and jaw so they cannot turn.',
      },
      {
        id: 'released',
        title: 'Released',
        caption:
          'The rod across the end of each car has turned. Its two levers pull the lock back, and connecting rods swing the head and jaw open in opposite directions.',
      },
      {
        id: 'apart',
        title: 'Apart',
        caption:
          'With heads and jaws open, the cars draw apart. The patent says the couplers join again automatically when the cars are pushed together.',
      },
    ],
  },
  {
    id: 'carbon-process',
    entityIds: ['inv_latimer_carbon_process'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Illustrative schematic',
    description:
      'Lewis H. Latimer’s process sealed each thin blank for a lamp conductor inside a cardboard envelope before it was charred. The cardboard shrank at about the same rate as the blank, so the blank was less likely to break or distort.',
    citation: {
      label: 'Lewis H. Latimer, US patent 252,386 (1882)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US252386A/en',
    },
    note: 'The envelope at left is enlarged, and the one lifted sheet is there only to show the blank. The patent gives no figure for the shrinkage and no temperature; the amount shown is ours. The blank stays copper so it can be followed. A real one would turn to black carbon.',
    videoFile: 'carbon-process.mp4',
    posterStepId: 'carbonize',
    videoAriaLabel:
      'A looped blank closed between two cardboard sheets, envelopes stacked between plates in a cutaway box, and the charred envelope and blank shrunk together',
    steps: [
      {
        id: 'enclose',
        title: 'Enclose',
        caption:
          'The blank, in copper, lies between two sheets of cardboard. At right, the first envelopes are laid on plates inside a heatproof box, drawn with its near wall removed.',
      },
      {
        id: 'stack',
        title: 'Stack',
        caption:
          'The envelope is closed. Envelopes and plates fill the box under a perforated cover and a layer of sand. Their weight presses the blanks flat, and the sand keeps air out.',
      },
      {
        id: 'carbonize',
        title: 'Carbonize',
        caption:
          'Heat drives gas up past the plates and out through the sand. The dark line at left marks the original size: the envelope and the blank have shrunk together.',
      },
    ],
  },
  {
    id: 'crop-product-processes',
    entityIds: ['inv_carver_crop_product_processes'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Illustrative schematic',
    description:
      'Two of George Washington Carver’s patented processes, side by side: a peanut cosmetic at left and a clay pigment at right. Each breaks a common material down in liquid and separates the coarse part from the fine part.',
    citation: {
      label: 'George Washington Carver, US patents 1,522,176 and 1,541,478 (1925)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US1522176A/en',
    },
    note: 'Neither patent has a drawing, so every vessel shape here is ours. Carver filed the two processes separately; showing them side by side is our comparison. Several steps are left out, including the added powder, preservative and perfume in the cosmetic. This is not a recipe.',
    videoFile: 'crop-product-processes.mp4',
    posterStepId: 'separate',
    videoAriaLabel:
      'Two benches: ground peanuts strained and packed in a jar, and boiled clay settled and poured into a shallow vessel',
    steps: [
      {
        id: 'break-down',
        title: 'Break down',
        caption:
          'Left: water is added to ground peanuts. Right: clay and scrap iron, the dark turnings, are boiled slowly in acid in a porcelain vessel.',
      },
      {
        id: 'separate',
        title: 'Separate',
        caption:
          'Left: the mixture is strained through cheesecloth into a pan. Right: water doubles the volume, and the coarse part settles to the bottom in about five minutes.',
      },
      {
        id: 'keep-the-fine-part',
        title: 'Keep the fine part',
        caption:
          'Left: the strained liquid, thickened over heat, is packed as a cream in a jar. Right: the liquid holding the fine clay, in copper, is poured into a shallow vessel. The coarse part stays behind.',
      },
    ],
  },
  {
    id: 'dough-kneader-roller',
    entityIds: ['inv_reed_dough_kneader_roller'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Judy W. Reed’s machine kneaded and rolled dough inside a covered box. One screw set the pressure on two pairs of rollers: ridged ones to knead, then plain ones to roll.',
    citation: {
      label: 'Judy W. Reed, US patent 305,474 (1884)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US305474A/en',
    },
    note: 'The near end of the case is removed, along with the near foot. The gap between the rolls in the first step is exaggerated. The dough shapes, colors and motion are illustrative.',
    videoFile: 'dough-kneader-roller.mp4',
    posterStepId: 'rolled-sheet',
    videoAriaLabel:
      'A cutaway of Reed’s covered box, with dough passing from a hopper through ridged rolls and plain rollers into a tray below',
    steps: [
      {
        id: 'filled',
        title: 'Filled',
        caption:
          'The cover is slid back and dough sits in the hopper above two ridged rolls. The regulating screw, in copper, is backed off, so the rolls stand apart.',
      },
      {
        id: 'rolls-closed',
        title: 'Rolls closed',
        caption:
          'The cover is on. The screw has pushed the right-hand ridged roll toward the left one. The plain roller hung beneath it has moved too. The crank turns, and the ridges draw the dough down.',
      },
      {
        id: 'rolled-sheet',
        title: 'A rolled sheet',
        caption:
          'The kneaded dough has passed between the plain rollers and fallen as a folded sheet into the lined receptacle. The box keeps dust off throughout.',
      },
    ],
  },
  {
    id: 'dough-kneading-machine',
    entityIds: ['inv_lee_kneading_machine'],
    kindFilter: 'invention',
    allowOnQuiet: true,
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Joseph Lee’s machine pounded and stirred dough at the same time. A row of pestles drove down the middle of the trough, and two screw conveyors kept bringing the dough back under them.',
    citation: {
      label: 'Joseph Lee, US patent 524,042 (1894)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US524042A/en',
    },
    note: 'The front of the trough is cut away on the working side, as in the patent drawing, and the view moves closer after the first step. The dough shapes, arrows, colors and motion are illustrative.',
    videoFile: 'dough-kneading-machine.mp4',
    posterStepId: 'pestles-driven-down',
    videoAriaLabel:
      'Lee’s kneading machine turning its crank to drive a row of pestles into a trough of dough, while screws along the trough bottom return the dough to the middle',
    steps: [
      {
        id: 'pestles-raised',
        title: 'Pestles raised',
        caption:
          'A shaft across the top turns a crank at each end. The cranks lift and lower a beam that carries five pestles, in copper, over the trough. The dough is heaped along the middle.',
      },
      {
        id: 'pestles-driven-down',
        title: 'Pestles driven down',
        caption:
          'The beam is at the bottom of its stroke. The pestles press into the dough and force it from the center to both sides, over the screw conveyors.',
      },
      {
        id: 'dough-returned',
        title: 'Dough returned',
        caption:
          'As the pestles rise, the two conveyors, geared to turn in opposite directions, bring the dough back to the center. The arrows show the return.',
      },
    ],
  },
  {
    id: 'electret-microphone',
    entityIds: ['inv_west_sessler_electret_microphone'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'James E. West and Gerhard M. Sessler stretched thin plastic film between two perforated metal plates. The film was an electret, a material that holds its electric polarization for years, so the device needed no outside bias voltage.',
    citation: {
      label: 'Gerhard M. Sessler and James E. West, US patent 3,118,022 (1964)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US3118022A/en',
    },
    note: 'The patent draws this device as an earphone and says the same structure can also work as a microphone, which is the use shown in the last step. The case is cut in half. The film is drawn far thicker than it was, its movement and the gaps beside it are exaggerated, two films stand in for the four in the patent, and the plates have fewer holes.',
    videoFile: 'electret-microphone.mp4',
    posterStepId: 'sound',
    videoAriaLabel:
      'Cutaway of the Sessler and West transducer coming together from its parts, then its film bowing as sound arrives',
    steps: [
      {
        id: 'parts',
        title: 'The parts',
        caption:
          'Two electret films, in copper, lie on either side of a thin metal layer. Clamp rings, perforated metal plates and a plastic case fit above and below them.',
      },
      {
        id: 'assembled',
        title: 'Assembled',
        caption:
          'The rings clamp the edge of the film and hold it taut between the two plates. Three separate leads connect to the two plates and the metal layer.',
      },
      {
        id: 'sound',
        title: 'Sound arrives',
        caption:
          'Sound, in teal, passes through the holes and bows the film. As the film moves between the plates, the voltage on the leads changes with it.',
      },
    ],
  },
  {
    id: 'elevator-door',
    entityIds: ['inv_miles_elevator_door'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Alexander Miles used the movement of the elevator cage to guard the shaft and work the cage doors. A belt fixed to the cage covered the openings above and below it, and levers guided by curved grooves slid the doors open at a landing.',
    citation: {
      label: 'Alexander Miles, US patent 371,207 (1887)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US371207A/en',
    },
    note: 'One landing is shown in a shortened shaft. The front wall, the hoisting gear and the foot control that let the operator engage the rollers are left out. The levers are drawn in one piece; the patent gives them a hinge and spring. Proportions, colors and timing are illustrative.',
    videoFile: 'elevator-door.mp4',
    posterStepId: 'arriving',
    videoAriaLabel:
      'An elevator cage rising to a landing while its doors slide open and a belt keeps the shaft covered above and below',
    steps: [
      {
        id: 'between-floors',
        title: 'Below the landing',
        caption:
          'The cage doors are shut. The belt, fastened to the top and bottom of the cage, covers the front of the shaft above and below it.',
      },
      {
        id: 'arriving',
        title: 'Arriving',
        caption:
          'As the cage rises, rollers on the copper levers follow curved grooves beside the landing. The levers swing and slide the doors apart.',
      },
      {
        id: 'at-the-landing',
        title: 'At the landing',
        caption:
          'The cage floor is level with the landing and the doors are open. The belt has moved with the cage and still covers the shaft above and below.',
      },
    ],
  },
  {
    id: 'far-uv-camera',
    entityIds: ['inv_carruthers_far_uv_camera'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'George R. Carruthers’s camera turned invisible far-ultraviolet light into a stream of electrons, then recorded the electrons on film. It was built at the Naval Research Laboratory and operated on the Moon during Apollo 16 in 1972.',
    citation: {
      label:
        'George R. Carruthers and Thornton Page, “Far UV Camera/Spectrograph,” Apollo 16 Preliminary Science Report, NASA SP-315 (1972)',
      source: 'NASA Technical Reports Server',
      href: 'https://ntrs.nasa.gov/citations/19730013018',
    },
    note: 'The section follows NASA’s simplified drawing of the camera, not a patent. Carruthers’s earlier US patent 3,478,216 (1969) covers a related image converter with a different layout. The film rollers, spools and mount details are illustrative, one side support is cut short, and the parts used to record spectra are left out.',
    videoFile: 'far-uv-camera.mp4',
    posterStepId: 'ultraviolet-in',
    videoAriaLabel:
      'Cutaway of the Apollo 16 far-ultraviolet camera as light reaches a photocathode, electrons cross to the film, and the film moves on',
    steps: [
      {
        id: 'ultraviolet-in',
        title: 'Ultraviolet light in',
        caption:
          'Ultraviolet light, in teal, enters through a clear plate at right. A curved mirror reflects it onto the photocathode, the copper disk.',
      },
      {
        id: 'electrons-to-film',
        title: 'Electrons to film',
        caption:
          'The photocathode gives off electrons where the light lands. A 25,000-volt field pulls them back through the hole in the mirror, and the surrounding magnet keeps them in focus. They pass through a thin membrane and strike the film.',
      },
      {
        id: 'film-advance',
        title: 'Next picture',
        caption:
          'The film moves on to the take-up spool, carrying the exposed frame, in copper. Fresh film is ready for the next exposure.',
      },
    ],
  },
  {
    id: 'gamma-electric-cell',
    entityIds: ['inv_sampson_miley_gamma_cell'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Henry T. Sampson and George H. Miley cast metal collectors inside one solid piece of insulating plastic. Gamma rays knocked electrons loose in the plastic, and the electrons that reached the collectors built up a high voltage.',
    citation: {
      label: 'Henry T. Sampson and George H. Miley, US patent 3,591,860 (1971)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US3591860A/en',
    },
    note: 'The cell is cut in half. Electrons are far too small to see; the dots only show the direction the patent describes. The voltmeter’s design and readings are illustrative.',
    videoFile: 'gamma-electric-cell.mp4',
    posterStepId: 'voltage',
    videoAriaLabel:
      'Cutaway of the gamma-electric cell as gamma rays enter, electrons reach the metal collectors and a voltmeter needle moves',
    steps: [
      {
        id: 'inside',
        title: 'Inside the cell',
        caption:
          'Two aluminum cylinders, in copper color, rise from a block of dense metal. A ground rod and a wire grid, in black, stand between them. The white plastic fills every space and holds the two sets of metal apart.',
      },
      {
        id: 'gamma-rays',
        title: 'Gamma rays enter',
        caption:
          'Gamma rays come in from above and scatter electrons, shown as teal dots, inside the plastic.',
      },
      {
        id: 'voltage',
        title: 'Voltage builds',
        caption:
          'The electrons’ net movement is forward, away from the source. Some reach the cylinders and the block, and the voltmeter shows a voltage between the collectors and the ground electrode.',
      },
    ],
  },
  {
    id: 'gong-signal-chair',
    entityIds: ['inv_benjamin_gong_signal_chair'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Miriam E. Benjamin’s chair called an attendant two ways at once. Pressing one button sounded a gong and turned a ball on the back of the chair to its red side, which stayed in view.',
    citation: {
      label: 'Miriam E. Benjamin, US patent 386,289 (1888)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US386289A/en',
    },
    note: 'The working parts are repeated at right, enlarged and with a shortened rod, as in the patent’s second figure. Copper stands for the red side of the ball. The ball, button and gong are drawn larger than in the patent, and the motion is illustrative.',
    videoFile: 'gong-signal-chair.mp4',
    posterStepId: 'pressed',
    videoAriaLabel:
      'Benjamin’s chair seen from behind with its linkage enlarged beside it, as pressing a button sounds the gong and turns a ball from dark to copper',
    steps: [
      {
        id: 'waiting',
        title: 'Waiting',
        caption:
          'The chair is seen from behind. The ball at the top shows its dark side. A button beside the seat connects to the ball through a gong, a lever under the seat, a tall rod and a crank.',
      },
      {
        id: 'pressed',
        title: 'Pressed',
        caption:
          'The button is down and the gong sounds. The lever has tipped, pushing the tall rod up. The rod has turned the crank and shaft, and the ball has swung over to show its signal side, in copper.',
      },
      {
        id: 'signal-stays',
        title: 'The signal stays',
        caption:
          'The button is back up, but the ball still shows its signal side. It stays that way until the attendant lifts the small knob, now under the ball, to reset it.',
      },
    ],
  },
  {
    id: 'hairbrush',
    entityIds: ['inv_newman_hairbrush'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Lyda D. Newman’s brush came apart for cleaning. Slots between the rows of bristles led to an air chamber in the back, and a sliding bolt released the whole bristle-holder.',
    citation: {
      label: 'Lyda D. Newman, US patent 614,335 (1898)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US614335A/en',
    },
    note: 'The brush is shown bristles up, as in the patent’s plan view. The wood over the bolt is left off so the bolt can be seen. The chamber is drawn deeper than in the patent, and the dust specks, arrows, colors and motion are illustrative.',
    videoFile: 'hairbrush.mp4',
    posterStepId: 'lifted-out',
    videoAriaLabel:
      'Newman’s brush lying bristles up while its bolt slides back and the slotted bristle-holder lifts out of the back',
    steps: [
      {
        id: 'bolted',
        title: 'Bolted',
        caption:
          'The bolt, in copper, holds one end of the bristle-holder. The other end is hooked under a flange. Beneath the holder is an air chamber, open at the sides, where the teal arrows enter.',
      },
      {
        id: 'unbolted',
        title: 'Unbolted',
        caption:
          'The bolt has slid back toward the handle. The freed end of the holder tips up, still hooked at the outer end.',
      },
      {
        id: 'lifted-out',
        title: 'Lifted out',
        caption:
          'The holder is clear of the brush. Dirt that passed through the slots can be blown out through the open sides, shown by the arrow, and the bristles can be cleaned.',
      },
    ],
  },
  {
    id: 'home-security-system',
    entityIds: ['inv_brown_home_security'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Marie Van Brittan Brown and Albert L. Brown joined a television camera at the front door to a screen in another room. The person inside could see a visitor, move the camera, and release the lock.',
    citation: {
      label: 'Marie Van Brittan Brown and Albert L. Brown, US patent 3,482,037 (1969)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US3482037A/en',
    },
    note: 'The visitor and occupant are left out, and the rooms are reduced to a door, a wall and a stand. The camera’s rear cover is off. The outlined field of view, the signal line, colors and motion are illustrative. The microphones, speakers, recorder and alarm are not shown working.',
    videoFile: 'home-security-system.mp4',
    posterStepId: 'camera-lowered',
    videoAriaLabel:
      'A camera cabinet moving down the inside of a front door past covered peepholes, with a screen unit in another room, and the door unlocking',
    steps: [
      {
        id: 'camera-at-top',
        title: 'Camera at the top',
        caption:
          'Seen from inside, the camera cabinet, in copper, looks out through the highest of four lensed holes in the door. The teal frame outlines its view. The picture goes by radio to the screen at left.',
      },
      {
        id: 'camera-lowered',
        title: 'Camera lowered',
        caption:
          'A motor has driven the cabinet down a toothed rack to the third hole for a lower view. The two holes above are covered again by plates that swing aside only while the camera is there.',
      },
      {
        id: 'door-unlocked',
        title: 'Door unlocked',
        caption:
          'The lock button on the screen unit has drawn back the bolt, and the door is open. Opening the door parts a plug at its top corner, which cuts the power to the camera, so the screen is dark.',
      },
    ],
  },
  {
    id: 'ice-cream-disher',
    entityIds: ['inv_cralle_ice_cream_disher'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Alfred L. Cralle’s mold and disher worked with one hand. Squeezing the handles turned the mold around thin fixed blades, which cut the ice cream loose so it could fall.',
    citation: {
      label: 'Alfred L. Cralle, US patent 576,395 (1897)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US576395A/en',
    },
    note: 'A wedge of the mold is cut away so the blades and ice cream can be seen. The plate, colors and motion are illustrative.',
    videoFile: 'ice-cream-disher.mp4',
    posterStepId: 'squeezed',
    videoAriaLabel:
      'Cralle’s cone-shaped ice-cream mold turning around its inner blades as the handles are squeezed, then the ice cream dropping onto a plate',
    steps: [
      {
        id: 'filled',
        title: 'Filled',
        caption:
          'The cone-shaped mold is full. Thin blades, in copper, lie against its inner face, bent over the rim and fixed to the band outside. The handles are open.',
      },
      {
        id: 'squeezed',
        title: 'Squeezed',
        caption:
          'The handles are pressed together. A toothed rack on one handle meshes with a rack on the mold and turns the mold, while the blades stay still and loosen the ice cream.',
      },
      {
        id: 'released',
        title: 'Released',
        caption:
          'The loosened ice cream has dropped onto the plate. When the hand lets go, the spring between the handles pushes them open again.',
      },
    ],
  },
  {
    id: 'illusion-transmitter',
    entityIds: ['inv_thomas_illusion_transmitter'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Valerie L. Thomas used a curved mirror to form an image of an object in space, sent that image by television signal, and used a second curved mirror far away to form it again as an illusion standing in front of the mirror.',
    citation: {
      label: 'Valerie L. Thomas, US patent 4,229,761 (1980)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US4229761A/en',
    },
    note: 'The mirrors are cut in half, and the two stations, which could be far apart, are drawn side by side. The stands are ours; the patent leaves them out. Two light paths stand in for many. The outlined cube marks where the patent says a viewer sees the illusion. It is not a solid object.',
    videoFile: 'illusion-transmitter.mp4',
    posterStepId: 'illusion',
    videoAriaLabel:
      'Light from a cube reflecting off a curved mirror into a camera, a signal passing to a second station, and an outlined cube appearing in front of a second mirror',
    steps: [
      {
        id: 'capture',
        title: 'Capture',
        caption:
          'Light from the cube, in copper, reflects from the curved mirror and comes together at the camera. The image there is smaller than the cube and upside down.',
      },
      {
        id: 'transmit',
        title: 'Transmit',
        caption:
          'The camera’s signal goes through a processor to a transmitter and on to the second station. There, another processor passes it up to a projector.',
      },
      {
        id: 'illusion',
        title: 'Illusion',
        caption:
          'The projector sends the upside-down image to the second mirror. The reflected light comes together farther out, where a viewer sees an upright illusion of the cube.',
      },
    ],
  },
  {
    id: 'ironing-board',
    entityIds: ['inv_boone_ironing_board'],
    kindFilter: 'invention',
    allowOnQuiet: true,
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Sarah Boone’s narrow board was curved like a sleeve. One edge fit the inside seam and the other fit the outside seam, so a presser could turn the board over instead of forcing the sleeve flat.',
    citation: {
      label: 'Sarah Boone, US patent 473,653 (1892)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US473653A/en',
    },
    note: 'The proportions, colors and turning motion are illustrative. The patent does not show the surface the board rested on.',
    videoFile: 'ironing-board.mp4',
    posterStepId: 'inside-seam',
    videoAriaLabel:
      'Boone’s curved ironing board standing on two supports, turning over, and resting on its other edge',
    steps: [
      {
        id: 'inside-seam',
        title: 'Inside seam',
        caption:
          'The hinged support, in copper, is turned down. It holds up the narrow end while the inside seam is pressed on the upper edge.',
      },
      {
        id: 'turning',
        title: 'Turning',
        caption: 'The board turns over edge for edge, and the hinged support swings outward.',
      },
      {
        id: 'outside-seam',
        title: 'Outside seam',
        caption:
          'The support now extends in line with the board, out of the way. The board rests on the flat face at its wide end, and the outside seam is pressed on the opposite edge.',
      },
    ],
  },
  {
    id: 'laserphaco-probe',
    entityIds: ['inv_bath_laserphaco'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Patricia E. Bath’s apparatus combined three jobs in one flexible line 1 millimeter wide or less. An optical fiber carried laser light to break up a clouded lens, one sleeve supplied liquid, and another drew the fragments out.',
    citation: {
      label: 'Patricia E. Bath, US patent 4,744,360 (1988)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US4744360A/en',
    },
    note: 'This is a schematic, not a surgical guide. The eye is a simplified cutaway. The line and the lens fragments are drawn many times larger than life, and the ring at lower right is an enlarged view of the line’s cut end.',
    videoFile: 'laserphaco-probe.mp4',
    posterStepId: 'laser-on',
    videoAriaLabel:
      'Schematic of a thin line entering a clouded lens, laser light breaking the lens into fragments, and liquid washing them out',
    steps: [
      {
        id: 'line-in-place',
        title: 'Line in place',
        caption:
          'The line passes through a small opening at the edge of the clear front of the eye and into the clouded lens, in yellow. The enlarged end shows the optical fiber, in copper, with a liquid sleeve around it and a suction sleeve partway around that.',
      },
      {
        id: 'laser-on',
        title: 'Laser on',
        caption:
          'Laser light, in teal, travels down the fiber and breaks the clouded lens into tiny particles.',
      },
      {
        id: 'wash-and-draw',
        title: 'Wash and draw out',
        caption:
          'Liquid flows in through the inner sleeve. Suction draws the particles out through the outer sleeve. The thin capsule around the lens stays in place.',
      },
    ],
  },
  {
    id: 'multiple-effect-evaporator',
    entityIds: ['inv_rillieux_evaporator'],
    kindFilter: 'invention',
    allowOnQuiet: true,
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'In Norbert Rillieux’s apparatus, vapor boiled from the juice in one pan passed through tubes in the next pan and heated the juice there. The same heat was used again from pan to pan.',
    citation: {
      label: 'Norbert Rillieux, US patent 4,879 (1846)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US4879A/en',
    },
    note: 'Only the three sirup pans are shown. The fourth, or striking, pan, the condenser, pumps, juice heater and cooler are left out. The pans are cut across and set in a plain row. They are shown starting one after another so the path can be followed; in use they worked together. The vapor chain appears in this patent’s description; Rillieux’s 1843 patent, US 3,237, covers his earlier apparatus.',
    videoFile: 'multiple-effect-evaporator.mp4',
    posterStepId: 'third-pan',
    videoAriaLabel:
      'Three evaporating pans in a row, with vapor from each pan passing through pipes to heat the next',
    steps: [
      {
        id: 'first-pan',
        title: 'Steam heats the first pan',
        caption:
          'Steam climbs the hollow pillar at left and fills the tubes that run through the juice in the first pan.',
      },
      {
        id: 'second-pan',
        title: 'Vapor heats the second pan',
        caption:
          'Vapor rises from the first pan’s juice into the bonnet. A pipe carries it out through the hollow beam and pillars, and it fills the tubes of the second pan.',
      },
      {
        id: 'third-pan',
        title: 'And then the third',
        caption:
          'Vapor from the second pan heats the third in the same way. Vapor from the third leaves at right for the condenser.',
      },
    ],
  },
  {
    id: 'network-performance-monitoring',
    entityIds: ['inv_croak_voip_packet'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Illustrative schematic',
    description:
      'Marian Croak and Hossein Eslambolchi patented a way to watch a phone call across the whole network. Records from the edges and the core go to one server, which shows the segment where a fault lies.',
    citation: {
      label: 'Marian Croak and Hossein Eslambolchi, US patent 7,599,359 (2009)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US7599359B1/en',
    },
    note: 'This is a map made solid. The patent describes software and network equipment, not one machine, and says its own layout is only an example. The faulty link and the picture on the screen are our examples. The patent does not claim internet calling itself.',
    videoFile: 'network-performance-monitoring.mp4',
    posterStepId: 'locate',
    videoAriaLabel:
      'A model network in which endpoints register with edge devices, records flow to a server, and one faulty link is marked on its screen',
    steps: [
      {
        id: 'register',
        title: 'Register',
        caption:
          'Customer equipment on both sides registers with a border element, the tan box at each edge of the blue core network. The edges can then measure the access links as well as the core.',
      },
      {
        id: 'collect',
        title: 'Collect',
        caption:
          'Each network element makes a record of the call. The border elements, the call control element and the application server send their records to the performance server at the back.',
      },
      {
        id: 'locate',
        title: 'Locate',
        caption:
          'The server combines the records and maps them by segment. Here the fault, in copper, is on an access link at right, not in the core. The screen marks the same segment.',
      },
    ],
  },
  {
    id: 'permanent-wave-machine',
    entityIds: ['inv_joyner_permanent_wave_machine'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Marjorie S. Joyner’s machine hung electric curling irons from one dome. A second ring of clamps on cords could grip the irons and take their weight off the patron’s head.',
    citation: {
      label: 'Marjorie S. Joyner, US patent 1,693,515 (1928)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US1693515A/en',
    },
    note: 'Twelve irons and clamps are drawn; the patent’s plate has twenty openings. The stand is shortened, the dome is cut open, and the view moves closer after the first step. The patron, the hair and its wrappings are left out. Colors and motion are illustrative.',
    videoFile: 'permanent-wave-machine.mp4',
    posterStepId: 'iron-drawn-down',
    videoAriaLabel:
      'Joyner’s waving machine on its wheeled stand, then a closer view as one iron is drawn down, opened, and hung from a clamp on a cord',
    steps: [
      {
        id: 'whole-machine',
        title: 'The whole machine',
        caption:
          'A dome on a wheeled stand carries two rings: electric curling irons on wires inside, and clamps on cords outside. The dome is cut open to show the wires fanning out from one cable.',
      },
      {
        id: 'iron-drawn-down',
        title: 'An iron drawn down',
        caption:
          'One iron, in copper, is lower on its lengthened wire, with its jaws open to take a wrapped lock of hair. Take-up devices on the wires, the small dark beads, set their length.',
      },
      {
        id: 'clamp-takes-weight',
        title: 'The clamp takes the weight',
        caption:
          'The iron has closed, and a clamp grips it. The iron now hangs from the clamp and its cord, and its own wire is slack.',
      },
    ],
  },
  {
    id: 'planter',
    entityIds: ['inv_murray_planter'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'George W. Murray’s planter used its own wheels to shake the seed box. As the machine rolled, gears and a crank moved the hopper from side to side, and seed sifted through its screened bottom. Shovels behind it covered the seed.',
    citation: {
      label: 'George W. Murray, US patent 520,890 (1894)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US520890A/en',
    },
    note: 'The near wheel, the seat, the draft-bail and part of the frame are left out so the mechanism can be seen. The machine is shown in place instead of rolling forward. Seed size, soil, colors and timing are illustrative.',
    videoFile: 'planter.mp4',
    posterStepId: 'shaken-one-way',
    videoAriaLabel:
      'A wheeled planter being put in gear, its copper hopper moving side to side and dropping seed ahead of its shovels',
    steps: [
      {
        id: 'out-of-gear',
        title: 'Out of gear',
        caption:
          'The large gear on the axle stands clear of the pinion and the shovels are raised. The copper hopper is still.',
      },
      {
        id: 'shaken-one-way',
        title: 'Shaken to one side',
        caption:
          'A lever has moved the gear against the pinion. The wheels now turn a crank under the hopper, which rocks a slotted lever and pushes the hopper sideways. Seed falls through the screen.',
      },
      {
        id: 'shaken-back',
        title: 'And back again',
        caption:
          'The crank carries the hopper to the other side and more seed is scattered. The lowered shovels are set to cover the seed and stir the soil.',
      },
    ],
  },
  {
    id: 'precision-resistor',
    entityIds: ['inv_boykin_precision_resistor'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Otis F. Boykin wound resistance wire on a flat strip in separate sections, reversing the winding direction from one section to the next. The patent says this cancels the inductance of the winding, and the strip could be folded to fit a small tube.',
    citation: {
      label: 'Otis F. Boykin, US patent 2,891,227 (1959)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US2891227A/en',
    },
    note: 'The patent says the folded unit may be rolled to fit the tube. It is left flat here so the wire stays visible, which makes the tube look wider than the one in the patent. The number of turns, the colors and the motion are illustrative.',
    videoFile: 'precision-resistor.mp4',
    posterStepId: 'wound',
    videoAriaLabel:
      'Copper-colored wire wound on a flat strip in four sections, the strip folding up, and the folded unit inside a cutaway tube',
    steps: [
      {
        id: 'wound',
        title: 'Wound flat',
        caption:
          'One wire, in copper, is wound around a flat insulating strip in four sections. Each section is wound the opposite way from the one beside it. The teal arrows show the magnetic direction reversing.',
      },
      {
        id: 'folded',
        title: 'Folded',
        caption:
          'The strip folds between the sections, like a pleat. The two ends of the wire come out at opposite ends of the bundle.',
      },
      {
        id: 'sealed',
        title: 'Sealed in a tube',
        caption:
          'The folded unit sits inside an insulating tube, cut open here. Each end of the wire meets a metal terminal, and wax or varnish seals the ends.',
      },
    ],
  },
  {
    id: 'railway-telegraph',
    entityIds: ['inv_woods_railway_telegraphy'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Granville T. Woods used the telegraph wires beside a railway to reach a moving train. The wires and the car’s metal roof acted like the two plates of a condenser, so signals crossed the air between them without a connecting wire.',
    citation: {
      label: 'Granville T. Woods, US patent 373,383 (1887)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US373383A/en',
    },
    note: 'The patent’s figures are circuit diagrams. The table, instrument shapes, car, track, distances and colors are simplified. Teal marks the path of a signal, which could not be seen. The plates are drawn flat; the patent prefers nested cylinders. Not every wire in the circuit is shown.',
    videoFile: 'railway-telegraph.mp4',
    posterStepId: 'across-the-gap',
    videoAriaLabel:
      'A telegraph signal passing from a station to trackside wires, across the air to a railway car’s metal roof, and down to a receiver',
    steps: [
      {
        id: 'key-down',
        title: 'Sent from the station',
        caption:
          'The operator closes the key. The signal passes from the lowest plate to metal plates set in the four telegraph wires and travels along the wires.',
      },
      {
        id: 'across-the-gap',
        title: 'Across the gap',
        caption:
          'The signal crosses the air to the copper-colored metal roof as the car rolls beside the wires. Nothing touches.',
      },
      {
        id: 'in-the-car',
        title: 'Heard in the car',
        caption:
          'From the roof the circuit runs through a condenser and a telephone receiver to the axle and the ground. The listener hears a buzz broken up by the sender’s key.',
      },
    ],
  },
  {
    id: 'safety-hood',
    entityIds: ['inv_morgan_safety_hood'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Garrett A. Morgan’s hood drew air through a long tube that hung near the floor, where the air was usually cleaner. This patent added a second, thinner tube so the wearer could blow smoke out of the air tube with a strong breath.',
    citation: {
      label: 'Garrett A. Morgan, US patent 1,090,936 (1914)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US1090936A/en',
    },
    note: 'The patent draws the hood on a standing man. It is shown here on a plain display stand, with a shorter air tube that hangs straight down in front. The hood and tubes are cut open, and the lower end of the tubes is repeated, enlarged, at right.',
    videoFile: 'safety-hood.mp4',
    posterStepId: 'breathe-out',
    videoAriaLabel:
      'Cutaway of Morgan’s hood on a plain stand as breath clears smoke from the air tube and fresh air follows',
    steps: [
      {
        id: 'smoke-in-tube',
        title: 'Smoke in the tube',
        caption:
          'Smoke, shown as gray balls, has collected in the air tube and hood. The thin tube, in copper, runs from the mouthpiece down inside the air tube and turns up at the bottom.',
      },
      {
        id: 'breathe-out',
        title: 'A strong breath out',
        caption:
          'The wearer blows into the mouthpiece. The breath, in teal, goes down the thin tube, turns, and rushes up the air tube. It pushes the smoke up through the hood and out past the valve at the top.',
      },
      {
        id: 'fresh-air',
        title: 'Fresh air follows',
        caption:
          'Cleaner air from near the floor fills the air tube and hood, and the valve at the top is closed.',
      },
    ],
  },
  {
    id: 'shoe-lasting-machine',
    entityIds: ['inv_matzeliger_lasting_machine'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Jan Earnst Matzeliger’s machine gripped the edge of a shoe upper, pulled it up and over a foot-shaped last, and held it there while a driver set a tack. It then moved the last one step and repeated the action.',
    citation: {
      label: 'Jan Earnst Matzeliger, US patent 274,207 (1883)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US274207A/en',
    },
    note: 'This isolates one stitch of a much larger machine. The cams, drive wheel, feeding spurs, leather guide, smoothing roller, tack distributor and the twisting motion used at the heel and toe are left out. The jaws are drawn closed throughout. The supports, proportions, colors and timing are simplified.',
    videoFile: 'shoe-lasting-machine.mp4',
    posterStepId: 'draw-over',
    videoAriaLabel:
      'Pinchers gripping the edge of a shoe upper, drawing it over an upturned last, and holding it while a tack is driven',
    steps: [
      {
        id: 'grip',
        title: 'Grip',
        caption:
          'The last is held sole up. The copper pinchers have closed on the standing edge of the leather upper. Tacks already hold the finished part of the edge.',
      },
      {
        id: 'draw-over',
        title: 'Draw over',
        caption:
          'The pinchers rise and move in over the sole, stretching the leather across the edge of the last. A spring on their shank limits the pull.',
      },
      {
        id: 'tack',
        title: 'Tack',
        caption:
          'The pinchers lower the leather onto the last and hold it down. Just behind them, the driver comes down its tube and drives a tack.',
      },
    ],
  },
  {
    id: 'squirt-gun',
    entityIds: ['inv_johnson_squirt_gun'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Lonnie G. Johnson’s squirt gun stored pressure before it was fired. A sliding hand pump packed air in above the water, and the trigger opened a valve that let the air push out a continuous stream.',
    citation: {
      label: 'Lonnie G. Johnson, US patent 4,591,071 (1986)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US4591071A/en',
    },
    note: 'This is the gun drawn in the 1986 patent, not the toy later sold in stores. The near half is removed. The two sound generators are left out except for the water-driven wheel. The water level, arrows, colors and motion are illustrative.',
    videoFile: 'squirt-gun.mp4',
    posterStepId: 'shoot',
    videoAriaLabel:
      'A cutaway of Johnson’s squirt gun as its hand pump draws in air, compresses it into the gun, and the trigger releases a stream of water',
    steps: [
      {
        id: 'draw-air',
        title: 'Draw air',
        caption:
          'The grip and pump cylinder, in copper, are forward. Outside air has slipped past a flexible seal into the cylinder. Water fills the handle and the bottom of the gun, with air above it.',
      },
      {
        id: 'compress-air',
        title: 'Compress air',
        caption:
          'The grip has been pulled back. The air in the cylinder has pushed through a one-way valve into the hollow gun, including the scope-shaped reservoir on top. Repeating the stroke raises the pressure.',
      },
      {
        id: 'shoot',
        title: 'Shoot',
        caption:
          'The trigger has opened the valve above the handle. Compressed air pushes water up the tube, past a small wheel and along the barrel to the nozzle. The water level drops.',
      },
    ],
  },
  {
    id: 'steam-lubricator',
    entityIds: ['inv_mccoy_steam_lubricator'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Modern schematic',
    description:
      'Elijah McCoy’s oil cup used steam pressure to open its own valve. Steam pushed a small piston up, the valve lifted, and oil could run down the central tube. A spring closed the valve when the pressure fell.',
    citation: {
      label: 'Elijah McCoy, US patent 129,843 (1872)',
      source: 'Google Patents',
      href: 'https://patents.google.com/patent/US129843A/en',
    },
    note: 'The near side is cut away. The cylinder wall, oil level, lift of the valve, colors and arrows are illustrative. The patent does not explain how the oil gets past the piston at the bottom of the rod.',
    videoFile: 'steam-lubricator.mp4',
    posterStepId: 'steam-lifts',
    videoAriaLabel:
      'A cutaway oil cup whose valve is shut by a spring, lifted by steam, and then limited by a thumb-screw',
    steps: [
      {
        id: 'valve-shut',
        title: 'Valve shut',
        caption:
          'The copper rod carries a valve at the top and a piston at the bottom. The spring holds the rod down, so the valve closes the tube and no oil passes.',
      },
      {
        id: 'steam-lifts',
        title: 'Steam lifts the valve',
        caption:
          'Steam presses on the piston and compresses the spring. The valve rises off the tube and oil enters.',
      },
      {
        id: 'flow-set',
        title: 'Flow regulated',
        caption:
          'The thumb-screw in the cover is turned down. It stops the valve at a lower lift, so less oil passes.',
      },
    ],
  },
  {
    id: 'striking-clock',
    entityIds: ['inv_banneker_striking_clock'],
    kindFilter: 'invention',
    sectionId: 'how-it-worked',
    title: 'How it worked',
    label: 'Illustrative schematic',
    description:
      'Benjamin Banneker, working from a borrowed watch, made a clock with wooden wheels that struck the hours. The clock burned in 1806. This shows the general idea, not his design.',
    citation: {
      label: 'National Park Service, NAMA Notebook: Benjamin Banneker',
      source: 'National Park Service',
      href: 'https://www.nps.gov/articles/000/nama-notebook-benjamin-banneker.htm',
    },
    note: 'This is not a reconstruction. No drawing or part of the clock survives. The number and size of the wheels, the pins, the hammer and the bell are generic and ours, and the power source and dial are left out. The striking is reported in later accounts, not in a record by Banneker.',
    videoFile: 'striking-clock.mp4',
    posterStepId: 'wooden-wheels',
    videoAriaLabel:
      'An opened watch beside plain wooden discs, then large wooden wheels in mesh, then a hammer striking a bell',
    steps: [
      {
        id: 'borrowed-watch',
        title: 'A borrowed watch',
        caption:
          'An opened watch, drawn larger than life, stands beside plain wooden discs. Accounts say Banneker studied a watch and used it as his model.',
      },
      {
        id: 'wooden-wheels',
        title: 'Wooden wheels',
        caption:
          'The discs are now toothed wheels, far larger than those in the watch. He carved the parts by hand. In this generic layout, a pin on the last wheel holds a hammer, in copper, raised.',
      },
      {
        id: 'striking',
        title: 'Striking',
        caption:
          'The wheels turn a little, the pin slips past, and the hammer falls on the bell. Accounts say the clock struck the hours. How Banneker arranged this is not recorded.',
      },
    ],
  },
];

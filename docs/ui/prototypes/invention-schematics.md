# Invention schematics

32 schematics made on December 22, 2026, in the drawing style of the [Cabinet Bed](./cabinet-bed/cabinet-bed.md). With the Cabinet Bed and the [traffic signal](./traffic-signal/traffic-signal.md), every invention record now has a Blender model. Twenty-nine are wired to their web records with captioned stills and a clip served from R2 ([hosting decision](../../security/exhibit-media-hosting.md)). Mobile does not show them yet. Three of the 29 (`ironing-board`, `dough-kneading-machine`, `multiple-effect-evaporator`) are hidden for now, because the site treats their records as sensitive and quiet records omit schematics. Editorial review and the reader check described in `cabinet-bed.md` are still open and belong before the release to `main`.

Held back: `dry-scouring`, whose middle step is a deliberate blank because the method is lost, and `fountain-pen` and `plasma-preservation`, whose records are not published.

Each folder holds `<slug>.py` (scene source), `<slug>.blend`, three 960 × 540 WebP stills, `<slug>.mp4` (73 frames, 24 fps), `<slug>.md` (evidence and interpretation) and `exhibit.json` (draft copy in the shape of `SchematicExhibitSpec`).

![All 32 schematics](./invention-schematics.png)

## Render

From the repository root on macOS. All scenes share [`bs_invention_kit.py`](./bs_invention_kit.py).

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --python-exit-code 1 --python docs/ui/prototypes/<slug>/<slug>.py -- \
  --stills /tmp/<slug> --frames /tmp/<slug>-frames --blend
```

`--check DIR` renders five quick frames, two of them mid-motion.

## Index

| Schematic | Record | Source | Label |
| --- | --- | --- | --- |
| [air-cooling-unit](./air-cooling-unit/air-cooling-unit.md) | `inv_jones_numero_air_cooling` | Joseph A. Numero and Frederick M. Jones, US patent 2,303,857 (1942) | Modern schematic |
| [bus-controller](./bus-controller/bus-controller.md) | `inv_dean_isa_bus_controller` | Mark E. Dean and Dennis L. Moeller, US patent 4,528,626 (1985) | Modern schematic |
| [car-coupling](./car-coupling/car-coupling.md) | `inv_beard_car_coupling` | Andrew Jackson Beard, US patent 594,059 (1897) | Modern schematic |
| [carbon-process](./carbon-process/carbon-process.md) | `inv_latimer_carbon_process` | Lewis H. Latimer, US patent 252,386 (1882) | Illustrative schematic |
| [crop-product-processes](./crop-product-processes/crop-product-processes.md) | `inv_carver_crop_product_processes` | George Washington Carver, US patents 1,522,176 and 1,541,478 (1925) | Illustrative schematic |
| [dough-kneader-roller](./dough-kneader-roller/dough-kneader-roller.md) | `inv_reed_dough_kneader_roller` | Judy W. Reed, US patent 305,474 (1884) | Modern schematic |
| [dough-kneading-machine](./dough-kneading-machine/dough-kneading-machine.md) | `inv_lee_kneading_machine` | Joseph Lee, US patent 524,042 (1894) | Modern schematic |
| [dry-scouring](./dry-scouring/dry-scouring.md) | `inv_jennings_dry_scouring` | Smithsonian Magazine on Thomas L. Jennings’s lost patent | Illustrative schematic |
| [electret-microphone](./electret-microphone/electret-microphone.md) | `inv_west_sessler_electret_microphone` | Gerhard M. Sessler and James E. West, US patent 3,118,022 (1964) | Modern schematic |
| [elevator-door](./elevator-door/elevator-door.md) | `inv_miles_elevator_door` | Alexander Miles, US patent 371,207 (1887) | Modern schematic |
| [far-uv-camera](./far-uv-camera/far-uv-camera.md) | `inv_carruthers_far_uv_camera` | George R. Carruthers and Thornton Page, “Far UV Camera/Spectrograph,” Apollo 16 Preliminary Science Report, NASA SP-315 (1972) | Modern schematic |
| [fountain-pen](./fountain-pen/fountain-pen.md) | `new_inv_fountain_pen_improvement` | William B. Purvis, US patent 419,065 (1890) | Modern schematic |
| [gamma-electric-cell](./gamma-electric-cell/gamma-electric-cell.md) | `inv_sampson_miley_gamma_cell` | Henry T. Sampson and George H. Miley, US patent 3,591,860 (1971) | Modern schematic |
| [gong-signal-chair](./gong-signal-chair/gong-signal-chair.md) | `inv_benjamin_gong_signal_chair` | Miriam E. Benjamin, US patent 386,289 (1888) | Modern schematic |
| [hairbrush](./hairbrush/hairbrush.md) | `inv_newman_hairbrush` | Lyda D. Newman, US patent 614,335 (1898) | Modern schematic |
| [home-security-system](./home-security-system/home-security-system.md) | `inv_brown_home_security` | Marie Van Brittan Brown and Albert L. Brown, US patent 3,482,037 (1969) | Modern schematic |
| [ice-cream-disher](./ice-cream-disher/ice-cream-disher.md) | `inv_cralle_ice_cream_disher` | Alfred L. Cralle, US patent 576,395 (1897) | Modern schematic |
| [illusion-transmitter](./illusion-transmitter/illusion-transmitter.md) | `inv_thomas_illusion_transmitter` | Valerie L. Thomas, US patent 4,229,761 (1980) | Modern schematic |
| [ironing-board](./ironing-board/ironing-board.md) | `inv_boone_ironing_board` | Sarah Boone, US patent 473,653 (1892) | Modern schematic |
| [laserphaco-probe](./laserphaco-probe/laserphaco-probe.md) | `inv_bath_laserphaco` | Patricia E. Bath, US patent 4,744,360 (1988) | Modern schematic |
| [multiple-effect-evaporator](./multiple-effect-evaporator/multiple-effect-evaporator.md) | `inv_rillieux_evaporator` | Norbert Rillieux, US patent 4,879 (1846) | Modern schematic |
| [network-performance-monitoring](./network-performance-monitoring/network-performance-monitoring.md) | `inv_croak_voip_packet` | Marian Croak and Hossein Eslambolchi, US patent 7,599,359 (2009) | Illustrative schematic |
| [permanent-wave-machine](./permanent-wave-machine/permanent-wave-machine.md) | `inv_joyner_permanent_wave_machine` | Marjorie S. Joyner, US patent 1,693,515 (1928) | Modern schematic |
| [planter](./planter/planter.md) | `inv_murray_planter` | George W. Murray, US patent 520,890 (1894) | Modern schematic |
| [plasma-preservation](./plasma-preservation/plasma-preservation.md) | `new_inv_blood_plasma_preservation` | Becoming “the Father of the Blood Bank,” 1938-1941, Charles R. Drew Papers | Illustrative schematic |
| [precision-resistor](./precision-resistor/precision-resistor.md) | `inv_boykin_precision_resistor` | Otis F. Boykin, US patent 2,891,227 (1959) | Modern schematic |
| [railway-telegraph](./railway-telegraph/railway-telegraph.md) | `inv_woods_railway_telegraphy` | Granville T. Woods, US patent 373,383 (1887) | Modern schematic |
| [safety-hood](./safety-hood/safety-hood.md) | `inv_morgan_safety_hood` | Garrett A. Morgan, US patent 1,090,936 (1914) | Modern schematic |
| [shoe-lasting-machine](./shoe-lasting-machine/shoe-lasting-machine.md) | `inv_matzeliger_lasting_machine` | Jan Earnst Matzeliger, US patent 274,207 (1883) | Modern schematic |
| [squirt-gun](./squirt-gun/squirt-gun.md) | `inv_johnson_squirt_gun` | Lonnie G. Johnson, US patent 4,591,071 (1986) | Modern schematic |
| [steam-lubricator](./steam-lubricator/steam-lubricator.md) | `inv_mccoy_steam_lubricator` | Elijah McCoy, US patent 129,843 (1872) | Modern schematic |
| [striking-clock](./striking-clock/striking-clock.md) | `inv_banneker_striking_clock` | National Park Service, NAMA Notebook: Benjamin Banneker | Illustrative schematic |

## Records corrected

Found while reading the patents, checked against the scans by a second reader, and corrected on the live records and in `invention-cohort.ts` on December 22, 2026. The person record for Alexander Miles repeated the drum error and was corrected too. The second column is the old text.

| Record | The record said | The source says |
| --- | --- | --- |
| `inv_miles_elevator_door` | The belt "engages drums at each floor"; levers slide "the shaft and cage doors" | The drums are at the head and bottom of the shaft. The levers slide the cage doors; the belt itself covers the shaft openings. An operator presses a foot-piece to engage the levers. |
| `inv_rillieux_evaporator` | US 4,879 (1846) is the multiple-effect evaporator patent | US 4,879 describes heating one pan with vapor from another as already in use, and refers to his patent of August 26, 1843 (US 3,237). Claim 2 of US 3,237 covers a vacuum pan supplied with vapor from another pan. Both are now cited. |
| `inv_west_sessler_electret_microphone` | "The specification describes an electret microphone" | It describes a condenser earphone and says the transducer "may also be employed as a microphone". |
| `inv_woods_railway_telegraphy` | "without new equipment on the line itself" | Metal plates are interposed in the line wires at stations. |
| `inv_reed_dough_kneader_roller` | Her signing with a mark is "not inferred from the patent" | The patent prints her name with "her mark". |
| `inv_benjamin_gong_signal_chair` | Describes only the gong | The patent also has a visible signal that stays until reset. |
| `inv_morgan_safety_hood` | The specification describes a hood that supplies air | This patent assigns the hood and air tube to an earlier application and claims the added blow-out tube. |
| `inv_dean_isa_bus_controller` | A "bus-control apparatus" | The part the patent calls the bus controller is an existing Intel chip. The invention is the logic that lets a card take over the bus. |
| `inv_latimer_carbon_process` | "Longer-lasting carbon conductors" | The patent's stated problem is blanks breaking and distorting while being charred. Longer life is now attributed to Lemelson-MIT. |
| `inv_croak_voip_packet` | Measurement "is what let carriers move voice onto packet networks at all" | The patent describes VoIP providers already operating. |
| `inv_mccoy_steam_lubricator` | The specification describes oiling "without stopping the engine" | The specification does not use that phrase. That claim is now attributed to the National Inventors Hall of Fame. |
| `inv_banneker_striking_clock` | Title says the clock struck | The three cited sources, as fetched, do not mention striking. Martha Tyson's 1854 account now supports it. |

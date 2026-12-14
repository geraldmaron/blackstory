# Sarah E. Goode’s cabinet bed

[Play the schematic animation](./cabinet-bed.mp4) · [Open the Blender scene](./cabinet-bed.blend) · [Read the original patent drawings](https://patentimages.storage.googleapis.com/0c/d4/20/e3dfe1d0327e7e/US322177.pdf)

The web and mobile apps use this schematic in the **How it worked** section of the [Cabinet Bed record](https://blackstory.app/invention/cabinet-bed). It needs editorial review and a reader test before publication.

## How it worked

Goode designed one piece of furniture to serve as a desk during the day and a bed at night. Watch the writing surface. As the bed opens, it becomes the headboard.

### 1. The desk

![Two upright sections meet beneath the writing surface. The desk compartments sit above them.](./desk.png)

The center frame stays on the floor. The head and foot of the bed stand upright on opposite sides of it. The desk is fastened to the head section.

### 2. The hinges

![The two sections swing apart. The writing surface turns with the left section, and the jointed brace begins to straighten.](./opening.png)

The sections swing outward on their hinges. Follow the joint in the middle of the brace as the two ends move apart.

### 3. The bed

![The former writing surface stands upright at the left. The two sections lie flat with a raised support between them and a straight brace along the side.](./bed.png)

The compartments now sit behind the headboard. A support has risen under the center of the bed. The braces hold the two ends in position.

## Evidence and interpretation

Sarah E. Goode, [US patent 322,177, *Cabinet-bed*](https://patents.google.com/patent/US322177A/en), granted July 14, 1885. Compare the desk in figures 1 and 2 with the unfolded bed in figure 3. The specification describes the fixed center A, hinged sections B and C, desk D, auxiliary support E and a jointed brace on each side.

The animation is a modern explanatory drawing. Dimensions, timing, colors, panel details, leg movement and the path of the center support are illustrative. The view cuts away part of the cabinet and simplifies the bedding. It omits the roll cover, sliding writing extension, springs, suspension links and catches. It cannot establish how a finished example looked or how it felt to open.

## Reader check before publication

Give one group the original drawings and the same short introduction as another group who also see the animation. Offer the three captioned stills in reading order for anyone who prefers them. Record which version each reader saw.

Ask readers which part stayed still, what the writing surface became, and what supported the middle. Ask which details came from the patent and which they inferred. Keep the patent drawings alone if the model adds confusion or readers take illustrative details as evidence. Test this before extending the approach to other inventions.

## Reproduce the prototype

The [scene generator](./cabinet-bed.py) runs in background mode with Blender 5.3.1. From the repository root on macOS, render the three stills with the following command. Use `-a` in place of `-f 1,49,97` for the full sequence.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --python-exit-code 1 --python docs/ui/prototypes/cabinet-bed/cabinet-bed.py \
  -o /tmp/cabinet-bed-#### -f 1,49,97
```

The generator checks the folded and unfolded positions, brace connections, support clearance and camera framing. The editable scene has markers at frames 1, 49 and 97. The preview uses 960 × 540 pixels at 24 frames per second.

```sh
ffmpeg -framerate 24 -i /tmp/cabinet-bed-%04d.png -c:v libx264 -crf 15 \
  -pix_fmt yuv420p -movflags +faststart /tmp/cabinet-bed.mp4
```

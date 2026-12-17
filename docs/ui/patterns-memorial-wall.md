# Memorial wall

[Protected experiences P-01](./PROTECTED-EXPERIENCES.md) governs the web Memorial.
The handwriting stays live. Blender provides positions and perspective only.
The names, years and places come from the existing memorial roll.

## Opening and approach

- A few complete names are legible from the first painted frame. The other hands
  begin faintly and surface over time. Positions follow the available space on each
  screen. No name has a reserved position.
- Each foreground name has space for its year and place when known. Measure the
  full rotated bounds of nearby handwriting, including when the foreground wraps.
- Scroll moves the three layers a short distance towards the reader and shifts
  optical depth-of-field focus gently from the mid plane toward the near plane.
  Desktop landscape uses a 50 mm camera rig (`1440×900`); portrait and narrow
  screens (`width < 700` or `height > width`) use a dedicated 35 mm portrait rig
  (`390×844`) with gentler vertical travel and two portrait opening anchors. Draw
  and hit-test in the same projected coordinates. The page keeps its ordinary scroll.
- Hold a name to bring it forward until release. A tap selects it until another
  tap or Escape. The shell’s Hold still switch pauses the wall. Reduced motion
  and a saved pause open on a composed still with no camera movement.
- Scrolling reaches the server-rendered alphabetical list. Preserve the content
  note, letter links, finder and provenance. A search must hide both nonmatching
  entries and empty groups. Clearing the field restores the roll.

## Reproducing the geometry

Run `blender --background --factory-startup --python-exit-code 1 --python docs/ui/prototypes/atlas.py -- --memorial-only`
from the repository root. The checked-in output is `memorial-approach.json` beside
the wall component. Check the opening, a long name, a press after scrolling,
pause and resume across navigation, and reduced motion on wide and narrow screens.

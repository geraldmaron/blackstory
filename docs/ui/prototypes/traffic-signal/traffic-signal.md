# Garrett A. Morgan’s three-position traffic signal

Source: Garrett A. Morgan, [US patent 1,475,024, *Traffic signal*](https://patents.google.com/patent/US1475024A), granted November 20, 1923.

## How it worked

Morgan’s hand-cranked signal post added a third position—an all-way clearance pause—between stop and go so crossing traffic and pedestrians could clear the intersection before directions reversed.

1. **Flow:** One pair of arms holds cross traffic horizontal while the perpendicular street remains open.
2. **All-way clearance:** Turning the hand crank sets both pairs of arms to half-mast, holding all directions so the intersection clears.
3. **Reverse:** Completing the turn opens the cross street and raises the opposing arms to hold the first direction.

## Evidence and interpretation

This animation and its three stills are modern explanatory schematics. Proportions, gear housing, blade finishes, and intersection markings are illustrative. They do not establish how a specific street installation was built or painted.

## Reproduce

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup \
  --python-exit-code 1 --python docs/ui/prototypes/traffic-signal/traffic-signal.py -- --stills
```

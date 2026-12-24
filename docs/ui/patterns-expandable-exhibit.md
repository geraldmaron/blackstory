# Pattern: Expandable Exhibit

Shared fullscreen expansion pattern for interactive 3D scenes, Blender schematics, and archival
figures (`apps/web/src/components/patterns/ExpandableExhibit.tsx`, `expandable-exhibit.css`).

## Surfaces

| Surface | Integration | Fullscreen behavior |
| --- | --- | --- |
| `/presidents` 3D Ribbon Table (`PresidentsReliefExhibit.tsx`) | `useExhibitFullscreen` + `ExhibitFullscreenButton` in `.bs-ribbon__topbar` | Expands `.bs-ribbon` edge to edge (`100vw x 100dvh`); `ResizeObserver` resizes the WebGL canvas; exits fullscreen cleanly before opening the slide-over evidence drawer |
| Invention schematics, Traffic Signal, Hayti Corridor (`schematic-exhibit.tsx`) | `useExhibitFullscreen` + `ExhibitFullscreenButton` beside `Animation / Steps` | Expands the frame, controls, and citation receipt to full viewport |
| Cabinet bed exhibit (`cabinet-bed-exhibit.tsx`) | `useExhibitFullscreen` + `ExhibitFullscreenButton` beside `Animation / Steps` | Expands the frame, controls, and citation receipt to full viewport |
| Story figures, galleries, media-text (`StoryFigure.tsx`) | `ExpandableExhibit` (`variant="overlay"`) with `expandedContent` | Opens full-resolution `image.url` with caption and credit receipt in a portaled dialog |
| Data and story chart figures (`FigureBody.tsx`) | `ExpandableExhibit` (`variant="toolbar"`) | Expands the chart, view switch, and source receipt to full viewport |
| Methodology Blender plates (`MethodologyFigures.tsx`) | `ExpandableExhibit` (`variant="overlay"`) with `expandedContent` | Opens full-resolution isometric Blender plate with caption |

## Behavior and Protected Rules

1. **Hybrid fullscreen (desktop + iOS Safari):** Entering fullscreen immediately activates a
   fixed full-viewport surface (`100vw x 100dvh`) with body scroll lock and `Escape` dismissal,
   and augments it with `Element.prototype.requestFullscreen()` synced via `fullscreenchange`
   where supported.
2. **Dignity law (P-04):** Passing `disabled={true}` for `quiet` / harm-adjacent exhibits
   renders children untouched with no expand control or enlargement wrapper.
3. **No scroll jump on exit:** Restoring focus to the trigger button passes
   `{ preventScroll: true }` so closing fullscreen preserves reading position.
4. **Progressive enhancement:** Expand buttons hide cleanly under `@media (scripting: none)`.
5. **Accessibility:** Flat-matte button with visible label (`Fullscreen` / `Expand` / `Exit fullscreen`),
   `aria-expanded`, `:focus-visible` ring, and 44px minimum touch height on narrow viewports.

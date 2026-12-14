# Cinematic Map Backdrop

**Status: Binding — reusable, cross-surface.** Supersedes the home-only "map behind hero" treatment in [`design-direction-v6-home.md`](./archive/design-direction-v6-home.md) by generalizing it into one pattern every map-bearing surface shares. Builds on (does not replace) [`patterns-map-canvas.md`](./patterns-map-canvas.md) (persistent `MapStage`, `../decisions-carryover.md`, "Persistent map canvas", ADR-017) and [`patterns-map-entity-encoding.md`](./patterns-map-entity-encoding.md) (pin color/shape). Governed by [`brand.md`](./brand.md) (flat matte, copper discipline, dignity) and [`story.md`](./story.md) (voice).

Token contract: `--ds-easing: cubic-bezier(0.16, 1, 0.3, 1)`, `--ds-duration-fast 160ms` / `--ds-duration-base 280ms` / `--ds-duration-slow 480ms` (`packages/ui/src/styles/tokens.css`, `packages/ui/src/tokens/foundation.ts`, mobile `apps/mobile/src/ui/tokens/generated/motion.generated.ts`). Camera timings from `apps/web/src/lib/map-experience/camera-presets.ts` and mobile `apps/mobile/src/features/map/mapCamera.ts`.

---

## 1. What it is

A **persistent map plate sits behind the page content** on any surface that has geography. The map is a continuous cinematic backdrop, not a widget the reader has to fight. The reader scrolls the page normally; the map only takes gestures when the reader explicitly asks for it.

The pattern has exactly **three states**. Every adopting surface uses the same three; surfaces differ only in their copy and which camera presets they visit.

| State | What the reader sees | Map gestures | Page scroll |
|---|---|---|---|
| **Rest** (default) | Content over a locked, dimmed map. The map is framed on a relevant place and holds still (or drifts imperceptibly). | Locked (`pointer-events: none`) | Natural — the whole page scrolls |
| **Invite** (optional intro) | As the reader scrolls the first 1–3 "beats", the camera flies between framed places and preview-pulses the entity each beat names. Still no hand gestures. | Locked; camera is scroll-driven | Natural — scroll drives the camera |
| **Engaged** (hands-on) | The reader taps **Explore the map**. The scrim lifts, editorial content and footer recede, the full surface takes touch. Site primary nav stays visible for wayfinding. A single **✕ / Close** relocks and restores the content. | Live (pan/zoom/select) | Suspended while engaged |

**Rule of the pattern:** the map is *locked until invited*. This is what keeps scrolling natural and stops the "map flashes as if loading" problem (the plate mounts once, settles once, and is never re-initialized on scroll). See [repo-96j2](#) / [repo-mrmh](#) for the paint-stability fixes this pattern depends on.

### When to use

- Any surface with a `MapStage` behind editorial content: `/` (home), `/explore`, `/history`, `/entity/[id]` place context, and the mobile Explore tab.
- **Do not** use the Invite (scroll-scene) state on utility pages or dense index surfaces — those use **Rest → Engaged** only. Invite is for landing/narrative surfaces with a story spine.

---

## 2. Interaction contract (identical on web and mobile)

1. **Rest is the resting state.** Load into Rest. Never auto-engage. Never start hand-gesture capture without an explicit user action.
2. **Scroll is sacred.** In Rest and Invite, the marker/canvas layer is `pointer-events: none`. Vertical scroll must never be intercepted, on either platform. On mobile the map plate must not steal the scroll gesture from the content sheet.
3. **Engage is one control.** A persistent, always-visible **Explore the map** control (copper, ≥44px touch target) is the only way into Engaged. It is `position: sticky`/floating so it is reachable without scrolling.
4. **Relock is always available.** In Engaged, a **✕ / Close** control (≥44px, top-trailing) returns to Rest, deselects any entity, and restores the camera to the surface's home preset. `Escape` does the same on web.
5. **Selection is single-feature.** Selecting an entity toggles state on that one feature only. Deselecting touches only that feature. Neighbors never repaint. (This is the fix for the neighbor-flash bug; do not re-filter or re-encode the whole source on selection — use feature-state or a dedicated one-feature selection layer.)
6. **Selected entity shows a pulsing orientation ring.** Copper ring + Archive-Paper inner rim (dual signal on the dark plate). Static enlarged ring under reduced motion.

---

## 3. Motion grammar

Reuse the existing cinematic camera system; do **not** invent new easing.

- **Camera flights** use `camera-presets.ts` (web) / `mapCamera.ts` (mobile): `national` (2000–2600ms) → `state` (1600ms) → `locality`/`point` (1200ms), authored slow-out curve.
- **Chrome transitions** (scrim fade, content recede, control show/hide) use `--ds-duration-base` (280ms) with `--ds-easing`.
- **Selection pulse**: 1.8s ease-in-out loop, copper ring scales ~1→2.1 while fading 0.9→0.12. One ring, one feature.
- **Rest drift** (optional, home/landing only): ≤2% translate over ≥20s, disabled the moment a camera flight or Engaged begins so it never fights an authored transform.

### Reduced motion (mandatory)

Read platform preference: web `@media (prefers-reduced-motion: reduce)` (already collapses `--ds-duration-*` to `0.01ms` in `tokens.css`); mobile `apps/mobile/src/ui/useReduceMotion.ts`.

- Camera flights become cuts (`jumpTo` on web, non-animated `setCamera` on mobile) with full framing parity — same destination, no in-between.
- Pulse ring stops animating and renders as a static enlarged ring (opacity ~0.85, scale ~1.35).
- Rest drift is disabled entirely.
- Scrim/content transitions become instant.

---

## 4. Accessibility contract

- **Keyboard:** `Explore the map` and `Close` are real buttons in tab order. Entities are focusable in Engaged; `Enter`/`Space` selects; `Escape` closes. Focus moves to `Close` on engage and returns to `Explore the map` on close.
- **Focus-visible:** copper/paper `:focus-visible` ring on every control and entity.
- **Touch:** all controls ≥44px.
- **No color-alone:** selection is signaled by the ring *and* the label chip, not hue alone. Kind does not change the map mark; precision does (dot, ring, none) per `patterns-map-entity-encoding.md`, and kind shows in lists and badges.
- **Announce state:** engage/close toggles `aria-pressed`; the map region gets an `aria-label` that names the current framing.
- **Locked map is inert to AT:** in Rest/Invite the marker layer is `aria-hidden` and non-focusable so screen-reader and keyboard users are not trapped in a map they cannot yet use.

---

## 5. Paint order & pointer-events (web)

Extends the contract in `apps/web/src/app/explore/explore.css`.

```
z 0   .ds-map-stage        persistent MapLibre canvas (`../decisions-carryover.md`, "Persistent map canvas", ADR-017), fixed plate
z 1   .ds-map-scrim        gradient legibility scrim; opacity 1 (Rest) → 0 (Engaged)
z 2   .ds-cinematic-content page content / beats; pointer-events pass through to scroll
z 3   .ds-cinematic-rail    Explore-the-map control (sticky), Close (Engaged only)
```

- Rest/Invite: `.ds-map-stage` markers `pointer-events: none`; content scrolls.
- Engaged: scrim `opacity: 0`, markers `pointer-events: auto`, and the page recedes — see below.
- Never use `clip-path` to inset the map (WebGL reliability) — use fixed viewport geometry via `hero-map-inset.ts` `applyHeroMapInset()` / `clearHeroMapInset()`.

**Engaged recedes editorial chrome, not primary nav.** `CinematicMapProvider` mirrors Engaged onto `<html>` as `data-cinematic-engaged`, and `cinematic-map.css` keys off `:root[data-cinematic-engaged]` to fade + `visibility: hidden` the site footer, anything the route marks `data-cinematic-recede`, and the route's `edition-atmosphere` wash. The site header (`.ds-shell-header`) stays visible and interactive so wayfinding survives Engaged. Document scroll suspends; `.ds-cinematic-rail` pins below `--ds-island-clearance`. Explore's decade dock is in the Engaged hit list (`pointer-events: auto`, above the rail). Fading only `.ds-cinematic-content` without document-level recede leaves surrounding page chrome legible over a live map, which reads as "the map zoomed in on top of the page" rather than a transition into it.

**The plate's geometry change is animated, and the camera is fitted after it lands.** `animateHeroMapPlate()` (`hero-map-inset.ts`) transitions the plate box between hero-inset and full-bleed, resizing the GL buffer every frame so the canvas does not stretch, and runs the camera fit only once the box has stopped moving — a fit computed mid-flight lands off-center. Reduced motion skips straight to the destination.

## 5b. Sheet & pointer-events (mobile)

- Map plate is the base layer; content rides in `AppBottomSheet` (`apps/mobile/src/ui/AppBottomSheet.tsx`) via the Explore wrapper (`apps/mobile/src/features/explore/ExploreBottomSheet.tsx`).
- The sheet owns vertical scroll inside its own body; the map owns the canvas above and behind it.
- Browse = sheet at peek/half over a **live** map. Immersive = sheet collapses toward peek and the chrome recedes; **Expand the map** lives in the sheet header, the collapse control floats top-trailing.
- Pass `reduceMotion` from `useReduceMotion.ts` into `AppBottomSheet` and every camera call.

### The lock does not apply to a map-led screen

Section 2 rule 1 locks the map because on web the plate is a **backdrop inside a scrolling
document**: a live map there eats the wheel and the page stops scrolling. That is a real
constraint and the Door still depends on it.

Native Explore is not that surface. The map is the screen, there is no document scroll to
protect, and the bottom sheet already owns its own gesture area. Applying the backdrop lock there
produced a map that ignored a deliberate pan, swallowed pin taps, and hid its own canvas from
VoiceOver and TalkBack until the reader found a button — three ways of telling a reader the map
had failed.

So on a map-led screen:

- gestures are **always live**; nothing gates pan, zoom, rotate or pitch on a posture flag;
- a pin press **always** selects, in every posture;
- the canvas is **never** hidden from assistive tech;
- `rest` / `engaged` describe **chrome posture only** — how much surface the map gets — and the
  reader controls that with one explicit control in each direction;
- leaving the immersive posture restores chrome and **keeps** the selection and the camera. An
  exit that also deselects and flies home is not an exit, it is a reset.

`MapScreen`'s `gesturesEnabled` prop (default true) exists for a genuine still plate — a story's
map moment, a printed-frame preview — not for a posture.

---

## 6. Reusable module (to build)

Web reusable family under `apps/web/src/components/patterns/cinematic-map/` (import CSS once per route):

| Export | Kind | Role |
|---|---|---|
| `CinematicMapProvider` | context | Holds `state: 'rest' \| 'invite' \| 'engaged'`, `selectedEntityId`, and the camera driver. One per route with a `MapStage`. |
| `useCinematicMap()` | hook | `{ state, engage(), close(), select(id), deselect(), flyTo(preset) }`. `select`/`deselect` mutate a single feature only. |
| `ExploreMapControl` | component | The copper "Explore the map" button (sticky). ≥44px, `aria-pressed`. |
| `CinematicScrim` | component | Gradient scrim; binds opacity to state. |
| `MapIntroBeat` | component | One Invite beat: on scroll-into-view it calls `flyTo(preset)` + `select(entityId)`. Uses `IntersectionObserver`; guarded so it is inert while `engaged`. |
| `cinematic-map.css` | styles | Scrim, rail, engaged transitions — `--ds-*` tokens only. |

Mobile reuses `AppBottomSheet` + `mapCamera.ts`; add a `useCinematicMap` equivalent in `apps/mobile/src/features/map/` that drives the same three states and the single-feature selection.

Selection paint (both platforms) must go through the map's **feature-state / dedicated selection layer**, never a whole-source refilter. See `apps/mobile/src/features/map/entity-paint.ts` and web `explore-style.ts`.

---

## 7. Do / Don't

**Do**
- On a scrolling editorial surface, load into Rest and keep the map locked until the reader taps Explore.
- On a map-led screen, keep gestures live from first paint and let posture control chrome, not permission.
- Mount the map once and reuse it (`MapStage`); animate the camera, never remount.
- Toggle selection on a single feature; keep neighbors untouched.
- Give every camera move a reduced-motion cut with identical framing.

**Don't**
- Don't capture pan/zoom under scrolling content.
- Don't re-encode the GeoJSON source or re-filter all pins on select/deselect.
- Don't animate the Rest drift and an authored camera flight on the same element at once.
- Don't add bevels, glows, or shadows to the plate or rings (brand: flat matte).
- Don't use the Invite/scroll-scene state on utility or dense-index surfaces.

---

## 8. Copy

Per [`story.md`](./story.md): evidence-before-assertion, sentence case, no em dashes on the surface.
- Web engage control: **Explore the map**. Close control: **Close** (icon ✕ with `aria-label="Close map"`).
- Native posture controls: **Expand the map**, and a collapse control labeled **Show the records list** — it names what comes back, not what is being left.
- Invite beats: name a place and what happened there; the map is the index, not decoration.

---

## 9. Tests

- Pure state machine (`rest → invite → engaged → rest`) and single-feature selection reducer — unit tested (mirror `browse-mode.test.tsx`).
- Reduced-motion branch: assert cuts (`jumpTo`/instant) replace flights.
- Pointer-events (scrolling surfaces): assert markers are inert in Rest and live in Engaged.
- Map-led screens: assert the opposite — gestures live in every posture, a pin press selects in every posture, and the canvas is never hidden from assistive tech.
- A11y: focus moves to Close on engage and back on close; Escape closes (web).

---

## 10. Adoption checklist (per surface)

1. Wrap the route's `MapStage` in `CinematicMapProvider`; render `CinematicScrim` + `ExploreMapControl`.
2. Choose the surface's home camera preset and, if a landing/narrative surface, its Invite beats (`MapIntroBeat` list).
3. Wire selection through feature-state; confirm deselect leaves neighbors unchanged.
4. Verify reduced motion, keyboard, 44px targets, light + dark.
5. Add the surface to the adopters table in [`patterns-registry.md`](./archive/patterns-registry.md) and cite this doc in the surface's `design-direction-v6-*.md`.
6. Mobile: verify on a Release build via `pnpm mobile:ios:verify` (not Metro).

## Durham approach on the web

The scroll distance from the end of By decade to Parrish Street drives the camera. Blender
samples relative zoom, pitch and bearing in [atlas.py](./prototypes/atlas.py). MapLibre
keeps the live geography and the release supplies the coordinates. The track runs backwards
on upward scroll. A missing destination skips its track. Hold still and reduced motion cut
between stops and remove idle drift. No film or second map canvas is loaded.

From the repository root, regenerate the track and the chapter and map illustrations with
Blender 5.3.1 using `blender --background --factory-startup --python-exit-code 1 --python docs/ui/prototypes/atlas.py`.

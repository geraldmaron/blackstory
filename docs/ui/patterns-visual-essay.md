# Pattern: Visual-Essay Exhibits (Blender & Scrollytelling)

**Status:** Binding UI & evidence pattern (amended 2026-12-26)  
**Applies to:** Blender-rendered narrative plates, progressive multi-beat story exhibits, `/data` relational evidence exhibits (`GreatMigrationEvidenceExhibit.tsx`, `CocaineJurisdictionAndThresholdExhibit.tsx`), and 3D WebGL archival tables (`docs/ui/prototypes/bs_blender_kit.py`, `apps/web/public/exhibits/`, `/data`, `/stories`, `/presidents`, `/lives`).  
**Binds with:** [PROTECTED-EXPERIENCES.md](./PROTECTED-EXPERIENCES.md) (P-02, P-03, P-04, P-06), [juxtaposition-not-causation.md](../methodology/juxtaposition-not-causation.md), [brand.md](./brand.md), [story.md](./story.md).

## Purpose

Explain complex historical mechanisms, statutory rules, and longitudinal data with clear spatial staging and progressive multi-beat pacing—without importing sensationalist explainer tropes that imply unproven causation or dramatize harm.

## Four-Lane Material Grammar (In-Frame Honesty)

Every visual-essay frame must encode its evidence lane directly in material and geometry so a single clipped or shared screenshot can never be misread as observed history when it shows a statutory formula, a modeled estimate, or a missing archival span.

| Evidence lane | Visual & material encoding (`bs_blender_kit.py`) | Required in-frame text / label | Forbidden visual encoding |
|---|---|---|---|
| **Observed / Tabulated** (`observed` \| `tabulated`) | Solid matte archival forms in **Ink** (`#272520`), **Copper** (`#984824` for focal highlight, 10–15% max), or **Bank** (`#50716F`) | Source custodian + reference period (e.g. `BJS NCJ 310197 · 2013–2023`) | Smoothing across reporting gaps or vintage seams |
| **Statutory Mechanic** (`statutory_rule`) | Ruled architectural brass / drafting **Sand** (`#E9BF85`) + crisp **Line** (`#746C5E`) calibration ticks on a distinct blueprint/rule plane | Statute citation + exact rule inputs (e.g. `21 U.S.C. 841 · 28g baseline`) and `"Statute on paper"` badge | Blending statutory trigger bars into observed population charts as if statute text equals real-world receipt |
| **Modeled / Replicated Scenario** (`modeled`) | Open outline, dashed/hatched boundary, or translucent ghosted range in **Water** (`#BDD0CC`) / **Stone** (`#B9AE9B`), showing range rather than a false pinpoint | Author/model name + key assumptions + uncertainty bounds **inside the frame** | Solid opaque blocks identical to observed data, or assumptions buried in a collapsible footer |
| **Archival Gap / Vintage Seam** (`insufficient_evidence`) | Recessed carved trough or stepped seam in **Faint** (`#DCD4C6`) / recessed tablet wall (`#C4BAAA`) | Exact missing span or seam note (e.g. `1987–2009: no verified annual per-race national rate`) | Interpolated dotted curves that look like measured trends |

## Motion & Camera Rules (P-02, P-03, P-04)

- **Medium split (binding):**
  - Use **Blender with Freestyle ink linework** for physical artifacts, patent mechanisms, and architectural exhibits (`laserphaco-probe`, `cabinet-bed`) where real 3D structure clarifies how an object works. Always pair those plates with a sharp 2-second mechanical/human stakes sentence.
  - Use **bespoke, borderless 60fps Canvas/SVG or editorial scrollytelling**—designed and visually verified per surface rather than bolted on as generic wrappers—for data stories, policy mechanics, matrices, and verification flows instead of static `primitive_cube_add` Blender stills.
- **Allowed:** Measured orthographic or tabletop camera glides, spring-damped scroll choreography, optional `Auto-glide` (yields immediately on user wheel/touch), continuous object morphing (e.g. 100 statutory weight units reforming into 100 observed defendants and zooming out to system scale), and `prefers-reduced-motion` instant-snap step navigation.
- **Forbidden:** Aggressive push-ins, camera shake, pulsing alarm colors, sweeping single-cause arrows across multi-causal history, sharp map pins over state/regional estimates, dashboard card-in-card chrome around editorial visuals, or harm-spectacle animations.

## Checklist Before Publishing Any Visual Essay

1. Every frame displays an in-frame evidence-lane key distinguishing `Observed`, `Statutory rule`, `Modeled`, and `Archival gap` where present.
2. Any `statutory_rule` beat is paired with an `observed` enforcement or system-scale beat so readers see both what the law wrote and what happened in practice.
3. Every reporting gap or dataset vintage seam is rendered as an explicit break or carved recess—never bridged silently.
4. Statutory gram thresholds (`5g / 28g / 50g / 280g / 500g`) use a flat 2D ruled calibration scale rather than ungrounded 3D powder volume cones, and multi-jurisdiction studies carry in-frame sample-scope badges (`68 non-Southern SMSAs`, `130 non-Southern CZs`) alongside dynamic yearly federal-versus-state custody shares.
5. Both light (`#F7F3EE`) and dark (`#141311`) themes and reduced-motion step navigation are verified.

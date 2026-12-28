# Protected Experiences Register

**Status:** binding (2026-08-31).  
**Authority:** overrides aesthetic modernization, visual-model preference, and route template normalization.  
**Branch verified against:** `cursor/v10-modernization` (door tip + staging merge).

These constraints are non-negotiable for BlackStory v10 and later. Implementation cleanup is allowed only when the rendered experience remains materially equivalent.

---

## P-01 Memorial wall (immutable experience)

**Route:** `/memorial`  
**Primary implementation (amended 2026-12-23 below):**

- `apps/web/src/app/memorial/page.tsx`
- `apps/web/src/app/memorial/MemorialSections.tsx`
- `apps/web/src/components/patterns/memorial-wall/memorial-names.ts`
- `apps/web/src/components/patterns/memorial-wall/memorial-entity-links.ts`
- `apps/mobile/src/features/memorial/MemorialScreen.tsx`
- Retired on 2026-12-23: `MemorialWallAtmosphere.tsx`, `memorial-wall-field.ts`, and the `/memorial` `"Hold still"` toggle in `WorldControls.tsx`

**Immutable visible experience:**

| Element | Rule |
|---|---|
| Handwritten names wall | Must remain the opening atmosphere |
| `MemorialWallAtmosphere` | Must remain the background layer |
| Quiet opening composition | Bare kicker/title; no stacked lede/prose cluttering the wall |
| Opening controls | None inside the wall. The "Read every name" scroll cue and the wall's own "Hold the wall still" toggle were removed on 2026-10-16 by owner decision, and the accessible list is reached by scrolling. Amended 2026-11-24 by owner decision: the site shell's existing "Hold still" switch shows on `/memorial` and freezes the wall on its current frame (WCAG 2.2.2), sitting under the header on a phone and bottom right elsewhere. `prefers-reduced-motion` keeps precedence. The wall is unchanged for a reader who never presses it |
| Accessible names list | Must remain below the fold as the non-canvas path |
| Dignity framing | Names stay names; national memorial, not a join from a place record |
| No gamification | No scores, streaks, unlocks |
| No score-like statistics | No counters as spectacle |
| No harm imagery | No depictions of violence |

**Forbidden redesigns:**

- Generic Room-card normalization of the opening wall
- Replacing the handwritten wall with a standard list-first page
- Discovery widgets, animated map chrome, or engagement mechanics over the wall
- Turning names into map pins
- Decorative animation for novelty
- Making the wall “more interactive” without a verified a11y/perf defect

**Allowed:** implementation cleanup, contrast fixes, performance fixes, and accessibility corrections that preserve perceptual and semantic equivalence.

---

## P-02 Evidence honesty

Never visually imply a relationship the source material does not establish.

| Forbidden implication | Required treatment |
|---|---|
| Same location ⇒ historically related | Label proximity as nearby only |
| Overlapping dates ⇒ causality | Require typed causal edges (`caused`, `enabled`, …) |
| Jurisdictional law coverage ⇒ record caused by law | Preserve law reference without manufactured joins |
| Same collection membership ⇒ connected people | Require explicit relationship rows |
| Algorithmic similarity ⇒ evidence | Never present as historical edge |
| Geographic proximity ⇒ relationship | Distinct from `related` |

Every shown edge must have a semantic basis (`canonical.entity_relationships.relationship_type` or an equivalently typed public projection). Different strengths/types must not look identical when the data distinguishes them.

---

## P-03 Geographic precision honesty

Never map a record more precisely than its evidence allows.

State / county / city / neighborhood / broad-site documentation must not render as an artificial street-level point. If visualization coarsens or approximates, say so in the UI.

---

## P-04 Dignity constraints (violence-adjacent material)

Motion may explain geography, sequence, context, and scale. It may not dramatize harm.

**Forbidden:** aggressive push-ins, pulsing, shake, alarm animation, sensational heatmaps, “crime map” language, gamification, harm-density ranking, person-spotlight spectacle.

---

## P-05 Public access

Core public functionality must remain useful without an account:

- reading, discovery, citations
- basic local saving where reasonable
- map exploration, methodology, evidence, public records

Do not gate these behind authentication to imitate SaaS products.

---

## P-06 Brand integrity

Respect the BlackStory brand kit (`brand/`, `docs/ui/brand.md`).

**Forbidden:** reconstructing official marks from type, arbitrary recolor of approved artwork, fake lockups, trendy gradients, glassmorphism, glows/neon, ornamental 3D chrome.

Visual richness comes primarily from historical material and information, not decoration.

---

## Amendment, 2026-11-12 (owner decision)

The owner opened P-01 for a redesign: the memorial may be rebuilt, on the condition that it is
thoughtful. The handwritten names fading in and out stay (the owner named that as the part to
keep) and may become more immersive. Everything under "Dignity framing", "No gamification",
"No score-like statistics" and "No harm imagery" still binds, names are still never map pins, and
the accessible names list remains the non-canvas path. The "Forbidden redesigns" row "Making the
wall more interactive without a verified a11y/perf defect" is lifted for this redesign only.

Owner decisions on the rebuilt wall (2026-11-12): a pressed name holds until the visitor releases
it; wall names carry no year, which appears only when a name comes forward or is pressed; and
entries such as "Unidentified Man" come forward like any other name.

## Amendment, 2026-12-23 (owner decision: Night Stage spatial register)

The owner amended P-06 to align `apps/web` and `apps/mobile` onto the two-register architecture of `docs/ui/redesign-2026-12.md`:

- **Spatial surfaces** (the live 3D map, `/`, `/near`, mobile `Nearby` tab, and map-linked story ribbons) may use **Night Glass** (translucent dark obsidian glass backed by an >= 80% ink scrim with solid matte fallback under OS Reduce Transparency), **3D building extrusions** at street zoom, and **luminous copper/sand precision pins** (with quiet paper-white non-pulsing pins for harm-adjacent records per P-04).
- **Reading surfaces** (Record monographs, Stories body, Data, Method, Archive lists) remain strictly **flat matte** Archive Paper / Obsidian Ink. Official brand lockup artwork rules, WCAG 2.2 AA contrast, and P-01 through P-05 remain unchanged.

## Amendment, 2026-12-23 (owner decision: still flat-matte handwritten remembrance ledger, commit `e06b195a7`)

The owner amended P-01 to ratify rendering `/memorial` across Web (`apps/web/src/app/memorial/page.tsx`, `MemorialSections.tsx`) and Mobile (`apps/mobile/src/features/memorial/MemorialScreen.tsx`) as a **still, zero-gimmick, flat-matte handwritten remembrance ledger** on Deep Obsidian (`#0A0908`) using three synchronized calm handwriting faces (`Caveat`, `Patrick Hand`, `Shadows Into Light`).

- **Retired motion layer and toggle:** `MemorialWallAtmosphere.tsx` (along with its canvas field, reveal, packing, and stylesheet helpers) and the shell's `"Hold still"` / `"Resume"` motion toggle over `/memorial` (`SiteShellProviders.tsx`, `WorldControls.tsx`) are retired. Because the ledger is still by design, no pause control or canvas animation is mounted on `/memorial`.
- **Preserved P-01 dignity laws (binding):**
  - Handwritten names stand on equal footing with documented year and place, keyed by composite person identity (`name + year + place`) so same-name victims across decades and single-token historical victims are never silently collapsed.
  - Where the archive holds a documented record for a person, their name links to it; where it does not, the name is written plainly, held on the same footing.
  - No gamification: no scores, streaks, unlocks, spotlights, or simulated rituals (such as "Hold a light" or pulsing embers).
  - No score-like counters or statistics as spectacle.
  - No harm imagery or depictions of violence.
  - Names are never rendered as map pins.
  - Standalone public route, readable without an account.

## Change control

Amendments to this register require an explicit owner decision. Accessibility or performance defects may be fixed without amending the register when equivalence is preserved and verified on the real Memorial surface.

# Record page

**Status: proposed (2026-07-30), binding when [`design-direction-v9-surfaces.md`](./archive/design-direction-v9-surfaces.md) is.** Law extracted from [`design-direction-v9-surfaces.md`](./archive/design-direction-v9-surfaces.md) sections 2.3 and 4.3. Demonstrated in [`.design-mocks/blackstory-atlas-v9.html`](../../.design-mocks/blackstory-atlas-v9.html) (`ROOMS.record`, `citedIn`).

> **v11 (2026-11-20):** [`design-direction-v11.md`](./archive/design-direction-v11.md) is binding and changes this pattern on home, Explore and place records. This document still describes every surface v11 has not reached; its rewrite is owed (v11 section 21).

The class covers four surfaces: `/entity/[id]`, `/books/[slug]`, `/law/[slug]`, and the entity loading state.

Builds on, and does not replace: [`patterns-record-anatomy.md`](./archive/patterns-record-anatomy.md) (the fact grid), [`patterns-plate-posture.md`](./patterns-plate-posture.md) (the Framed plate), [`patterns-map-entity-encoding.md`](./patterns-map-entity-encoding.md) (glyph and color).

---

## 1. What it is

One cataloged thing with a place, an era and evidence: an entity, a banned book, a law. **The map record sheet, unfolded into a durable, crawlable, citable page.**

**Same anatomy component as the sheet, never a fork.** The sheet and the page render one `RecordAnatomyPanel`, and their citation strings are byte identical because both call `lib/citation/format`. A citation a reader copies from a pin and a citation they copy from the page must be the same string, or the archive has two answers to the same question.

---

## 2. Anatomy

1. **Command bar.**
2. **Framed place or jurisdiction plate**, flown at stored precision, never sharper, with the coarsening stated.
3. **Kicker.** Kind glyph, Kind, place, era. Mono.
4. **Name.** Sora.
5. **Summary.** Source Serif 4, with linked prose.
6. **Topic tags** as lens handoff links.
7. **Record facts and actions.** Keep Where, When and Evidence together, including precision and
   source counts. On narrow screens, Evidence spans the row below Where and When. Show the grade
   as a linked phrase with its glyph. Only Read full record gets a filled button. Secondary actions
   use text links or a disclosure, with 44px targets on touch screens.
8. **Trust block**, and the sensitivity banner where it applies.
9. **"Why this appears"**, naming the specific match reason. Never a generic relevance claim.
10. **Numbered sources**, as hairline rows.
11. **Documented connections.** Each states its relation in words, never a bare arrow.
12. **"Chapters that cite this record."** The reverse of the chapter-cites-record edge.
13. **"How to read this record."**
14. **Session prev and next.**
15. **Site footer.**

Column width narrows to 680px. Body prose keeps its measure; the anatomy rows and source rows run the full column.

---

## 3. Map behavior

Framed, always. The persistent plate insets into the record's place frame and flies there at stored precision, never sharper, with the coarsening stated in the frame.

- **Gestures are locked** until the reader presses **Explore this place**, which hands the plate to the map through the lens handoff builder.
- **Violence adjacent records get a plain `flyTo` and nothing else.** The dramatising moves render disabled with the reason in visible text, not in a `title` attribute.
- **Person records never get spotlight.** A spotlight may isolate a region; it may never isolate an individual person record.
- A jurisdiction is not a location. See section 5.

---

## 4. The three surfaces

**`/entity/[id]`** is the reference implementation. Stays `force-dynamic`. Keeps its absolute canonical, Article JSON-LD and explicit robots block. Deep anchors are URL fragments, never query params, so the `/entity/*` query allowlist stays empty and the anchor survives middleware, stays out of the CDN cache key and cannot fragment the canonical.

**`/books/[slug]`** leads with a framed jurisdiction plate showing the challenging jurisdiction as an outline at stored precision, **never a school address**, with cover art beside it. Then mono `BOOK` kicker, Sora title, author, serif summary, the anatomy panel, the challenge list as hairline rows, the Bookshop affiliate call to action, then sources, then "Records in this jurisdiction", then prev and next.

> **The affiliate block is the only commercial element on the site and it must never read as evidence.** It is marked as affiliate in plain words and visually separated from the sources block.

**`/law/[slug]`** leads with a framed jurisdiction plate showing the state or federal outline the law governs, **never a point**, with a precision note that reads that a law has a jurisdiction rather than a location. Then mono `LAW` kicker, Sora title, official citation in mono, serif plain language explainer, the anatomy panel, official source links as numbered rows, then "Records in this jurisdiction and era" labeled exactly that, then prev and next.

> **No push in and no orbit on a law.** The dignity gate's spirit applies to abstractions too.

> **The link from a law to records is constructed from jurisdiction and era, not from a documented edge.** The label must never imply causation, and the lens handoff builder refuses a reason string that does.

Laws have no geo anchor in the catalog today. If the state code to polygon join is not ready, this route ships **without the plate** rather than with a fabricated one.

**The entity loading state** is the record page's own skeleton, not a different page. The framed plate renders its parked state, and the kicker, name, summary and anatomy rows render as shimmer blocks at the exact geometry they will occupy, so nothing reflows when the record arrives. Nothing is interactive except the command bar, which stays fully live during the wait. `aria-busy` on the region with a single polite "Opening record" announcement, not one per shimmer block. Reduced motion renders the blocks static, read from the live media query rather than a one-shot boot value. **Never a spinner.**

---

## 5. The jurisdiction plate

For records whose Where is a jurisdiction rather than a point, render the outline rather than a pin, with a precision note that says a jurisdiction is not a location.

A pin on a jurisdiction record is a false claim with a coordinate attached. A book challenged in a county was not challenged at the county's centroid, and a state statute does not happen at the state capitol. The outline is the honest shape of what the archive knows.

---

## 6. Entry and exit

**Enter** from a map row or sheet, a palette record hit, a `/records` row, a catalog card, a chapter citation, or an external link.

**Exit:**

- `J` and `K` step the result set the reader arrived with, chorded on this class.
- `A` returns to the map with this record selected.
- **Explore this place** hands the Framed plate to the map and unlocks it.
- Browser back returns to the referring surface with scroll restored.
- Preserve the map/list return and correction path even when the reader's sequence is unavailable.
  Previous and next reflect the same filtered order when the current release's catalog is already
  in memory. A cold or unavailable catalog must not make a verified record wait or fail; omit the
  pager rather than guessing an order. A named collection only pages within that collection.
  Reuse resolved record links from an already drawn map. Do not substitute a new alias or guess
  a slug from the slim search index when the resolved link is unavailable.
- A record's own public point does not require the national map. Its optional aggregate place count
  and county context only appear when the map for the same cached catalog already exists.

---

## 7. Accessibility and dignity

- Every record page carries a correction path. A record with no way to dispute it is an assertion, not evidence.
- The correction handoff preserves the target and target type. Show the originating record's
  name when it can be resolved; keep the form usable when lookup fails. Direct entry stays blank.
- Inclusion explanations preserve the stored decision, note and evidence assignments. Never
  infer a criterion from a citation or generic rubric label, fill missing links from unrelated
  claims, or substitute a policy definition for evidence about the record. Report a missing
  explanation as a research gap. General criterion definitions contain no internal tokens or
  migration history.
- Color is never the only signal; confidence stays glyph encoded via three rising flat-matte geometric bars (zero Unicode bullets, zero thick colored bordered pills) on both web (`Confidence`) and mobile (`RecordMeter` / `EvidenceBadge`).
- Status notices, sensitivity context, and saved-copy indicators stay calm and flat-matte: a 2dp left accent rule with ink-first copy (never filled alert boxes that steal vertical space above the hero), keeping honest timestamps visible at rest.
- A coarsened point is never labeled as an exact address.
- A refused camera move states its reason in visible text.
- No red or alarm hues for violence-adjacent records, and no crime-heat rendering.
- A person is always identified with role, place and year, never anonymous decoration.

---

## 8. Do / Don't

**Do**

- Render one anatomy component, shared with the sheet
- Format every citation through `lib/citation/format`
- Frame the plate at stored precision and state the coarsening
- State a connection's relation in words
- Ship without a plate rather than with a fabricated geometry

**Don't**

- Fork the record preview for a page posture
- Pin a jurisdiction record at a point
- Put push in, orbit, spotlight or trace on a violence-adjacent record, or spotlight on any person record
- Let the affiliate block sit next to, or look like, the evidence
- Show a spinner instead of the record's own geometry while it loads
- Put a deep anchor in a query param

---

## 9. Modules

| Concern                        | Module                                                             | Status                                                                         |
| ------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Anatomy panel                  | `components/patterns/RecordAnatomyPanel.tsx`, `record-anatomy.css` | Built                                                                          |
| Place frame                    | `components/patterns/RecordPlacePreview.tsx`                       | Built                                                                          |
| Citation                       | `lib/citation/format.ts`                                           | Built                                                                          |
| Record page stylesheet         | `apps/web/src/app/record-page.css`                                 | Pending (SP-12)                                                                |
| Record sheet, shared component | `components/map-experience/RecordSheet.tsx`                        | Pending (SP-12, SP-20)                                                         |
| Cites edge                     | `lib/release/build-cites-edge.ts`                                  | Pending (SP-20)                                                                |
| Inline place map               | `components/entity/EntityLocationMap.tsx`                          | Built, but a second MapLibre instance; replaced by the Framed posture in SP-08 |

---

## 10. Tests

| Contract          | Assertion                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------- |
| No fork           | The sheet and the page render the same anatomy component                                        |
| Citation parity   | Citation strings from the sheet and the page are byte identical                                 |
| Skeleton geometry | The skeleton's geometry matches the record, so there is no layout jump                          |
| Dignity           | A violence-adjacent record shows the dramatising moves disabled with the reason in visible text |
| One context       | Exactly one WebGL context exists on a record page, verified in the browser                      |
| Reverse edge      | "Chapters that cite this record" renders in both sheet postures and on `/entity/[id]`           |
| Anchors           | No deep anchor is emitted as a query param                                                      |

## Invention and spatial schematic exhibits

The Cabinet Bed record (`@repo/public-contracts/cabinet-bed`) and additional Blender-rendered
exhibits (`@repo/public-contracts/schematic-exhibits` — including Garrett A. Morgan’s
Three-Position Traffic Signal, US patent 1,475,024, and the Hayti / Durham Freeway illustrative
corridor schematic) render after the overview and before claims. Web and native share the same
record IDs, citations, explanations, and step captions. Present-day schematics are kept separate
from historical photographs and claim evidence, with explicit credit and interpretive notes.

All Blender prototype scripts share `docs/ui/prototypes/bs_blender_kit.py` (flat-matte brand inks,
rostrum/orthographic cameras, and deterministic SHA-256 exhibit folder digests). Playback starts
only on request (`preload="none"`). Switching to Steps releases the player. Reduced motion and
playback failure show the three captioned stills in a single-column phone stack or responsive
multi-column desktop grid. Quiet records omit these exhibits, except those marked
`allowOnQuiet`, which show captioned stills and never the animation. The same compressed stills and clips
ship in the web public directory and the native bundle so saved mobile records work offline.

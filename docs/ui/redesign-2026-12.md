# BlackStory redesign determination, 2026-12-09

**Status:** proposal on branch `redesign/2026-12-ground-up`. The owner chose the direction on
2026-12-09 (section 8). A running prototype exists outside the app; nothing is built in the app.
`DESIGN.md` (The Exhibit, v13) stays the system of record until a build replaces it; this file
is then folded into the new `DESIGN.md` and deleted.
**Brief (owner, 2026-12-09):** redesign the application from Awwwards-level references; keep only
the logo and brand; immersive, modern and cohesive, not a rewrap; think through the journeys,
including "locate me"; Chapters feel loaded and there is no place for a piece about one person
or one event; the data model may change; visual first; web and app, every screen size, WCAG;
do not start from agreement.
**Assumptions I made, all reversible:** the lockup, the name, "History, pinned to place" and
copper (it is in the lockup) bind. Every other color, face, radius and layout rule in `DESIGN.md`
and `brand.md` is open. The rules that are not brand rules still bind: no point sharper than
stored precision, living-person protection, the memorial (P-01), color never the only signal,
AA contrast, reduced motion, 44px targets, real photographs only, no loaded emblems.

## 1. Recommendation

The thirteen directions since July changed the look and kept the shape. Change the shape, and
let motion carry meaning instead of decoration.

1. **The country at night is the stage.** One living 3D map sits behind every surface. Each
   sourced record is a light on it. The page reads at once and the world arrives around it.
2. **Place is the front door.** "Near me" is a first-class action on every surface, on the web
   and in the app, and it ranks only records that have a real site.
3. **Stories ride the map.** A story moves the camera from record to record as you read. The
   missing middle is filled with a subject link on the formats that already exist, not a new
   format (section 6).
4. **One subject at three depths.** A light, its record and its story share a subject, so moving
   between them reads as going deeper, not elsewhere.

Top risks: this is the fourteenth direction and fails like the others unless old code leaves as
new code lands; a map-first page must still load fast and work with no WebGL (the prototype does
neither yet); the map's tile host learns the area a reader looks at, including after "Near me".

## 2. What I tested, and what did not survive

| Claim | Test | Verdict |
| ----- | ---- | ------- |
| The site needs a new look | `DESIGN.md` section 4: twelve directions, each a home page over the last | Rejected as the whole diagnosis. The shape has to change with the look |
| Immersion means continuity, not motion or 3D (mine) | I argued this and drew three print-derived directions. The owner rejected them on sight: "large blocky text everywhere" and "static" | **I was wrong.** Immersion means motion and depth. What survives of my objection is the cost: no gate and no loader. Four of the ten sites I opened today start on one |
| The map as a night stage behind every page repeats v11 and the dim map rejected on 2026-11-23 (mine) | The owner chose "night, with bright light" when asked | Reversed, with one control. The lights stay at full strength, nothing dims the map, and text sits on its own glass |
| Chapters are the stories product | `reference.stories`: 2 published chapters (4,534 and 5,745 words); 24 published entries (155 to 360 words), all presidents. Nothing between 555 and 3,704 words in any status | Rejected. There is a hole where most stories would go |
| The model blocks a single-subject piece (mine) | Both reviewers checked the code. `entry` already has "no required length or era structure" (`public-stories.ts`), and the Notion bridge accepts "Blackstory entry" | Corrected. A piece about one person can publish today as an entry if Era and Place are typed. What is missing is a subject link and a public label that is not "entry in a presidents list" |
| A redesign can lead with photographs | 3,339 of 4,980 live records (67%) have no image; events have 4 of 88 | Rejected. Light, the map and type carry a record with no photograph |
| "Near me" can rank every record by distance | 2,392 of 4,969 mapped records (48%) are placed at a city, county or state center. The first prototype ranked them and filled the list with records that all sat on the same point | Rejected. Only records with a real site get a distance (section 7) |
| The quiet state for records of harm has no data to stand on (reviewer) | The map feed carries `sensitivityClass` on 66 features and `mapTone` on 92 | Rejected as stated. The hook exists. The rule for a mixed list is still open |
| Usage should decide the navigation | Web Analytics is not enabled on the Vercel project | Cannot be tested. No direction so far has had usage data |

## 3. Evidence on hand (observed 2026-12-09)

| Fact | Source |
| ---- | ------ |
| 4,980 live records: 3,763 places, 627 people, 123 organizations, 92 institutions, 88 events, 85 schools, 52 cases, 51 laws, 32 inventions, 26 publications, 23 other, 18 movements | `published.release_entities`, active release |
| 4,969 of them are on the map. Precision: 1,648 site, 585 address, 153 institution, 102 campus, 89 neighborhood, 1,368 city, 983 county, 41 state | `/atlas/catalog` on the dev server |
| The earliest era bucket on a mapped record is the 1530s; the median is the 1910s | Same |
| That catalog response is 9.35 MB | `curl` on the dev server, uncompressed |
| A record averages about 440 characters of summary, 3 to 5 claims and 0 to 2 related records; 1,641 have a primary image | `published.release_entities` |
| Stories: 4 chapters (2 published), 45 entries (24 published), one collection | `reference.stories` |
| A story links to records only through a flat `relatedEntityIds` list, a map inset or inline links. There is no subject. `eraLabel` and `placeLabel` are required on every format | `packages/schemas/src/public-stories.ts` |
| The Notion bridge takes two formats, requires Era and Place, cannot set related records or tags, and rejects pull quotes on purpose ("Pull quotes need reviewed evidence") | `apps/web/src/admin/notion/publish.ts`, `to-story.ts` |
| The app's wire contract accepts only `chapter` and `entry` | `packages/public-contracts/src/v1/story.ts` |
| A located position stays in client state and is not sent to the server. The privacy page still says it goes to the Census geocoder, and the locate handler still accepts coordinates | `use-locate-me.ts`, `PrivacySections.tsx:49`, `locate/api/handler.ts`. Two reviewers found no caller that sends coordinates; no network capture was taken |
| After locating, the map asks its tile host for tiles around that place. Undecided | `DESIGN.md` 15.10(f) |
| The web has one persistent MapLibre instance; the app ships MapLibre React Native | `MapStage.tsx`, `apps/mobile/package.json` |
| The app has no location permission | `apps/mobile/package.json` |

References opened in Chrome today, beyond the sixteen in `DESIGN.md` section 5:

| Seen | On | Taken as |
| ---- | -- | -------- |
| The map is the ground, the camera moves as you read, every headline is real text, the navigation never leaves | Never Just a Building | The whole stage, and how a story reads |
| A contents list inside the hero that stays as a rail | Shopify Editions Winter '26 | Kept from v13 |
| Rejected: entry gate, loader, a title that takes seconds to appear | UNESCO, Siena, Degrees of Consequence, David Whyte | Nothing |

## 4. The journeys

| # | Job | Today | Change |
| - | --- | ----- | ------ |
| 1 | What happened near me | Two steps away on the web, absent in the app | First action on the front page, a header control everywhere, the app's first tab |
| 2 | Check this record (arrives from search or a shared link) | Works; the page stands alone | The record opens on the map at its own place, with what is nearby |
| 3 | Read something | Two chapters and a presidents list | Stories of any length, each tied to its subject, read over the map |
| 4 | Look up a person, place or topic | Search lands on the archive | Keep |
| 5 | Follow a thread | Records average under two related records | "Next place" and the subject link give every record a next step |
| 6 | Teach with it | Cite, print and share-exact-view exist | Keep. A story prints with its sources |
| 7 | Write and publish a piece (owner) | Chapter or entry, no way to name the subject | Section 6 |
| 8 | Correct or contribute | Works | Keep |
| 9 | Remember | Memorial, protected | Untouched |
| 10 | Understand the numbers | Data and Lives | Keep |
| 11 | Come back | Nothing changes between visits | "New near you" from a place saved on the device, never an account |

## 5. Site shape

The one-Archive merge from v13 phase 4 stands. Two things change.

- **Nearby** is the Archive ordered by distance from a point, with its own address (`/near`) and
  no coordinates in it. On the web it is a header control. In the app, and on a phone-width
  browser, it is the first tab: Nearby, Stories, Archive, More.
- **The front page is the map.** It opens on the country at night and travels: time first, then
  one place, then a short walk between records, then "now find the ones near you". The "History
  to BlackStory" retelling becomes a story of its own. The owner made the retelling the entrance
  on 2026-11-23, so this reverses a decision and is the owner's call.

Web header: lockup, Stories, Archive, Data, Memorial, Near me, and a pause control for motion.

## 6. The story model

Both reviewers showed my first proposal (a third format) duplicated `entry`. The smaller change:

| Change | Detail |
| ------ | ------ |
| First, a test with no code | Publish one single-subject piece as an entry through Notion. If it publishes, everything below is one optional field and some labels |
| `subjects` | An optional ordered list of record ids on both existing formats. No new format, so the wire contract and installed app builds are untouched |
| Era and place labels | Still required. When a subject is set, the Notion bridge prefills them from the record and the author can override |
| Public vocabulary | One noun, Story. The label under a title comes from the subject's kind and the reading time. `chapter` and `entry` stay as stored formats and stop being reader-facing words |
| Notion | New properties: Subject and Related records (record links), Tags. Pull quotes stay studio-only, because that gate is deliberate |
| The reverse link | A record lists the stories that name it as a subject, newest first. There is no "lead story". If a subject is withdrawn or held, the story stays up and the link drops |
| Evidence | A story's claims carry their own references. The record's evidence line is never shown as support for the story |
| How it reads | The story text sits on glass and the map moves to each record it names. The prototype shows the mechanic with three records' own summaries standing in for story text |

A profile of a living private person stays held under the existing rule.

## 7. Near me, specified

1. Never ask for a position on load. The browser prompt follows an explicit press, and a city
   choice sits beside the button every time. A typed city or ZIP field is still owed.
2. The position is used on the device and is not sent to BlackStory or written to a URL. The
   copy says so, and also says the map loads tiles for the area in view. Whether to proxy or
   self-host tiles is open (section 12). The privacy page is corrected to match the code.
3. Only records with a real site (neighborhood or finer) are ranked and given a distance.
   Records placed at a city or county are listed under "Also on the record in" that city, with
   no distance.
4. The list and the map always say the same thing. The list is the keyboard and screen reader
   way in, and the fallback when there is no WebGL.
5. Nothing close by is said plainly, with the nearest record's distance.
6. Finding, denied, unavailable and timed out each have a plain status message that a screen
   reader hears, and each falls back to the city choice.
7. "You are here" is a paper-white dot that no record light resembles.
8. Every record offers "Next place", the nearest sited record.
9. The app needs a location permission and `expo-location`: a new dependency, justified by job 1.

## 8. The visual world: the country at night

**Chosen by the owner on 2026-12-09:** a living 3D map as the stage, night with bright light and
glass panels, instant load with motion after. **Rejected the same day:** three print-derived
directions (record-sleeve type, the roadside marker, the museum standard), for large blocky type
and for being static. Their comps are deleted.

**The owner's second read, same day:** the street-level map and its interactions are right. The
text and framing around it were weak and plain, the flat color behind the map made the whole site
flat, and the wide globe was in doubt. The rules marked *(revised)* below answer that, and the
prototype now follows them.

| Rule | What it means |
| ---- | ------------- |
| One stage *(revised)* | The same map sits behind the front page, Nearby, a record and a story. The street-level 3D city is the anchor. The wide shot is a low orbit over the South with the horizon in frame, never the whole ball seen from above. No surface gets its own backdrop |
| The world has depth *(new)* | Nothing behind the map is one flat color. Indigo sky and stars, dawn on the far limb, relief shading and elevation tone at country scale, land-use tones at street scale, haze and an ember glow where the city meets the sky, a pool of warm light around the chosen record. Cool color belongs to the world; copper and sand belong to records and controls |
| The frame is an instrument *(new)* | Four pieces sit at the edges and answer the camera: where you are (place name, coordinates, a compass that turns with the map), the steps of the story, the country's timeline, and the caption. None is decoration: each one says something the reader would otherwise have to work out |
| One timeline *(new)* | Records by decade, lit as far as the current year. When a record is chosen it lights only that record's decades, so every place is also placed in time. Half-century steps before 1800 are labeled as such |
| Captions are tied to their place *(new)* | A thin line runs from a caption to its light and follows it as the camera turns. The edge of the panel that faces the light glows |
| Text arrives, then stays *(new)* | A heading rises a word at a time, then its rule, text and proof. The front page does this in plain CSS on first paint, so it never waits for the map |
| Light is data | Every record is one light. Copper is a record. Nothing else on the map is copper except major roads, kept faint |
| Time is motion | Lights come on at the decade each record's history begins. The year and the running count are printed beside them |
| Travel is motion | Scroll moves the camera. A route between records is one unbroken line |
| Precision is physical | A known site gets a shaft of light. A neighborhood gets a dashed area on the ground. A record placed only at a city or county gets no light at street level; it is named in the list |
| The quiet state | A record with a sensitivity class is a paper-white light that does not pulse, with a shorter shaft. Its panel is the same panel |
| Type stays small *(revised)* | Names and years in Newsreader at regular weight, at most 4.5rem, with one italic word in sand where a heading has a point to make. One-line data labels in Geist Mono capitals at 0.7rem. Everything else in Geist at reading size, sentence case. All three faces are already loaded by the app |
| Text never depends on the map | Panels are glass over an 80% ink backing. The map is never dimmed to make text readable |
| Nothing gates reading | The first screen is real text before the map exists. No loader, no entry screen |
| Motion can stop | One pause control stops drift, orbit and shimmer at once. Reduced motion gets cuts instead of flights and every light on from the start |

**The prototype.** `.impeccable/proto/index.html`, one file, MapLibre 5.24 (the app's version),
OpenFreeMap tiles (the app's host), open terrain tiles from Mapterhorn for the relief (a second
host, North America only), and the live catalog slimmed by `build-data.mjs`. It runs
the journey: low orbit, time, Black Wall Street in Durham, three stops (Mechanics and Farmers Bank,
St. Joseph's AME Church, Hillside Park High School), then "Near me" with a list, a record and
"Next place". Every sentence about a record is the record's own published summary. It is not the
app: no React, no routes, no Expo screen, and it loads 3.7 MB of record text up front.

Serve it with `preview_start {name: "design-mocks"}` and open
`http://localhost:4173/.impeccable/proto/index.html`. Films of it on a phone and a desktop are in
`.impeccable/proto/shots/` (git-ignored, like the data).

### Building the rest of the app around the map

The owner's direction is to build around the street-level map. Each surface is the same stage and
the same four frame pieces, with a different caption. Only the first two rows exist in the
prototype; the rest is the proposal.

| Surface | What the stage does | What the frame carries |
| ------- | ------------------- | ---------------------- |
| Front page (shown) | Low orbit, lights by decade, then one place | Steps of the journey, the timeline running to the year |
| Nearby (shown) | Street level around the reader or a chosen city | The list is the caption; the timeline lights the chosen record's decades |
| Record | The record's own light, held in the top of the page, still live | The caption grows into the page: summary, evidence and sources on solid ink below the map |
| Story | The camera moves from subject to subject as the reader scrolls | The steps are the story's subjects; the timeline shows the story's span |
| Archive | The list drives the map and the map drives the list | The timeline becomes the decade filter, the same component with input |
| Data | The map rests behind the header only | Charts use the timeline's bars, colors and mono labels |
| Memorial | The quiet state for the whole surface: paper-white lights, no pulse, no drift | Where and timeline only |
| The app | The same style in MapLibre Native | Where sits in the header, the timeline under it, the caption is the bottom sheet with its line to the light, then the tab bar |

### Words on a visual surface (owner, 2026-12-09, binding)

The front page opened with "4,973 sourced records. Each light on this map is one of them." The
owner's read: the number deserved the attention, and the second sentence was ad copy. It was a
caption explaining the picture the reader was already looking at. The rule that follows applies
to every surface the redesign reaches, on the web and in the app.

1. **A sentence earns its place by carrying a fact the reader cannot already see.** Nothing
   explains the map, the lights, a control or the page itself. If a mark needs a sentence to be
   understood, the mark is wrong and the mark is what changes.
2. **No selling.** No line whose job is mood, welcome or invitation ("The map is yours from
   here"). A heading and a button are enough to offer an action.
3. **A count is evidence, so it is set like evidence.** The count a surface leads with is a
   numeral in the brand's numeral role, it names what it counts, and it says how fresh it is:
   how many were added in the last seven days and the date of the latest. With nothing new in a
   week it says only when the last one came. With no date to show it says nothing more.
4. **Labels are data or names.** A label above a number or a record is its kind, its period or
   its place, never a description of what the interface is doing ("By decade", where it had
   been "The lights come on by decade").
5. **One position a surface, stated plainly.** The front page carries "History shouldn’t be
   erased." over its headline, in the headline's face (owner, 2026-12-09, in place of the brand's
   support line "People. Places. Evidence. Context."). It is the first line of the app's About
   already. A position is something the project stands behind, which is what separates it from a
   mood line. A surface carries one at most, and most carry none.
6. **What stays.** Facts about precision, privacy and sourcing are not narration ("Your position
   stays on this device", "These are placed at the city or county, so they carry no distance").
   The trust pages (About, Methodology, Terms, FAQ) are the owner's prose and are not chrome.

The same rule is in `docs/ui/story.md`, microcopy standards, so it binds pages the redesign has
not reached yet.

Where it applies at rollout, found by search on 2026-12-09:

- Archive, Stories and Memorial lead with a bare count ("N stories"). Each takes the numeral
  and its freshness line.
- Memorial's list line describes its own ordering and columns ("Alphabetical, each with the
  year and the place the archive holds for them").
- Data's rules section opens by describing the page ("Three rules hold for every figure on
  this page").
- `MapMoment`'s idle line ("Scroll to bring the map here") goes with `MapStage`.
- The app's opening tells the name with sentences. The web headline now does it with the words
  alone.

## 9. Web, app, every screen size, and WCAG (owner, 2026-12-09, binding)

One design on two clients: the Next.js site and the Expo app, from one token source and one map
style. Every anchor is designed for the phone first, because job 1 is a phone job, and is signed
off on both clients before the next anchor starts. WCAG 2.2 AA is the gate, with the project's
stricter floor where it has one (44px targets).

| Risk in this direction | Rule |
| ---------------------- | ---- |
| Text over a bright, moving map | Text sits on its own backing. Contrast is measured against the brightest thing that can pass behind it |
| Motion that cannot be stopped, or that makes a reader ill | A pause control on every surface. Reduced motion removes drift and flights. Nothing moves the camera except the reader's scroll, the reader's choice, or a drift the pause stops |
| A map as the only way in | Every map has the list beside it. The list works with no WebGL. Keyboard focus reaches the header and the content before the map |
| Light as the only signal | A light always has a name: on the map at street level, in the list always. Precision is stated in words on every record |
| Location states nobody announces | "Finding you", the result count and each failure are status messages |
| A map-first page that loads slowly | Text first. Then the map and points only. Record text on demand. The render loop stops when nothing moves or the tab is hidden |
| The app | The same map style in MapLibre Native, VoiceOver and TalkBack labels, system text scaling, 44pt and 48dp targets, system reduce-motion |

**Measured on the prototype, 2026-12-09** (headless Chromium on the Mac's GPU):

- Thirteen window shapes (320, 360, 390, 430, landscape phone, 768, 820, 1024, 1100 by 1300,
  1280, 1440, 1728, 1920), seven states each, rerun on the revised frame: no sideways scroll, no
  control under 44px, no card past the window edge, and no frame piece overlapping another.
- Pause: the camera eases to rest. Measured from 0.9 seconds after the press, it moves 0.003
  degrees of bearing over the next 1.2 seconds, which is under a pixel. The button reports its
  pressed state and a "Play motion" name.
- Tab order: skip link, lockup, navigation, Near me, pause, the story steps, then the page's own
  actions. The map comes last.
- The front page headline and its actions are fully shown 1.75 seconds after first paint with the
  record data held back four seconds, so reading does not wait on the map.
- Frame rate while the camera drifts: 61 frames a second on this Mac's GPU, with and without the
  grain layer. Not measured on a phone.
- axe, WCAG 2.0 to 2.2 A and AA rules, on the hero, a record card, the nearby list and the
  record panel, at 390 and 1440: no violations.
- Reduced motion: zero camera drift over 1.5 seconds, every light on within 0.4 seconds.
- "Near me" moves focus to the panel.

**Not measured:** axe cannot see inside the map canvas, so label and light contrast there is
unchecked. No screen reader, no real phone, no text at 200%, no page with WebGL off, nothing in
the app.

## 10. Proof before rollout

The prototype proves the feel and nothing else. The flagship is the same journey built in
`apps/web` on the existing `MapStage`, on a phone and a desktop with live data, then in the app,
signed off against section 9, with the front-page code it replaces deleted in the same change.
It needs one real single-subject story; the owner names the subject and Neo writes it to draft.

### What is built (2026-12-09, committed locally on `redesign/2026-12-ground-up`, not pushed)

The web flagship is built: `/` is the journey and `/near` is Nearby, both in the route group
`apps/web/src/app/(night)/` over one night stage that stays alive between them. The app is not
started.

Decisions made while building, each a change from the text above:

- **Its own stage, not `MapStage`.** `MapStage` is a flat paper plate, Mercator only, kept out
  from behind text by its own rules. The night world reverses both, so it is built beside it in
  `components/night/` and takes surfaces over one at a time. The reason is in the header of
  `NightStage.tsx`.
- **A points-only feed.** `/atlas/lights` serves one row per record. It is held to the same
  query normalization and crawler rules as `/atlas/catalog`, in the web proxy and in the
  `apps/site` port.
- **A second outside host.** Relief comes from `tiles.mapterhorn.com`, added to `img-src` and
  `connect-src`. It answers 404 for open-ocean tiles, which shows as a console line and
  nothing else. Section 12 item 9 is still open.
- **Five tabs on the phone bar.** Nearby is the first tab on every page.
- **The old front page is deleted.** `app/front/` and `app/page.tsx` are gone. Two files of the
  retelling's copy stay in `(night)/` only because the app's opening test reads them.
- **Type.** Headlines and the year are Outfit, the brand's display face
  (`docs/ui/brand.md`, Type). A first pass set them in the reading serif with an italic accent;
  the owner called it dated and it was against the written rule.
- **The headline tells the name in place.** The first word of "History, pinned to place."
  becomes His story, Her story, Their story, Your story and then BlackStory, once, and holds
  (`headline-morph.tsx`, timing and order in `lib/story/hero-headline-morph.ts`). The owner
  asked for this on 2026-12-09 and gave the order. A first attempt rebuilt the journey's scenes
  around the six words; the owner said that was a misreading, and the Durham journey was put
  back. Under reduced motion or "Hold still" the line stays "History". The heading's text and
  accessible name are the brand line at every moment.

- **A position over the headline.** "History shouldn’t be erased." replaces the support line
  on the front page. The support line is still the brand's (`docs/ui/brand.md`) and still on
  About.
- **The count leads, with its freshness.** The front page sets the record count as a numeral
  under the headline and, beneath it, how many were added in the last seven days and the date
  of the latest ("556 added in the last 7 days, latest Dec 9" when it was built). The date is a
  record's `created_at` in `published.release_entities`, which the publisher's upsert never
  rewrites, so it is the day the record was first published. Only records the map draws are
  counted, so the line and the total are about the same set. If the read fails the count stands
  alone. Three sentences that explained the page were cut.

Checked on the dev server with a real GPU on 2026-12-09:

- Web unit suite, 2,775 tests, no failures. Site edge tests, 69, no failures. The app's opening
  test, 9, passes. ESLint clean on the changed folders.
- Sixteen window shapes from 320×568 to 1920×1080, including three landscape phones: no
  sideways overflow, captions and the Nearby panel clear of the header, timeline, tab bar and
  step rail, every control at least 44 px, and the headline's longest wording fits its line.
- axe (WCAG 2.0 to 2.2, A and AA) clean in sixteen states across both pages at phone and
  desktop sizes. Keyboard order reads in sequence and every focused control is in view.
- Reduced motion and "Hold still" hold the stage and the headline. With no WebGL both pages
  read as plain documents and Nearby still lists records. Both stored themes keep the night
  ground.

### The record page (2026-12-09, commit `dfc234e26`)

Every record route (`/place`, `/entity`, `/invention`, `/law`, `/books`) is on the stage. The
stage mounts once in the shell (`SiteShellProviders`) for any path `isNightPath` names, so one
map lives from the front page through Nearby to a record and back. A surface joins by being
added there.

- **A record is a caption tied to its own light, over a solid page.** The top band is the map
  with the record held at the zoom its stored precision allows, the timeline lit for the
  record's decades, and the caption on glass: name, where, when, evidence, "Explore nearby"
  and "Cite". Below it the page is ink: the summary, what the sources say, connections, and a
  side column with the photograph, the four nearest places with distances, "Next place", "Open
  in maps" and "Suggest a correction". The page draws no map of its own.
- **Nothing is claimed past the record's placement.** Distances appear only for a record placed
  to a neighborhood or finer. A record placed in a town opens that town in Nearby. A record
  known only to a county or a state offers no "nearby". A quiet record gets a still stage and
  a plain light. A law or a book has no light, so the stage rests behind a shorter top.
- **Back keeps the reader's place.** Nearby holds its last list and record in memory, so Back
  from a full record returns to them. Nothing is stored or put in the address.
- **Cloth (owner, 2026-12-09: "more soul / patterns in the text panel", then asked whether
  the first, seeded version was random, and chose one that means something, "possibly with a
  set"; approved 2026-12-09).** `NightCloth` draws a record's strip from the record. The
  motif is the kind of record, from a fixed set of seven: diamond for a place, chevron for a
  person, check for an organization, institution or school, sawtooth for an event or movement,
  bars for a law or case, stripes for a book or invention, plain for anything else. The strip
  is the timeline laid flat, one block for each of its steps, and the blocks for the record's
  own decades are dyed bright; a record with no date has none. It runs where the map meets the
  page, along the caption's top edge, and above the record file. Beside the way back, the
  caption shows one small diamond for each accepted source, to ten. All three facts are also in
  words in the caption, so the cloth is hidden from assistive technology. A light crosses the
  cloth now and then and stops with reduced motion and "Hold still". A quiet record's cloth is
  undyed and still. There is no key on the page; if one is wanted it belongs on Methodology.
  Still ornament, and said so: the ghost row of marks under the page's cloth, the zigzag over
  each section head (`--weave` in `night.css`) and the ember and indigo in the page's ground.
  Only the record page has any of this.
- **Gone with it:** the map exhibit on record pages, the display numeral beside the title, the
  phone action bar and the clamped lede. `RecordMap` itself stays until Stories leaves it
  (`theme-spine/MapInsetMoment`).

Checked on the dev server with a real GPU on 2026-12-09:

- Seventeen window shapes (320×568, 360×640, 375×667, 390×844, 412×915, 430×932, 568×320,
  667×375, 844×390, 768×1024, 820×1180, 1024×768, 1024×1366, 1280×720, 1440×900, 1728×1117,
  1920×1080) on twelve records: an exact site, a quiet site, a campus, a neighborhood, a
  county, a state, a person, a law at both of its routes, a book, an invention and a
  120-character name. No
  sideways overflow, the caption clear of the header, the timeline and the map credit, no
  caption scrolling inside its card, the page's last line clear of the tab bar, every control
  at least 44 px.
- axe (WCAG 2.0 to 2.2, A and AA) clean at 390×844 and 1440×900 on the site, quiet, law and
  book records. Keyboard order runs header, map credit, caption, side column, sources.
- The map turns slowly behind a lit record and holds under reduced motion and under "Hold
  still". With no WebGL the page is the same document and the nearest places still list.
- Back from a full record returns Nearby to the same record. "Explore nearby" opens on the
  record and leaves it out of its own list.
- Web unit suite, 2,775 tests, no failures. Site tests, 135, no failures. ESLint, typecheck
  and the entity visibility guard pass. `pnpm lint:tokens` passes for every file this work
  touched; it still reports one spacing value each in `records-index.css` and `story.css`,
  both from before this work and both in surfaces that are rebuilt next.

Known limits:

- The town path of "Explore nearby" (a record placed in a town and no finer) is built and
  typechecked but was not opened in a browser: none of the nine records measured takes it.
- A law's "Records from the 1860s on the map" still opens the Archive's old map view, until
  the Archive moves.
- On the front page and Nearby, on the smallest windows (360×640, 320×568, and phones held
  sideways) a record's caption is taller than its room and scrolls inside its card. The
  record page itself does not: its caption is part of the page.
- The headline asks for "Hold still" once a second instead of subscribing to it.
- The "last added" day is read in Eastern time for every reader and carries no year.
- At 568×320 the opening clears the header by 5 px, the tightest of the seventeen shapes.
- A record that is withdrawn and published again counts as newly added.
- Nearby is not in the destination registry, and not in the desktop header off the night pages.
- The app's opening still tells the name in the older order (Your story before Their story).

### Archive, Stories, Memorial and Data (2026-12-09)

Each is a document on the stage: the map band with a glass caption, then the page on ink.
`isNightPath` names `/archive`, `/stories`, `/memorial`, `/data` and each data figure.

- **Archive.** The caption leads with the count as a numeral ("4,984 records", or "1,403 records
  match" once narrowed) and how fresh the archive is. The list drives the map: every light the
  list does not hold goes out, the camera frames the ground the list covers, and the row under
  the pointer or the keyboard is the light the stage moves to and picks out, with its decades
  lit on the timeline. The timeline drives the list: a step of it is that span as a filter
  (fifty years before 1800, a decade after). That is a pointer's shortcut; the Era menu is the
  keyboard's and a screen reader's way to the same filter. The map is no longer a view to
  switch to: `view=map` and `/explore` open the same narrowing as the list. The decade figure
  in the timeline view is a chart, and its bars are no longer links ("Jump to decade" is the
  control). Gone: the working map view, its mount, the plate driver beside the list, the paper
  sheet under the rows.
  The Archive's map is the reader's to steer (owner, 2026-12-09: the map and place search were
  not in reach from the Archive): it drags and zooms in the band, a pressed light goes to its
  row, or to its record when the row is on another page, and a wheel or one finger still scrolls
  the page (zoom takes Ctrl or two fingers). The caption holds a place field and a locate button
  that open Nearby on that place.
- **Stories.** The index leads with the count of stories and when the last one was added, from
  the stories' own publish dates. The chapters, the list, the toolbar and the pager are on ink
  and every control is still a link. A story's own page has not moved: `StoryDetail` is shared
  with `/presidents/[slug]`, which is still on paper.
- **Memorial (owner, 2026-12-09: bring the wall back, more immersive, with a transition from the
  broader design).** Arriving is the transition: the stage the reader came from loses its color
  and dims over about two and a half seconds, then the wall of handwritten names surfaces over
  it, paper-white, with the drained map and its lights showing through. The wall fills the first
  screen with the title and the count of names at its foot; one name at a time is brought
  forward, and scrolling steps closer while the list rises over it. Leaving, the color returns.
  Reduced motion and "Hold still" get the composed still with no fade. The held lines, the
  content note, the name finder and every name follow on ink.
- **Data.** The map rests behind a short top. The caption carries the latest census count as a
  numeral with what it counts, and the two as-of dates as data. Charts draw in the timeline's
  vocabulary on ink: ember for the Black series, sand for a part of a whole, light for a
  comparison, mono labels, hairline grids. The rules section no longer opens by describing the
  page. Each figure page takes the same frame.

### The map in a document's band (owner, 2026-12-09: "challenge the full map experience")

What was wrong, found by using it: every filter choice was a plain link that reloaded the page and
the map with it; a narrowed list left a handful of pin-point lights on a wide map; a light did
not say what it was until pressed, and pressing it left the page; the filters sat below the band,
so a reader chose one without the map in view; and the map could not be given the window.

What a document's map does now, on every page but the memorial (`NightHold`, `HoldSteer`):

- It drags and zooms in the band, with zoom buttons. A wheel or one finger still scrolls the page.
- **Full screen** gives it the window; Escape or the same button returns the page. The Archive
  keeps its filters and chosen chips over the map there, and from 64rem its list too, in one
  panel down the map's left (owner, 2026-12-10: filters with no list under them read as a search
  that found nothing). The panel is a list to scan beside the map, not the page's list: the count
  at its head, the filters and sort in two rows, each row a small tile, the name with its decade
  and the place. Summaries and the evidence line stay on the page's own list. Below 64rem, where
  a list has no room beside the map, it carries the filters, the count of records they hold and a
  "Show list" button that returns the page.
- The header between 48rem and 80rem: the lockup keeps its size and the other side of the row
  gives (search field at rest, "Near me" as its glyph under 72rem). The place readout shows from
  80rem, and its coordinates give way before its name does. Before, the tabs crushed the
  lockup's box from 64rem to about 70rem and the logo sat over "Archive".
- `/law`'s time rail follows the reader from 64rem (owner, 2026-12-10: the still rail was weak,
  and the stuck filter bar's ground lay across it). It is a panel in the decade ribbon's dress
  with a readout of the first law under the filters (year, then name), a cursor at that year,
  marks lit while their rows are in the window and the current era's name in full ink. The
  pointer reads the nearest law and a click goes to its row (`TimeRailLive`). Beside the rail the
  filter bar's ground stops at its own column. Below 64rem and without script the rail is the
  still picture signed off on 11-21.
- The light under the pointer shows its name. A pressed light shows a card (kind, years, name,
  how precisely it is placed) with "Open the record"; it no longer leaves the page.
- A narrowed list's lights are drawn larger.
- The Archive follows its own filter, chip, view and page links without a reload, so the map
  stays lit and the reader sees which lights a choice kept.
- A place field and a locate button in the Archive, Stories and Data captions open Nearby there.

Not built: a list beside the full-screen map below 64rem, lights that tell kinds
apart, grouping where many lights share a city, and the story page's camera travel, which waits on the
`subjects` field in section 6.

## 11. Order of work and who does it

| Step | Lead |
| ---- | ---- |
| Publish one single-subject entry through Notion as the model test | Owner and Neo |
| `subjects` field, Notion properties, reverse link | Opus designs; Sonnet implements in a worktree; Fable reviews the diff |
| Night style, lights, shafts and the precision rules in the app's map style, web then native | Fable designs from the prototype; Sonnet implements |
| A points-only feed so the map does not wait on 9 MB | Sonnet; Opus reviews |
| The front-page journey replaces the retelling, old code deleted | Fable; Sonnet per section in worktrees |
| Nearby panel and `/near` on the web; location permission in the app | Sonnet; Opus reviews privacy and precision |
| Rollout by anchor, deletion with each | Sonnet per anchor; Haiku for mechanical sweeps |
| Independent challenge at each gate | Opus, and Codex on `gpt-6-astra` |
| `DESIGN.md` rewritten from the built world | The documenter, after the finish review |

## 12. Open, for the owner

1. Whether the film matches what you meant by immersive and modern.
2. Whether this journey replaces the retelling as the front page.
3. The tile host learning the area in view: accept and say so, proxy, or self-host.
4. Whether the story change in section 6 goes ahead as one optional field.
5. The first single-subject story's subject.
6. Whether to turn on Web Analytics, and which numbers count as success (my proposal: share of
   visits that use Near me, records opened per visit, stories read to the end; counter-measures:
   time to first text, and exits from record links shared from outside).
7. Which place the front page travels to. Durham is a stand-in I chose for record density.
8. The wide shot. It is now a low orbit with the horizon in frame. Say if it should go
   altogether, so the front page opens at street level in one city.
9. Relief shading needs terrain tiles from a second host. Accept, proxy or self-host, the same
   call as item 3 on the map's tile host.
10. Whether the app's opening takes the same order as the web headline (Their story before Your
    story), and whether it keeps the retelling's sentences and three record picks at all.

## 13. Challenges on record

Opus and Codex (`gpt-6-astra`) each reviewed the first version of this file. Both returned
"needs validation".

| Finding | From | Disposition |
| ------- | ---- | ----------- |
| A third story format duplicates `entry` | Both | Accepted. Section 6 rewritten |
| Old app builds cannot parse a new format | Astra | Accepted. No new format |
| Adding pull quotes to Notion loosens a deliberate gate | Opus | Accepted. Dropped |
| No rule for several stories naming one record, or a withdrawn subject | Astra | Accepted. Section 6 |
| "The position stays on the device" is too strong once a map is shown | Both | Accepted. Section 7 rule 2, and open item 3 |
| The privacy mismatch can be traced: the page is stale, the code is stricter | Both | Accepted. Section 3 |
| Three comps, one layout, three paints; a front page again | Opus | Accepted. Those directions are gone. The risk stands until old code is deleted in the app |
| Near me will land on empty or city-level results | Opus | Partly answered by section 7 rule 3. How far the nearest sited record is from the largest metros is not measured |
| The quiet state has no data and no comp | Both | The data exists (section 2). No sensitive record was filmed. The rule for a mixed list is open |
| No success measure, no rollback, no content supply after the first story | Both | Measures proposed in section 12. Rollback per anchor and who writes the next stories are not decided |
| The front page is reversed with no usage data | Opus | Stands. It is the owner's call (section 12) |

## 14. Not verified

No real phone, screen reader or production build was run. Nothing was built or run in the app.
The built pages were checked in one browser engine (Chromium), not Safari or Firefox, and their
frame rate was not measured.
WCAG criteria are named from memory and were not re-read at w3.org today. The prototype was
checked in one browser engine. Its frame rate was not measured. The image, word and precision
counts are single reads on 2026-12-09. Award labels are as listed on each site's Awwwards page.

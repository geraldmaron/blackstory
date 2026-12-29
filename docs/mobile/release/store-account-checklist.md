# Store account checklist (owner)

- **Bead**: `repo-fsxq` (MOB-001 human gates)
- **Blocks**: `black-book-mobile-020` (MOB-020), first real EAS preview submit, TestFlight/Play closed testing
- **Source**: identity/gate decision record (removed 2026-07-24; proposed bundle IDs are now implemented in `apps/mobile/app.config.ts`)
- **Status**: **Apple & Expo/EAS provisioned; Google Play Console enrollment open** — updated 2026-12-27 (App Store Connect `6793730696` metadata, privacy, US-only pricing, and App Review details saved; store display name and iOS-first / Play-parallel sequencing locked)

Owner-ordered checklist. Complete in sequence where noted; do not mark items done until evidence is recorded (account IDs, screenshots of console settings, or 1Password item links — never paste secrets into git).

> **Pre-submission human-only security gate (confirmed 2026-12-28):** Enable **phishing-resistant MFA** (hardware security key or passkey) on **Apple Developer**, **Expo/EAS**, and **Google Play Console** before publishing or pushing production OTA updates. This is strictly a manual owner action; automated agents must never attempt to log into these accounts.

---

## Before you start

- [ ] Review bundle IDs, URLs, and custody rules in `apps/mobile/app.config.ts` (source doc removed 2026-07-24).
- [x] Confirm monthly spend ceiling with project budget posture (free-tier-first; kill-switch if EAS usage spikes).
  - **Owner 2026-07-22:** EAS ≤ **$10/mo** beyond Supabase; stay on Expo **Free** plan (15 iOS + 15 Android builds/mo). Do not subscribe Starter ($19) without raising the ceiling. Alert recipient: `gerald@blackstory.app`.
- [x] Decide **individual vs organization** Apple/Google developer accounts (org may require D-U-N-S; budget 1–2+ weeks).
  - **Owner 2026-07-22:** **individual** for both.

---

## 1. Apple Developer Program

- [x] Enroll at [developer.apple.com/programs](https://developer.apple.com/programs/) under the legal entity that will sign store agreements.
  - **Owner 2026-07-22 / verified 2026-12-27:** individual; legal name **Gerald Dagher**; Team ID **`4Q2XU7D33G`** confirmed (wired in `eas.json` + AASA); App Store Connect record **`6793730696`** (`SKU: 1001`) configured and saved with English (U.S.) display name **`BlackStory: US History`** (home-screen `CFBundleDisplayName` stays **`BlackStory`**), Subtitle **`History, pinned to place.`**, Explicit App ID `app.blackstory.mobile` (+ Associated Domains), Categories `Reference` / `Education`, Age Rating `13+`, Privacy Published (`Data Not Collected`, `https://blackstory.app/privacy`), Support URL `https://blackstory.app/support`, Marketing URL `https://blackstory.app`, Pricing & Availability restricted to **United States only** (`1 Available` / `174 Not Available`, Free `$0.00`), and App Review contact (`Gerald Dagher`, `gerald@blackstory.app`, phone stored in ASC only) + review notes saved. Remaining before Apple submission: preview/release build upload + App Store screenshots.
- [ ] Enable **phishing-resistant MFA** (hardware security key or platform passkey) on the Apple ID that owns the account.
- [ ] Record custody: primary owner, recovery contact, and where account recovery codes live (1Password item — not in repo).
- [x] Note **Team ID** (needed later for `apple-app-site-association` / universal links — MOB-008/MOB-020) — `4Q2XU7D33G`.

**Evidence to attach** (bead note or secure vault reference): enrolled entity name, Team ID, enrollment date.

---

## 2. Google Play Console

- [ ] Create Play Console developer account; pay one-time registration fee.
- [ ] Enable **phishing-resistant MFA** on the Google account that owns the console.
- [ ] Record custody (same standard as Apple).
- [ ] Create the app shell **only after** trademark + bundle-id gates (#4–5) — Play app IDs are permanent.

**Play closed-test lead time & launch sequencing (locked 2026-12-27):**

- **Owner decision (2026-12-27):** **Ship iOS App Store as soon as TestFlight + release attestations clear; run the Google Play 14-day / 12-tester closed test track in parallel** rather than holding iOS launch for Android's closed-test clock.
- [ ] Recruit **12 testers** opted into a closed test track (start as soon as a distributable Android preview build exists).
- [ ] Keep them active for **14 continuous days** before requesting production access (Google policy for new personal/developer accounts).

**Evidence**: Play Console developer account ID, closed-test track name (once created).

---

## 3. Expo / EAS organization

- [x] Create Expo account / organization at [expo.dev](https://expo.dev).
  - **Owner 2026-07-22:** Expo user `geraldmaron` also owns account **`gerald-maron`**; EAS project lives at **`@gerald-maron/blackstory`**.
- [ ] Link billing; set usage alerts aligned with owner spend ceiling (#7) — stay Free; alert `gerald@blackstory.app` if/when a card is ever attached.
- [ ] Enable **phishing-resistant MFA** on the Expo account that owns `gerald-maron`.
- [x] Run `eas init` in `apps/mobile` to link project; set `EAS_PROJECT_ID`.
  - **Project:** `@gerald-maron/blackstory` · ID `51a35884-e6b5-43b6-b95b-c5a7460fa665`
  - Wired in `eas.json` env (all profiles) + `.env.example`; `app.config.ts` slug set to `blackstory`.
- [ ] Store **EAS access token** (CI-scoped, revocable) in 1Password — not in repo.

**Current repo state**: EAS project linked; Free-plan ceiling $10.

**Evidence**: `eas project:info` → fullName `@gerald-maron/blackstory`, ID above.

---

## 4. Bundle / application ID availability

Proposed identifiers (from `apps/mobile/app.config.ts` / MOB-001):

| Environment | iOS bundle ID | Android applicationId |
|---|---|---|
| Development | `app.blackstory.mobile.dev` | `app.blackstory.mobile.dev` |
| Preview (first EAS internal/TestFlight candidate) | `app.blackstory.mobile.preview` | `app.blackstory.mobile.preview` |
| Production (public store) | `app.blackstory.mobile` | `app.blackstory.mobile` |

- [x] In **App Store Connect**, confirm `app.blackstory.mobile` (and `.preview` if registering a separate preview app) is unclaimed / available.
  - **Verified 2026-12-22:** Registered Explicit App ID `app.blackstory.mobile` under Team `4Q2XU7D33G` with **Associated Domains** enabled and linked to App Store Connect app `6793730696`.
- [ ] In **Play Console**, confirm the same applicationIds are unclaimed.
- [ ] Register identifiers in both consoles **only after** trademark gate (#5) clears.

**Evidence**: screenshot or console note showing availability check date.

---

## 5. Trademark and store name collision

- [x] USPTO Trademark Search (tmsearch.uspto.gov — TESS retired) for **BlackStory** and **Black Story** (and close variants).
  - **Checked 2026-12-22:** No exact live USPTO federal registrations found for `"BlackStory"` or `"Black Story"` in Classes 9, 41, or 42. Note: Apple App Store Connect reports the exact standalone App Store Name `BlackStory` is already held by another developer in English (U.S.); use a qualified App Store display name (e.g., `BlackStory: US History`) while keeping the home-screen `CFBundleDisplayName` as `BlackStory`.
- [x] App Store search for name collisions on **BlackStory** / **Black Stories** — agent pass 2026-07-22 (see notes below).
- [x] Play Store search for name collisions on **BlackStory** / **Black Stories** — agent pass 2026-07-22 (see notes below).
- [x] Document owner outcome: proceed, rename subtitle only, or escalate to legal before creating store listings.
  - **Owner decision 2026-12-27:** Proceed with US App Store display name **`BlackStory: US History`** (saved in App Store Connect `6793730696`) + subtitle **`History, pinned to place.`**, while keeping the home-screen `CFBundleDisplayName` as **`BlackStory`**.

**Agent research notes (2026-07-22 — not legal advice):**

| Surface | Finding |
|---|---|
| Exact product mark | **BlackStory** (one word, medial capital) — no identical App Store / Play hit found in web search for a place-pinned history archive. |
| Near collision | Multiple **“Black Stories”** (two words) party/riddle games on Play and App Store (e.g. STARSIRIUS / TechInnovate Labs / “Black Stories - Dark Puzzles”). Different category (games), different spelling/spacing, different meaning. |
| USPTO | Automated fetch of tmsearch.uspto.gov blocked (407). **Owner must run Basic Search** for BLACKSTORY / BLACK STORY and save date + result summary in 1Password / bead notes. |
| Risk posture | Proceeding with **BlackStory** + subtitle “History, pinned to place.” is plausible; keep subtitle factual so store search distinguishes from “Black Stories” games. Escalate to counsel if USPTO shows live conflicting marks in IC 9/41. |

**Evidence**: search date + summary (links OK; no legal advice in repo).

---

## 6. Public support and privacy policy URLs

Store listings require live HTTPS URLs on the production domain.

| URL | Production | Verified |
|---|---|---|
| Support | `https://blackstory.app/support` | **Live** — returns HTTP 200 on `blackstory.app` |
| Privacy policy | `https://blackstory.app/privacy` | **Live** — returns HTTP 200 on `blackstory.app` |

- [x] Engineering: `/support` and `/privacy` routes exist in `apps/web` (bead `repo-tbpa`).
- [x] Production `https://blackstory.app/support` and `https://blackstory.app/privacy` return **HTTP 200**.
- [x] Store-facing support/privacy contacts: **Gerald Dagher** (`gerald@blackstory.app`).
- [x] Privacy policy **data controller** name matches individual Apple/Google agreements (Gerald Dagher).
- [x] Re-verify both URLs return **200** (link crawler / manual check) at final MOB-020 store metadata entry — verified HTTP `200` on production (`9d90a6de3`, 2026-12-27) alongside `/.well-known/apple-app-site-association`.

**Do not** point store listings at `/methodology` or other editorial routes as a privacy-policy substitute unless counsel approves.

---

## 7. Spend ceiling (Apple + Google + EAS)

| Cost surface | Typical model | Owner action |
|---|---|---|
| Apple Developer Program | Fixed annual fee | Budget renewal date |
| Google Play Console | One-time registration | One-time budget |
| EAS Build / Submit | Usage or subscription tier | Set monthly $ ceiling + Expo billing alert |

- [x] Document approved **monthly EAS spend ceiling** and who receives alerts.
  - **Ceiling:** $10 USD/mo beyond Supabase. **Plan:** Expo Free only. **Alerts:** `gerald@blackstory.app`. (Vercel team Spend Management is also enabled at **$100 USD/mo** on-demand cap with production deployment pause at 100% — see `docs/security/cost-resource-controls.md`.)
- [x] Document **annual Apple renewal** owner — Gerald Dagher (individual).
- [x] Align with the ADR-024 free-tier posture (OTA code signing is a paid upgrade — accepted risk until budget allows). ADR-024 is the mobile build/release/OTA decision, removed in the 2026-07-24 `docs/adr/` purge and restated in [`docs/decisions-carryover.md`](../../decisions-carryover.md), "Mobile cache and OTA release"; this line cited "ADR-023" before the mobile ADRs were renumbered.

**Evidence**: written ceiling amount + alert recipient (bead note).

---

## 8. Signing / submit secrets in 1Password

Mobile API requests carry a forgeable client-version header. Signing and submission credentials belong in 1Password and the intended build provider; the header grants no server authorization.

Submit automation (store when ready):

- [ ] Apple Developer / App Store Connect API key (Issuer ID, Key ID, `.p8`) in 1Password
- [ ] Google Play service account JSON (if using EAS Submit for Android)
- [ ] EAS CI token (scoped, revocable)


---

## 9. Gate: ready for first EAS **preview** submit

All must be true before `eas build --profile preview` is submitted to TestFlight or Play internal testing:

- [ ] Items **1–3** complete (Apple Developer + ASC `6793730696` and Expo/EAS `@gerald-maron/blackstory` complete; Google Play Console enrollment + MFA/custody notes still open).
- [ ] Item **4** availability confirmed (`app.blackstory.mobile` registered on Apple Team `4Q2XU7D33G`; `.preview` / Google Play applicationId registration still open).
- [x] Item **5** trademark/name collision reviewed and resolved (`BlackStory: US History` saved in US App Store Connect; `BlackStory` on home screen; USPTO checked 2026-12-22).
- [x] Item **6** `/support` and `/privacy` live on `blackstory.app` returning HTTP 200 (re-verified 2026-12-27).
- [x] Item **7** spend ceilings documented (Expo Free $10/mo ceiling; Vercel $100/mo Spend Management cap verified 2026-12-27).
- [ ] Item **8** ASC/Play/EAS submit secrets in 1Password **if** using automated submit (manual upload acceptable for first beta).

> **Android build note (Gradle memory):** Keep `expo-build-properties` clean in `apps/mobile/app.config.ts`; if EAS or local Android release builds hit JVM heap/Metaspace pressure during R8/dexing, configure `org.gradle.jvmargs=-Xmx4096m -XX:MaxMetaspaceSize=1024m` in Gradle properties rather than adding speculative build-property flags.

---

## Related artifacts

- MOB-020 review packet skeleton: `docs/mobile/release/beta-review-packet.md`
- Mobile privacy SDK inventory: `apps/mobile/PRIVACY.md`
- EAS profiles: `apps/mobile/eas.json`
- Identity decision: removed 2026-07-24 (see `apps/mobile/app.config.ts` for the implemented scheme)

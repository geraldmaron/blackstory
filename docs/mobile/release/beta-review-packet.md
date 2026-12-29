# Beta review packet (MOB-020 skeleton)

- **Bead**: `black-book-mobile-020` (MOB-020)
- **External ref**: MOB-020
- **Status**: **iOS listing ready for build + screenshots; Android Play enrollment open** — App Store Connect `6793730696` metadata, US-only pricing, privacy, and App Review contact saved; live URLs verified (200); still blocked on preview builds, screenshots, Google Play enrollment, and human attestations
- **Blocked by**: remaining `repo-fsxq` human gates (`docs/mobile/release/store-account-checklist.md`) and `release-attestations.json` sign-offs
- **Updated**: 2026-12-27 — locked US App Store display name (`BlackStory: US History`), iOS-first / Play-parallel launch sequencing, saved ASC `6793730696` state, bundle IDs, live `blackstory.app` URLs, unified `gerald@blackstory.app` contact, web handoff intake (`Data Not Collected`), Expo Updates / third-party image host disclosures, and current brand fonts

Packet for TestFlight, Google Play closed/internal testing, and eventual store review. Replace every remaining `[PLACEHOLDER]` / `[OWNER]` before submission. No placeholder content may ship in store listings or review notes.

---

## 1. Release candidate identity

| Field | Value |
|---|---|
| Product name (home screen / `CFBundleDisplayName`) | BlackStory |
| App Store display name (English U.S.) | **Saved in ASC (`6793730696`):** BlackStory: US History |
| Subtitle (App Store) | **Saved in ASC (`6793730696`):** History, pinned to place. |
| Short description (Play) | **Draft (78 chars):** American history on a map — people, places, evidence, and context you can check. |
| Full description | **Draft:** BlackStory is a place-connected research archive. Explore documented people and places on a map, open the evidence behind each record, and follow citations to primary sources. People. Places. Evidence. Context. No accounts. No ads. Optional corrections go through moderated review — nothing changes publicly until it passes independent review. United States coverage at launch. |
| Primary category (iOS) | **Saved in ASC (`6793730696`):** Reference (secondary: Education) |
| Primary category (Play) | **Draft:** Education (or Books & Reference if Play taxonomy prefers) |
| Age rating (iOS) | **Saved in ASC (`6793730696`):** 13+ (historical violence and injustice discussed in educational context, not child-directed) |
| Content rating (Play) | **Draft intent:** IARC — flag violence / historical injustice themes; not child-directed. Owner completes questionnaire in Play Console. |
| Territories at launch | **Saved in ASC (`6793730696`):** United States only (`1 Available` / `174 Not Available`, Free `$0.00`) |
| Launch sequencing (locked 2026-12-27) | Ship iOS App Store as soon as TestFlight + release attestations clear; run Android 14-day / 12-tester Google Play closed test track in parallel |
| Preview bundle ID | `app.blackstory.mobile.preview` |
| Production bundle ID | `app.blackstory.mobile` |
| Preview build channel (EAS) | `preview` (`apps/mobile/eas.json`) |
| API origin (preview/prod) | `https://api.blackstory.app` |

---

## 2. Store URLs and contact

| Field | URL / value | Status |
|---|---|---|
| Support URL | `https://blackstory.app/support` | **Live** — returns HTTP 200 on production |
| Privacy policy URL | `https://blackstory.app/privacy` | **Live** — returns HTTP 200 on production |
| Marketing URL (optional) | `https://blackstory.app` | **Live** — returns HTTP 200 on production |
| Contact email (store-facing) | `gerald@blackstory.app` | Active |

**Note**: Confirm store metadata points at `https://blackstory.app/support` and `https://blackstory.app/privacy` (both live HTTP 200) with data controller **Gerald Dagher**.

---

## 3. Screenshots and preview media

Capture from **actual preview/production builds** on representative devices. Use approved brand assets only (`apps/web/public/brand/`, root `brand/`).

### iOS (App Store Connect)

| Device class | Size (px) | Files | Status |
|---|---|---|---|
| iPhone 6.7" | 1290 × 2796 | `[PLACEHOLDER — 01-explore.png …]` | Not captured |
| iPhone 6.5" | 1284 × 2778 | `[PLACEHOLDER]` | Not captured |
| iPad Pro 12.9" (if supporting tablet) | 2048 × 2732 | `[PLACEHOLDER]` | Not captured |

**Suggested frames** (minimum set):

1. Explore map with evidence markers (no alarm/red violence heat styling).
2. Entity detail with citation/evidence visible.
3. Search results (bounded filters).
4. Correction intake + receipt (no PII in screenshot).
5. Dark mode equivalent of #1 or #2.

### Android (Play Console)

| Type | Size | Files | Status |
|---|---|---|---|
| Phone screenshots | min 320px short edge | `[PLACEHOLDER — match iOS narrative set]` | Not captured |
| Feature graphic | 1024 × 500 | `[PLACEHOLDER]` | Not captured |
| App icon | 512 × 512 | `[PLACEHOLDER — from brand symbol master]` | Not captured |

### App preview video (optional)

- [ ] `[PLACEHOLDER — URL or "not submitted"]`

---

## 4. App Store privacy nutrition labels

Derived from audited inventory: `apps/mobile/PRIVACY.md` (MOB-010). MOB-020 must reconcile with aggregated `PrivacyInfo.xcprivacy` at build time.

### Data linked to you

| Data type | Collected? | Purpose | Notes |
|---|---|---|---|
| Contact info | No | — | No accounts at launch |
| Location | No* | — | *Optional foreground `"When In Use"` location (`expo-location`) for `"Near me"`. Default is **Ask every time**; returning-launch auto-locate is **opt-in only** (default off) with a 1-tap clear in Library & Settings. Coordinates stay strictly in memory on-device and resolve place labels via OS geocoders (`CLGeocoder` / Android `Geocoder`). Never transmitted to BlackStory or stored on disk. Always/background/motion permissions are disabled (`false`). |
| User content | No | — | Support, corrections, and research leads open `blackstory.app` in an in-app browser rather than posting from the native binary (`NSPrivacyCollectedDataTypes: []`). |
| Identifiers | No | — | No IDFA; no ad SDK |
| Usage data | No | — | No analytics SDK |
| Diagnostics | **No** (production) | — | Production builds emit nothing from the crash/perf layer (`apps/mobile/README.md` / MOB-018). `__DEV__` console only. On-device `SecureStore` (recent searches/salt/receipt) and `SQLite` (drop-protected `user_state` bookmarks/prefs + catalog cache) never leave the device. Network requests go to `api.blackstory.app`, `media.blackstory.app` (exhibit videos), OpenFreeMap (`tiles.openfreemap.org`), `u.expo.dev` (OTA bundle check, no user-identifying payload), and third-party public image hosts (Wikimedia Commons, Open Library, Internet Archive). Confirm on first preview IPA Privacy Report. |

### Data used to track you

- **None** — no tracking domains or SDKs (`apps/mobile/PRIVACY.md` invariant 7).

### Privacy manifest

- [ ] Export Xcode **Privacy Report** from preview IPA.
- [ ] Attach path: `[PLACEHOLDER — e.g. artifacts/mob-020/ios-privacy-report.pdf]`
- [ ] Confirm aggregated manifest matches this worksheet.

---

## 5. Google Play Data Safety form

Complete in Play Console using the same inventory as §4.

| Question area | Draft answer | Verified |
|---|---|---|
| Collects or shares user data? | **No** — read-only client; optional support, corrections, and research leads hand off to `blackstory.app` in an in-app browser rather than posting from the native binary | Yes |
| Data encrypted in transit? | Yes (HTTPS to `api.blackstory.app`, `tiles.openfreemap.org`, `u.expo.dev`, and public archive image hosts) | Yes |
| Users can request deletion? | Contact `gerald@blackstory.app`; app stores no server-side account data (local SQLite/SecureStore data clears on uninstall) | Yes |
| Independent security review? | No | Yes |
| Ads | No | Yes |
| Location | Not collected by BlackStory (optional foreground-only `"When In Use"` on-device lookup via OS `Geocoder`; coordinates never sent to BlackStory) | Yes |
| Personal info | Not collected (no accounts) | Yes |
| App activity / diagnostics | **Draft: No** in production (MOB-018) | No |

- [ ] Play **pre-launch report** clean for preview AAB.
- [ ] Attach report export: `[PLACEHOLDER]`

---

## 6. Permissions and sensitive capabilities

From `apps/mobile/PRIVACY.md` / `app.config.ts`:

- Optional foreground `"When In Use"` location (`expo-location` / `NSLocationWhenInUseUsageDescription`) for `"Near me"`. Coordinates stay strictly on-device in memory and resolve place labels via platform OS geocoders (`CLGeocoder` / Android `Geocoder`); never sent to BlackStory.
- Always-location and background location permissions are explicitly disabled (`locationAlwaysAndWhenInUsePermission: false`, `locationAlwaysPermission: false`, `isIosBackgroundLocationEnabled: false`, `isAndroidBackgroundLocationEnabled: false`). `NSMotionUsageDescription` is declared in iOS `Info.plist` solely to satisfy Apple ITMS-90683 because `expo-location` statically references `CoreMotion` (`CMMotionActivity`); BlackStory never requests motion permission at runtime, and Android `ACTIVITY_RECOGNITION` remains omitted.
- No camera, microphone, contacts, calendar, photo library, or notification permissions.
- Internet access for public records (`api.blackstory.app`) and OpenFreeMap basemap tiles/fonts (`tiles.openfreemap.org`).
- No ATT prompt (no tracking).

Reviewer note snippet:

> BlackStory is a read-only historical reference app. No login. No ads. No tracking. Optional foreground "When In Use" location is used strictly on-device for "Near me" via the OS geocoder and is never sent to BlackStory servers; background and always-on location are disabled. Optional corrections, research leads, and support links open `https://blackstory.app` in an in-app browser and never post from the native binary.

---

## 7. Content rights and attribution

- [ ] Map tiles / PMTiles attribution text matches in-app credits (MOB-011).
- [ ] Media rights: only publicly licensed or project-owned assets in screenshots and app.
- [ ] Third-party fonts: Outfit, Geist, Newsreader, Geist Mono, Caveat, Patrick Hand, Shadows Into Light (SIL OFL — bundled via `@expo-google-fonts/*` exact weight subpaths).

---

## 8. Tester instructions

### TestFlight (iOS)

**Audience**: **Draft:** internal team + representative U.S. history educators / archive users  

**Install steps**:

1. Accept TestFlight invite sent to `[OWNER — email domain policy]`.
2. Install **BlackStory (Preview)** (`app.blackstory.mobile.preview`).
3. Confirm app loads Explore without login.

**What to exercise** (30–45 min):

| Area | Steps | Pass? |
|---|---|---|
| Cold start | Launch from home screen; no crash | `[ ]` |
| Explore map | Pan/zoom; open entity pin | `[ ]` |
| Entity detail | Citations render; back navigation | `[ ]` |
| Search | Run bounded query; open result | `[ ]` |
| Dark mode | Toggle system appearance | `[ ]` |
| Correction | Submit test correction; receive receipt code | `[ ]` |
| Deep link | Open `blackstory://` allowlisted route (if enabled) | `[ ]` |
| Offline | Airplane mode → graceful empty/error states | `[ ]` |

**Feedback channel**: `gerald@blackstory.app`

### Google Play closed / internal testing

**Closed test track name**: **Draft:** `closed-preview` (create in Play Console)

**12-tester / 14-day requirement** (new developer accounts):

- [ ] Roster of 12 opted-in testers: `[OWNER — names/emails in secure doc, not repo]`
- [ ] Day-1 start date: `[OWNER]`
- [ ] Day-14 eligible date: `[OWNER]`

**Install steps**:

1. Opt in via Play closed-test link `[OWNER — after track exists]`.
2. Install preview build from Play Store testing channel.
3. Same exercise matrix as TestFlight above.

---

## 9. App Review notes (both stores)

Paste into App Store Connect / Play Console review notes:

```
BlackStory is a U.S.-only historical reference reader. No user accounts, no ads, no tracking SDKs, no background location.

Demo account required: No (no login).

Special instructions:
- App reads public historical records from https://api.blackstory.app, pre-rendered patent exhibit videos from https://media.blackstory.app, map vector tiles/fonts from https://tiles.openfreemap.org, public archival images from third-party hosts (Wikimedia Commons, Open Library, Internet Archive), and OTA JS update manifests from https://u.expo.dev (no user-identifying payload).
- Optional "When In Use" foreground location ("Near me") is Ask-every-time by default (auto-locate on launch is opt-in and off by default), stays strictly on-device using Apple/Google OS geocoders, and coordinates are never sent to BlackStory.
- Recent searches (SecureStore) and saved bookmarks/preferences/cache (SQLite) stay locally on-device.
- Support, corrections, and research lead links open https://blackstory.app in an in-app browser; no account is created and no form data is submitted by the native app.
- Support: https://blackstory.app/support (live HTTP 200).
- Privacy: https://blackstory.app/privacy (live HTTP 200).

Contact for review questions: Gerald Dagher, gerald@blackstory.app.
```

---

## 10. Beta build registry

| Platform | Profile | Build ID / version | Distribution link | Date |
|---|---|---|---|---|
| iOS | `preview` | `84fb9553-5aa9-4ec5-b95a-1d034c544efe` (buildNumber 13) | https://expo.dev/accounts/gerald-maron/projects/blackstory/builds/84fb9553-5aa9-4ec5-b95a-1d034c544efe | 2026-07-22 — requeued after Associated Domains omit (ad hoc: iPhone + Mac) |
| Android | `preview` | `0e68a339-d258-4625-bde6-1f5cafcb4f2e` (versionCode 5) | https://expo.dev/accounts/gerald-maron/projects/blackstory/builds/0e68a339-d258-4625-bde6-1f5cafcb4f2e | 2026-07-22 — in progress / post-install zod fix |

---

## 11. Blockers and dependencies

| Blocker | Status / Owner | Bead |
|---|---|---|
| Apple Developer + ASC `6793730696` + EAS `@gerald-maron/blackstory` | **Provisioned & verified** (2026-12-27); MFA custody notes still open | `repo-fsxq` |
| Google Play Console enrollment + 12-tester / 14-day closed track | **Open** — Owner (runs in parallel with iOS launch) | `repo-fsxq` |
| Bundle IDs (`app.blackstory.mobile`) | **Apple registered (`4Q2XU7D33G`)**; Google Play claim open — Owner | `repo-fsxq` |
| Store name & trademark collision | **Resolved** (`BlackStory: US History` in English U.S. ASC; `BlackStory` on home screen; USPTO checked 2026-12-22) | `repo-fsxq` |
| `/support` and `/privacy` routes live on production | **Verified HTTP 200** on `blackstory.app` (`9d90a6de3`, 2026-12-27) | — |
| Spend ceilings (EAS + Vercel) | **Set & verified** (Expo Free `$10/mo` ceiling; Vercel `$100/mo` Spend Management cap + pause at 100%) | `repo-fsxq` |
| Preview/release EAS builds + store screenshots | **Open** — Owner + engineering (`eas build --profile preview`, iOS/Android screenshots, `ANDROID_APP_LINKS_SHA256_FINGERPRINTS`) | `repo-fsxq` |
| ASC API / Play service account / EAS token in 1Password | **Open** — Owner (when EAS Submit automation needed; manual upload acceptable for first beta) | `repo-fsxq` |
| Human release attestations + physical device / VoiceOver / TalkBack evidence | **Open** — Owner + engineering (`docs/mobile/release/release-attestations.json`) | `repo-f7we`, `repo-1z1a` |

---

## 12. Evidence to close MOB-020

Attach to bead before close:

- [ ] TestFlight + Play closed-track links (§10)
- [ ] Completed privacy nutrition + Data Safety exports (§4–5)
- [ ] Screenshot set uploaded to both consoles (§3)
- [ ] Tester roster + 14-day Play compliance record (§8)
- [ ] Review notes pasted (§9)
- [ ] Link crawler pass for support/privacy/marketing URLs
- [ ] Clean install recording (fresh account / new device)

---

## Related documents

- Owner checklist: `docs/mobile/release/store-account-checklist.md`
- SDK inventory: `apps/mobile/PRIVACY.md`
- Epic index: `docs/mobile/mobile-app-epic.md`

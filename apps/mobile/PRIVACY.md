# Mobile privacy & SDK data-collection inventory (MOB-010)

- **Bead**: `black-book-mobile-010` (MOB-010)
- **Scope**: `apps/mobile` (the native iOS/Android reader)
- **Data controller & contact**: Gerald Dagher (individual) — `gerald@blackstory.app`
- **Last reviewed**: `2026-12-27`
- **Invariant**: mobile privacy invariant 7 (`docs/mobile/mobile-app-epic.md`,
  `docs/mobile/security/threat-model.md`) — **no ad SDKs, no tracking, no
  analytics beyond privacy-safe observability (MOB-018); no query text,
  correction content, precise location, citation URLs, or sensitive entity
  classifications in logs or remote crash reports.**

This is a human-readable inventory, **not** an iOS `PrivacyInfo.xcprivacy`
manifest. The exact `xcprivacy` "reason code" syntax (`NSPrivacyAccessedAPITypes`,
`NSPrivacyCollectedDataTypes`) is generated at build time by `expo prebuild`
from `ios.privacyManifests` in `apps/mobile/app.config.ts` and aggregated pod
manifests (`UserDefaults` `CA92.1`, `SystemBootTime` `35F9.1`, `FileTimestamp`
`C617.1`, `NSPrivacyCollectedDataTypes: []`, `NSPrivacyTracking: false`). This
document is the authoritative human review that those declarations must match;
MOB-020 confirms the final exported Xcode Privacy Report before store submission.

## Native SDK inventory (data-collection implications)

| SDK / module | Purpose | Data collected / transmitted | Tracking? |
|---|---|---|---|
| `expo` / `expo-modules-core` | Expo runtime | None user-identifying | No |
| `expo-constants` | Read build/config values | None | No |
| `expo-device` | Read device model/OS for compatibility/UX | Coarse device model + OS version (on-device; does not request any runtime permission) | No |
| `expo-location` | Optional foreground `"When In Use"` location for `"Near me"` and place-label resolution | Default is **Ask every time** (automatic lookup on returning launches is **off by default** and opt-in only via `spatial.auto_locate_v1` in local `user_state`, resettable in one tap alongside recent searches). Coordinates stay strictly in memory on-device and are **never** sent to BlackStory servers or persisted to disk/logs. Resolving place labels or searching by place name uses platform OS geocoders (Apple `CLGeocoder` on iOS / Google `Geocoder` on Android), which may transmit coordinates or query text to Apple or Google under OS privacy terms. Always-location, background location, and motion permissions are explicitly disabled (`false` in `app.config.ts`). | No |
| `expo-secure-store` | On-device Keychain / Keystore storage for small local values | Stores per-install search-key salt (`bs.search_salt`), opaque correction receipt token (`bs.correction_receipt`), and normalized recent-search terms (`features/search/recent-searches.ts`) strictly on-device (cleared on fresh install); never transmitted to BlackStory or third parties | No |
| `expo-sqlite` | On-device SQLite cache and reader library | Stores cached public release records, bookmarked items (`reader.saved_v1`), and recently viewed items (`reader.recent_v1`) locally on-device (cleared on uninstall). Schema excludes query text, correction content, and precise location. | No |
| `@maplibre/maplibre-react-native` | Native Explore vector map renderer | Requests public vector tiles and font glyphs directly from OpenFreeMap (`tiles.openfreemap.org`, or an explicitly configured self-hosted `MAP_PMTILES_URL` / `MAP_VECTOR_TILE_URL`; zero tile requests when `MAP_BASEMAP_ENABLED=false`) | No |
| `expo-video` | Exhibit and opening video playback | Plays bundled and public exhibit video assets streamed from `https://media.blackstory.app` (`OpeningFilmPlayer`, schematic/cabinet-bed exhibits); no telemetry transmitted | No |
| `expo-image` | Image rendering + cache | Fetches already-public record photographs and book covers directly from third-party public image hosts (such as Wikimedia Commons, Open Library, and the Internet Archive) over HTTPS; on-device cache only | No |
| `expo-haptics` | Local tactile feedback | None | No |
| `expo-clipboard` | Copy-to-clipboard on explicit user tap | Writes user-selected citation/receipt/link to local clipboard; does not read clipboard in the background | No |
| `@react-native-community/netinfo` | Connectivity state for offline/degraded UI | Reads on-device network reachability only; nothing transmitted | No |
| `expo-linking` / `expo-router` | Deep-link routing (allowlisted, MOB-008) | None | No |
| `expo-updates` | OTA JS bundle checks in preview/production (`enabled: false` in dev) | Standard HTTPS update check against `u.expo.dev`; no user-identifying payload | No |
| `expo-web-browser` / `expo-splash-screen` / `expo-status-bar` / `expo-system-ui` / `expo-symbols` / `expo-glass-effect` / `expo-linear-gradient` / `expo-font` / `@expo-google-fonts/*` / `@expo/ui` / `@expo/vector-icons` | UI / bundled fonts / chrome / external citation links | None user-identifying (fonts are bundled, not fetched) | No |
| `react-native`, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-screens`, `react-native-safe-area-context`, `react-native-worklets`, `@gorhom/bottom-sheet` | RN runtime / animation / navigation / sheets | None | No |

## Client attestation (no Firebase App Check)

Every API request carries `X-BlackStory-Client: mobile/<version>; api=<major>`.
The server validates this header with a stateless format check
(`packages/security/src/client-attestation.ts`) — there is no database lookup
against a client registry, no Firebase App Check token, no
`@react-native-firebase/*` dependency, and no attestation JWT in logs
(invariant 7; `src/security/log-redaction.ts`).

## Dev-console observability (MOB-018)

Crash and performance signals are emitted to the **dev console only** in
`__DEV__` builds via `src/observability/crash-reporter.ts`. Every value passes
through `src/security/log-redaction.ts` first. Production builds emit nothing
from this layer, and there is no remote crash SDK, no session replay, and no
user-behavior analytics product linked.

## Explicit confirmations (invariant 7)

- **No ad SDK.** No AdMob, no ad network, no advertising identifier (IDFA/GAID)
  is requested or read. There is no App Tracking Transparency prompt because
  nothing tracks.
- **No general analytics SDK.** Observability is diagnostic-only (dev console)
  and every value is redacted through `src/security/log-redaction.ts` first.
  `src/observability/no-raw-sdk-imports.test.ts` statically asserts no Firebase,
  ad SDK, or third-party analytics/attribution SDK is present anywhere in
  `apps/mobile/src`.
- **No third-party tracking / attribution SDK.**
- **No accounts, no push notifications, no social features, no background
  location** — optional `"When In Use"` location is strictly foreground and
  on-device (`CLGeocoder` / Android `Geocoder`); coordinates are never sent to
  BlackStory.

## Permissions footprint (least privilege — MOB-010 item 3)

`app.config.ts` declares **only** foreground `"When In Use"` location for the
optional `"Near me"` action (`ios.infoPlist.NSLocationWhenInUseUsageDescription`
and `expo-location`'s `locationWhenInUsePermission`), and explicitly sets:

- `locationAlwaysAndWhenInUsePermission: false`
- `locationAlwaysPermission: false`
- `isIosBackgroundLocationEnabled: false`
- `isAndroidBackgroundLocationEnabled: false`

so `expo prebuild` does **not** inject `NSLocationAlwaysAndWhenInUseUsageDescription`,
`NSLocationAlwaysUsageDescription`, background location modes, or Android
background location / `ACTIVITY_RECOGNITION` permissions.

`NSMotionUsageDescription` is declared in iOS `Info.plist` (`motionUsagePermission`)
solely to satisfy Apple ITMS-90683 because `expo-location` statically links
`CoreMotion` (`CMMotionActivity`) in its prebuilt iOS framework; BlackStory
never requests motion permission or reads motion data at runtime.

No dependency requests camera, microphone, contacts, calendar, photo library,
Bluetooth, or notification permissions. Any future permission addition is a
review-blocking manifest diff (threat-model T8; enforced in MOB-019 CI).

## Web handoff for intake (Corrections, Leads, and Support)

The native app does **not** submit user-authored messages, corrections, or leads
directly from mobile code (there is no native `POST /support/api` call). All
three intake lanes open the canonical moderated web forms on `blackstory.app`
(`https://blackstory.app/corrections`, `https://blackstory.app/submit`, and
`https://blackstory.app/support`) inside `expo-web-browser`, preserving
`NSPrivacyCollectedDataTypes: []` for the mobile binary and keeping web CSRF
protections intact. Incoming web submissions are queued privately, run through
an automated hate/abuse screen before review, and are never used to train models.

## Network endpoints & third-party services

1. **`api.blackstory.app` (BlackStory public API):** HTTPS reads of published
   catalog, map, record, story, and errata payloads. Hosting infrastructure may
   record standard operational access logs (IP address, user agent, request path,
   timestamp) for security and reliability.
2. **OpenFreeMap (`tiles.openfreemap.org`):** Public vector basemap tiles and
   font glyphs loaded directly by MapLibre when the Explore map is displayed.
3. **Apple `CLGeocoder` / Google `Geocoder`:** Invoked only when the user taps
   `"Near me"` or searches by place name, under iOS / Android OS privacy terms.
4. **Expo Updates (`u.expo.dev`):** Standard HTTPS over-the-air bundle checks in
   preview/production builds with no user-identifying payload.
5. **BlackStory exhibit media origin (`https://media.blackstory.app`):** Public
   HTTPS streaming of pre-rendered patent reconstruction videos and exhibit plates.
6. **Third-party public image hosts (`expo-image`):** Direct HTTPS image fetches
   for already-public media (Wikimedia Commons, Open Library, Internet Archive).

## Privacy contact

Data controller: Gerald Dagher (individual). Questions or privacy requests:
`gerald@blackstory.app` (also published at `https://blackstory.app/privacy` and
`https://blackstory.app/support`).

#!/usr/bin/env bash
# Prod-like iOS simulator launch: embedded JS bundle (Release), no Metro.
#
# Production binaries never talk to a packager. Use this for local smoke QA that
# matches store/preview behavior. Hot reload still requires Path B (dev:mobile).
#
# Usage:
#   ./scripts/mobile-ios-release.sh              # ensure api-public + build/install/launch Release
#   ./scripts/mobile-ios-release.sh --verify-only  # api-public + Release binary present; no Metro
#   ./scripts/mobile-ios-release.sh --launch-only    # relaunch installed Release app (skip build)
#
# Env:
#   APP_VARIANT=development (default) — must match apps/mobile/.env.local
#   API_BASE_URL — baked at build time via app.config.ts / .env.local
set -euo pipefail

# CocoaPods reads paths through Ruby's unicode_normalize, which raises
# `Encoding::CompatibilityError` outright when the locale is not UTF-8 — and then crashes again
# inside its own error reporter, so the only visible symptom is a Ruby backtrace with no cause.
# A login shell usually sets this; an agent or CI shell often does not.
export LANG="${LANG:-en_US.UTF-8}"
export LC_ALL="${LC_ALL:-$LANG}"

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

MODE="release"
case "${1:-}" in
  --verify-only | --check) MODE="verify" ;;
  --launch-only) MODE="launch" ;;
  -h | --help)
    cat <<'EOF'
mobile-ios-release.sh — prod-like iOS (embedded bundle, no Metro)

  ./scripts/mobile-ios-release.sh            Build/install/launch Release on booted Simulator
  ./scripts/mobile-ios-release.sh --verify-only   Agent gate: api-public + Release app installed
  ./scripts/mobile-ios-release.sh --launch-only   Relaunch installed Release app only

Agents validating "mobile works like prod" must use --verify-only (or root pnpm mobile:ios:verify).
Do NOT use Metro /status or 127.0.0.1:8081 as the completion signal for this path.
EOF
    exit 0
    ;;
esac

IOS_BUNDLE_ID="app.blackstory.mobile.dev"
MOBILE_DIR="$ROOT/apps/mobile"
ENV_LOCAL="$MOBILE_DIR/.env.local"

load_mobile_env() {
  # Caller-provided APP_VARIANT / API_BASE_URL win over .env.local so preview/production
  # Release smokes can force identity and HTTPS API without editing the local env file.
  local requested="${APP_VARIANT:-}"
  local requested_api="${API_BASE_URL:-}"
  if [[ -f "$ENV_LOCAL" ]]; then
    set -a
    # shellcheck disable=SC1090
    source "$ENV_LOCAL"
    set +a
  fi
  if [[ -n "$requested" ]]; then
    export APP_VARIANT="$requested"
  else
    export APP_VARIANT="${APP_VARIANT:-development}"
  fi
  if [[ -n "$requested_api" ]]; then
    export API_BASE_URL="$requested_api"
  fi
  case "$APP_VARIANT" in
    preview) IOS_BUNDLE_ID="app.blackstory.mobile.preview" ;;
    production) IOS_BUNDLE_ID="app.blackstory.mobile" ;;
    *) IOS_BUNDLE_ID="app.blackstory.mobile.dev" ;;
  esac

  local prebuilt
  prebuilt="$(prebuilt_bundle_id)"
  if [[ -n "$prebuilt" && "$prebuilt" != "$IOS_BUNDLE_ID" ]]; then
    echo "mobile-ios-release: NOTE — ios/ was prebuilt for '${prebuilt}' but APP_VARIANT='${APP_VARIANT}' resolves to '${IOS_BUNDLE_ID}'; using the prebuilt bundle id (ios/ reflects the last 'expo prebuild', not .env.local)." >&2
    IOS_BUNDLE_ID="$prebuilt"
  fi
  if [[ "$IOS_BUNDLE_ID" == "app.blackstory.mobile" && -z "$requested_api" && "${API_BASE_URL:-}" == http://* ]]; then
    echo "mobile-ios-release: NOTE — production ios/ enforces ATS (no cleartext http://); overriding API_BASE_URL to https://api.blackstory.app for this Release build." >&2
    export API_BASE_URL="https://api.blackstory.app"
  fi
}

prebuilt_bundle_id() {
  # The native ios/ project's baked PRODUCT_BUNDLE_IDENTIFIER can drift from
  # .env.local's APP_VARIANT (e.g. prebuilt with preview, .env.local later
  # switched to development). Trust what was actually prebuilt over the env.
  local pbxproj
  pbxproj="$(find "$MOBILE_DIR/ios" -maxdepth 2 -name project.pbxproj 2>/dev/null | head -1)"
  [[ -n "$pbxproj" ]] || return 1
  grep -m1 'PRODUCT_BUNDLE_IDENTIFIER' "$pbxproj" | sed -E 's/.*= *"?([^";]+)"?;.*/\1/'
}

booted_simulator_udid() {
  xcrun simctl list devices booted -j 2>/dev/null | node --input-type=module -e "
    const payload = JSON.parse(fs.readFileSync(0, 'utf8'));
    for (const devices of Object.values(payload.devices ?? {})) {
      for (const device of devices) {
        if (device.state === 'Booted') process.stdout.write(device.udid);
      }
    }
  " 2>/dev/null || true
}

release_app_installed() {
  local udid
  udid="$(booted_simulator_udid)"
  if [[ -z "$udid" ]]; then
    echo "mobile-ios-release: no booted iOS Simulator" >&2
    return 1
  fi
  if xcrun simctl get_app_container booted "$IOS_BUNDLE_ID" data 2>/dev/null | grep -q .; then
    return 0
  fi
  echo "mobile-ios-release: ${IOS_BUNDLE_ID} not installed on booted Simulator" >&2
  return 1
}

launch_release_app() {
  local udid
  udid="$(booted_simulator_udid)"
  if [[ -z "$udid" ]]; then
    echo "mobile-ios-release: ERROR — boot an iOS Simulator first" >&2
    exit 1
  fi
  echo "mobile-ios-release: launching ${IOS_BUNDLE_ID} (embedded bundle; Metro not required)…"
  xcrun simctl terminate booted "$IOS_BUNDLE_ID" 2>/dev/null || true
  sleep 0.5
  xcrun simctl launch booted "$IOS_BUNDLE_ID"
}

case "$MODE" in
  verify)
    load_mobile_env
    echo "mobile-ios-release: verify-only (api-public + Release app; no Metro)…"
    "$ROOT/scripts/ensure-api-public.sh" --check
    release_app_installed
    echo "mobile-ios-release: verify ok — ${IOS_BUNDLE_ID} installed; Metro not required"
    exit 0
    ;;
  launch)
    load_mobile_env
    "$ROOT/scripts/ensure-api-public.sh" --check
    launch_release_app
    exit 0
    ;;
  release)
    load_mobile_env
    echo "mobile-ios-release: ensuring api-public (local data for ${API_BASE_URL:-http://127.0.0.1:8080})…"
    "$ROOT/scripts/ensure-api-public.sh"
    if [[ ! -d "$MOBILE_DIR/ios" ]]; then
      echo "mobile-ios-release: ios/ missing — run once: cd apps/mobile && npx expo prebuild --platform ios" >&2
      exit 1
    fi
    echo "mobile-ios-release: building Release (embedded JS bundle; no Metro)…"
    (
      cd "$MOBILE_DIR"
      npx expo run:ios --configuration Release --no-bundler
    )
    # `set -e` is not enough here. `expo run:ios` catches a failed `pod install`, prints a
    # warning, and exits 0 — so on 2026-09-07 this script printed "Release build installed"
    # three times while nothing had been built and the app on the simulator was days stale.
    # A build gate that reports success without an artifact is worse than no gate, so assert
    # the app is actually on the device before claiming anything.
    if ! xcrun simctl get_app_container booted "$IOS_BUNDLE_ID" app >/dev/null 2>&1; then
      echo "mobile-ios-release: build reported success but $IOS_BUNDLE_ID is NOT installed." >&2
      echo "mobile-ios-release: check the log above for a swallowed 'pod install' or xcodebuild failure." >&2
      exit 1
    fi
    # expo run:ios opens a dev-client deep link after install; Release uses the embedded
    # bundle on a direct launch. Relaunch cleanly so we never stick on a stale packager port.
    launch_release_app
    echo "mobile-ios-release: Release build installed — app uses embedded bundle (prod-like)"
    echo "mobile-ios-release: api-public → http://127.0.0.1:8080 (simulator)"
    echo "mobile-ios-release: Metro is NOT required. Rebuild after JS changes: pnpm mobile:ios:release"
    exit 0
    ;;
esac

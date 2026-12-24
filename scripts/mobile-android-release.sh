#!/usr/bin/env bash
# Prod-like Android emulator launch: embedded JS bundle (Release APK), no Metro.
#
# Production binaries never talk to a packager. Use this for local smoke QA that
# matches store/preview behavior. Hot reload still requires Path B (dev:mobile).
#
# Networking note:
#   The Android emulator reaches the host machine's localhost:8080 via
#   http://10.0.2.2:8080, or via `adb reverse tcp:8080 tcp:8080` so
#   API_BASE_URL=http://127.0.0.1:8080 works seamlessly inside the emulator.
#   This script runs `adb reverse tcp:8080 tcp:8080` automatically during launch
#   and verify.
#
# Usage:
#   ./scripts/mobile-android-release.sh                # ensure api-public + prebuild/build/install/launch Release
#   ./scripts/mobile-android-release.sh --verify-only  # api-public + emulator + Release package installed; no Metro
#   ./scripts/mobile-android-release.sh --launch-only  # relaunch installed Release package (skip build)
#
# Env:
#   APP_VARIANT=development (default) — must match apps/mobile/.env.local
#   API_BASE_URL — baked at build time via app.config.ts / .env.local
#   ANDROID_HOME — auto-detected from $HOME/Library/Android/sdk when unset
#   JAVA_HOME    — auto-detected from /opt/homebrew/opt/openjdk@17 when unset
set -euo pipefail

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
mobile-android-release.sh — prod-like Android (embedded bundle, no Metro)

  ./scripts/mobile-android-release.sh                Build/install/launch Release APK on running Emulator
  ./scripts/mobile-android-release.sh --verify-only  Agent gate: api-public + Emulator + Release package installed
  ./scripts/mobile-android-release.sh --launch-only  Relaunch installed Release package only

Networking:
  Android emulator reaches host localhost:8080 at http://10.0.2.2:8080, or at
  http://127.0.0.1:8080 when forwarded with `adb reverse tcp:8080 tcp:8080`.
  Launch and verify run `adb reverse tcp:8080 tcp:8080` automatically.

Agents validating "mobile works like prod" on Android must use --verify-only
(or root pnpm mobile:android:verify). Do NOT use Metro /status or 127.0.0.1:8081
as the completion signal for this path.
EOF
    exit 0
    ;;
  "") ;;
  *)
    echo "mobile-android-release: unknown argument '${1}' (try --help)" >&2
    exit 1
    ;;
esac

ANDROID_PACKAGE="app.blackstory.mobile.dev"
MOBILE_DIR="$ROOT/apps/mobile"
ENV_LOCAL="$MOBILE_DIR/.env.local"

configure_toolchain() {
  # Auto-detect Android SDK and Homebrew keg-only OpenJDK 17 (see docs/mobile/release/release-gates.md).
  if [[ -z "${ANDROID_HOME:-}" && -d "$HOME/Library/Android/sdk" ]]; then
    export ANDROID_HOME="$HOME/Library/Android/sdk"
  fi
  if [[ -n "${ANDROID_HOME:-}" ]]; then
    export ANDROID_SDK_ROOT="${ANDROID_SDK_ROOT:-$ANDROID_HOME}"
    if [[ -d "$ANDROID_HOME/platform-tools" ]]; then
      case ":$PATH:" in
        *":$ANDROID_HOME/platform-tools:"*) ;;
        *) export PATH="$ANDROID_HOME/platform-tools:$PATH" ;;
      esac
    fi
    if [[ -d "$ANDROID_HOME/emulator" ]]; then
      case ":$PATH:" in
        *":$ANDROID_HOME/emulator:"*) ;;
        *) export PATH="$ANDROID_HOME/emulator:$PATH" ;;
      esac
    fi
  fi

  if [[ -z "${JAVA_HOME:-}" && -d "/opt/homebrew/opt/openjdk@17" ]]; then
    export JAVA_HOME="/opt/homebrew/opt/openjdk@17"
  fi
  if [[ -n "${JAVA_HOME:-}" && -d "$JAVA_HOME/bin" ]]; then
    case ":$PATH:" in
      *":$JAVA_HOME/bin:"*) ;;
      *) export PATH="$JAVA_HOME/bin:$PATH" ;;
    esac
  fi

  if ! command -v adb >/dev/null 2>&1; then
    echo "mobile-android-release: ERROR — 'adb' not found. Set ANDROID_HOME (default \$HOME/Library/Android/sdk)." >&2
    exit 1
  fi
}

prebuilt_application_id() {
  local gradle_file="$MOBILE_DIR/android/app/build.gradle"
  [[ -f "$gradle_file" ]] || return 1
  grep -m1 -E '^[[:space:]]*applicationId[[:space:]]+' "$gradle_file" \
    | sed -E "s/.*applicationId[[:space:]]+['\"]([^'\"]+)['\"].*/\1/" || true
}

load_mobile_env() {
  # Caller-provided APP_VARIANT wins over .env.local so preview/production
  # Release smokes can force identity without editing the local env file.
  local requested="${APP_VARIANT:-}"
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
  case "$APP_VARIANT" in
    preview) ANDROID_PACKAGE="app.blackstory.mobile.preview" ;;
    production) ANDROID_PACKAGE="app.blackstory.mobile" ;;
    *) ANDROID_PACKAGE="app.blackstory.mobile.dev" ;;
  esac

  local prebuilt
  prebuilt="$(prebuilt_application_id || true)"
  if [[ -n "$prebuilt" && "$prebuilt" != "$ANDROID_PACKAGE" ]]; then
    echo "mobile-android-release: NOTE — android/ was prebuilt for '${prebuilt}' but APP_VARIANT='${APP_VARIANT}' resolves to '${ANDROID_PACKAGE}'; using the prebuilt applicationId (android/ reflects the last 'expo prebuild', not .env.local)." >&2
    ANDROID_PACKAGE="$prebuilt"
  fi
}

running_emulator_serial() {
  adb devices 2>/dev/null | awk '$1 ~ /^emulator-/ && $2 == "device" { print $1; exit }'
}

require_running_emulator() {
  local serial
  serial="$(running_emulator_serial)"
  if [[ -z "$serial" ]]; then
    echo "mobile-android-release: ERROR — no running Android Emulator found (start an AVD first)" >&2
    exit 1
  fi
  printf '%s' "$serial"
}

setup_adb_reverse() {
  local serial="$1"
  # Forward emulator loopback :8080 to host :8080 so API_BASE_URL=http://127.0.0.1:8080 works
  # alongside the emulator host alias http://10.0.2.2:8080.
  adb -s "$serial" reverse tcp:8080 tcp:8080 >/dev/null
}

release_package_installed() {
  local serial="$1"
  if adb -s "$serial" shell pm list packages "$ANDROID_PACKAGE" 2>/dev/null \
    | tr -d '\r' \
    | grep -Fxq "package:${ANDROID_PACKAGE}"; then
    return 0
  fi
  echo "mobile-android-release: ${ANDROID_PACKAGE} not installed on emulator ${serial}" >&2
  return 1
}

launch_release_app() {
  local serial="$1"
  setup_adb_reverse "$serial"
  echo "mobile-android-release: launching ${ANDROID_PACKAGE} on ${serial} (embedded bundle; Metro not required)…"
  adb -s "$serial" shell am force-stop "$ANDROID_PACKAGE" >/dev/null 2>&1 || true
  sleep 0.5
  adb -s "$serial" shell monkey -p "$ANDROID_PACKAGE" -c android.intent.category.LAUNCHER 1 >/dev/null
}

case "$MODE" in
  verify)
    configure_toolchain
    load_mobile_env
    echo "mobile-android-release: verify-only (api-public + Emulator + Release package; no Metro)…"
    "$ROOT/scripts/ensure-api-public.sh" --check
    SERIAL="$(require_running_emulator)"
    setup_adb_reverse "$SERIAL"
    release_package_installed "$SERIAL"
    echo "mobile-android-release: verify ok — ${ANDROID_PACKAGE} installed on ${SERIAL} (tcp:8080 reversed); Metro not required"
    exit 0
    ;;
  launch)
    configure_toolchain
    load_mobile_env
    "$ROOT/scripts/ensure-api-public.sh" --check
    SERIAL="$(require_running_emulator)"
    release_package_installed "$SERIAL"
    launch_release_app "$SERIAL"
    exit 0
    ;;
  release)
    configure_toolchain
    load_mobile_env
    echo "mobile-android-release: ensuring api-public (local data for ${API_BASE_URL:-http://127.0.0.1:8080})…"
    "$ROOT/scripts/ensure-api-public.sh"
    SERIAL="$(require_running_emulator)"

    if [[ ! -d "$MOBILE_DIR/android" ]]; then
      echo "mobile-android-release: android/ missing — running expo prebuild --platform android…"
      (
        cd "$MOBILE_DIR"
        npx expo prebuild --platform android
      )
      # Refresh package id after prebuild in case android/ now defines it.
      load_mobile_env
    fi

    echo "mobile-android-release: building Release APK (embedded JS bundle; no Metro)…"
    (
      cd "$MOBILE_DIR/android"
      ./gradlew assembleRelease -Dorg.gradle.jvmargs="-Xmx4096m -XX:MaxMetaspaceSize=1024m"
    )

    APK_PATH="$MOBILE_DIR/android/app/build/outputs/apk/release/app-release.apk"
    if [[ ! -f "$APK_PATH" ]]; then
      echo "mobile-android-release: ERROR — expected Release APK not found at ${APK_PATH}" >&2
      exit 1
    fi

    echo "mobile-android-release: installing ${APK_PATH} onto ${SERIAL}…"
    adb -s "$SERIAL" install -r "$APK_PATH"

    if ! release_package_installed "$SERIAL"; then
      echo "mobile-android-release: ERROR — install reported success but ${ANDROID_PACKAGE} is NOT present on ${SERIAL}." >&2
      exit 1
    fi

    launch_release_app "$SERIAL"
    echo "mobile-android-release: Release APK installed — app uses embedded bundle (prod-like)"
    echo "mobile-android-release: api-public → http://127.0.0.1:8080 via adb reverse (or http://10.0.2.2:8080 on emulator)"
    echo "mobile-android-release: Metro is NOT required. Rebuild after JS changes: pnpm mobile:android:release"
    exit 0
    ;;
esac

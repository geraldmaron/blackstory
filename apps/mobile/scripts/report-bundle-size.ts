#!/usr/bin/env node
/**
 * Mobile bundle & export payload size measurement and regression gate.
 *
 * Runs `expo export` for a platform into a throwaway temp directory, measures
 * the resulting Metro/Hermes JS bundle plus the total exported asset payload
 * (fonts, icons, media, images — everything `expo export` writes for that
 * platform), compares against `bundle-size-baseline.json`, and fails fast if
 * either JS bundle or total export size grows beyond the configured budget.
 *
 * Usage:
 *   npm run bundle-size                                        # measure & check iOS against baseline
 *   npm run bundle-size -- --platform android --check          # strict CI check for Android
 *   npm run bundle-size -- --record                            # measure iOS and refresh baseline
 *   npm run bundle-size -- --platform android --record         # measure Android and refresh baseline
 *   npm run bundle-size -- --report-only                       # measure and print deltas without failing
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

type Platform = 'ios' | 'android';

const MOBILE_ROOT = join(__dirname, '..');
const BASELINE_PATH = join(__dirname, 'bundle-size-baseline.json');
const DEFAULT_MAX_JS_GROWTH_PCT = 10;
const DEFAULT_MAX_TOTAL_GROWTH_PCT = 10;

interface BundleSizeMeasurement {
  readonly platform: Platform;
  readonly measuredAt: string;
  readonly expoSdk: string;
  readonly jsBundleBytes: number;
  readonly totalExportBytes: number;
  readonly assetCount: number;
}

interface ExportAssetMeta {
  readonly path: string;
  readonly ext?: string;
}

interface ExpoExportMetadata {
  readonly fileMetadata: Record<Platform, { bundle: string; assets: readonly ExportAssetMeta[] }>;
}

interface MeasurementReport {
  readonly measurement: BundleSizeMeasurement;
  readonly assetsBytes: number;
  readonly fontAssetCount: number;
  readonly fontBytes: number;
}

function dirSizeBytes(dir: string): number {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    total += entry.isDirectory() ? dirSizeBytes(full) : statSync(full).size;
  }
  return total;
}

function readExpoSdkVersion(): string {
  const pkg = JSON.parse(readFileSync(join(MOBILE_ROOT, 'package.json'), 'utf8')) as {
    dependencies: Record<string, string>;
  };
  return pkg.dependencies.expo ?? 'unknown';
}

function measure(platform: Platform): MeasurementReport {
  const outDir = mkdtempSync(join(tmpdir(), `mobile-bundle-size-${platform}-`));
  try {
    execFileSync('npx', ['expo', 'export', '--platform', platform, '--output-dir', outDir], {
      cwd: MOBILE_ROOT,
      stdio: 'inherit',
    });

    const metadata = JSON.parse(
      readFileSync(join(outDir, 'metadata.json'), 'utf8'),
    ) as ExpoExportMetadata;
    const platformMeta = metadata.fileMetadata[platform];
    if (!platformMeta) {
      throw new Error(`\`expo export\` metadata.json has no entry for platform "${platform}"`);
    }

    const jsBundleBytes = statSync(join(outDir, platformMeta.bundle)).size;
    const totalExportBytes = dirSizeBytes(outDir);
    let fontAssetCount = 0;
    let fontBytes = 0;
    for (const asset of platformMeta.assets) {
      if (asset.ext === 'ttf' || asset.ext === 'otf') {
        fontAssetCount += 1;
        fontBytes += statSync(join(outDir, asset.path)).size;
      }
    }

    return {
      measurement: {
        platform,
        measuredAt: new Date().toISOString(),
        expoSdk: readExpoSdkVersion(),
        jsBundleBytes,
        totalExportBytes,
        assetCount: platformMeta.assets.length,
      },
      assetsBytes: totalExportBytes - jsBundleBytes,
      fontAssetCount,
      fontBytes,
    };
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}

function formatBytes(bytes: number): string {
  return `${bytes.toLocaleString('en-US')} bytes (${(bytes / (1024 * 1024)).toFixed(2)} MiB)`;
}

function formatDelta(
  current: number,
  baseline: number,
): { deltaBytes: number; deltaPct: number; label: string } {
  const deltaBytes = current - baseline;
  const deltaPct = baseline > 0 ? (deltaBytes / baseline) * 100 : 0;
  const sign = deltaBytes >= 0 ? '+' : '';
  return {
    deltaBytes,
    deltaPct,
    label: `${sign}${deltaBytes.toLocaleString('en-US')} bytes (${sign}${deltaPct.toFixed(2)}%)`,
  };
}

function readNumberFlag(args: readonly string[], flag: string, fallback: number): number {
  const index = args.indexOf(flag);
  if (index < 0) return fallback;
  const raw = args[index + 1];
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    console.error(`Invalid value for ${flag}: "${raw ?? ''}" (expected non-negative number).`);
    process.exit(1);
  }
  return parsed;
}

function readBaselineFile(): Partial<Record<Platform, BundleSizeMeasurement>> {
  if (!existsSync(BASELINE_PATH)) {
    return {};
  }
  return JSON.parse(readFileSync(BASELINE_PATH, 'utf8')) as Partial<
    Record<Platform, BundleSizeMeasurement>
  >;
}

function main(): void {
  const args = process.argv.slice(2);
  const record = args.includes('--record');
  const strictCheck = args.includes('--check');
  const reportOnly = args.includes('--report-only');
  const maxJsGrowthPct = readNumberFlag(args, '--max-js-growth-pct', DEFAULT_MAX_JS_GROWTH_PCT);
  const maxTotalGrowthPct = readNumberFlag(
    args,
    '--max-total-growth-pct',
    DEFAULT_MAX_TOTAL_GROWTH_PCT,
  );
  const platformFlagIndex = args.indexOf('--platform');
  const requestedPlatform = platformFlagIndex >= 0 ? args[platformFlagIndex + 1] : 'ios';

  if (requestedPlatform !== 'ios' && requestedPlatform !== 'android') {
    console.error(`Unknown --platform "${requestedPlatform}" — expected "ios" or "android".`);
    process.exit(1);
  }
  const platform: Platform = requestedPlatform;

  console.log(`Measuring ${platform} bundle size via \`expo export\` (this shells out to Metro)…`);
  const { measurement: result, assetsBytes, fontAssetCount, fontBytes } = measure(platform);

  const existingBaseline = readBaselineFile()[platform];

  console.log('');
  console.log(`Platform:              ${result.platform}`);
  console.log(`Expo SDK:              ${result.expoSdk}`);
  console.log(`JS bundle (Hermes):    ${formatBytes(result.jsBundleBytes)}`);
  console.log(`Assets + metadata:     ${formatBytes(assetsBytes)}`);
  console.log(`Bundled fonts (TTF):   ${fontAssetCount} files, ${formatBytes(fontBytes)}`);
  console.log(
    `Total export payload:  ${formatBytes(result.totalExportBytes)} (bundle + every bundled asset/font for this platform)`,
  );
  console.log(`Asset count:           ${result.assetCount}`);

  if (existingBaseline) {
    const jsDelta = formatDelta(result.jsBundleBytes, existingBaseline.jsBundleBytes);
    const totalDelta = formatDelta(result.totalExportBytes, existingBaseline.totalExportBytes);
    const assetDelta = result.assetCount - existingBaseline.assetCount;
    console.log('');
    console.log(`Recorded baseline (${existingBaseline.measuredAt}):`);
    console.log(
      `  JS bundle:     ${formatBytes(existingBaseline.jsBundleBytes)} -> delta ${jsDelta.label}`,
    );
    console.log(
      `  Total export:  ${formatBytes(existingBaseline.totalExportBytes)} -> delta ${totalDelta.label}`,
    );
    console.log(
      `  Asset count:   ${existingBaseline.assetCount} -> delta ${assetDelta >= 0 ? '+' : ''}${assetDelta}`,
    );

    if (!record && !reportOnly) {
      const failures: string[] = [];
      if (jsDelta.deltaPct > maxJsGrowthPct) {
        failures.push(
          `JS bundle grew by ${jsDelta.deltaPct.toFixed(2)}% (limit +${maxJsGrowthPct}%): ${formatBytes(result.jsBundleBytes)} vs baseline ${formatBytes(existingBaseline.jsBundleBytes)}`,
        );
      }
      if (totalDelta.deltaPct > maxTotalGrowthPct) {
        failures.push(
          `Total export payload grew by ${totalDelta.deltaPct.toFixed(2)}% (limit +${maxTotalGrowthPct}%): ${formatBytes(result.totalExportBytes)} vs baseline ${formatBytes(existingBaseline.totalExportBytes)}`,
        );
      }
      if (failures.length > 0) {
        console.error('');
        console.error(`Bundle size regression detected for ${platform}:`);
        for (const failure of failures) {
          console.error(`  - ${failure}`);
        }
        console.error(
          `Check for barrel imports (@expo-google-fonts/*, @expo/vector-icons) or uncompressed media, or refresh the baseline intentionally with: npm run bundle-size -- --platform ${platform} --record`,
        );
        process.exit(1);
      }
      console.log('');
      console.log(
        `Bundle size check passed for ${platform} (within +${maxJsGrowthPct}% JS / +${maxTotalGrowthPct}% total budget).`,
      );
    }
  } else if (strictCheck && !record) {
    console.error('');
    console.error(
      `No recorded bundle-size baseline for "${platform}" in ${BASELINE_PATH}. Run: npm run bundle-size -- --platform ${platform} --record`,
    );
    process.exit(1);
  }

  if (record) {
    const baseline = readBaselineFile();
    baseline[platform] = result;
    writeFileSync(BASELINE_PATH, `${JSON.stringify(baseline, null, 2)}\n`);
    console.log('');
    console.log(`Recorded new baseline to ${BASELINE_PATH}`);
  }
}

main();

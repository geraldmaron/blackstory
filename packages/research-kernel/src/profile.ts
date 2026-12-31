import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import blackHistoryProfileValue from '../profiles/black-history.v1.json' with { type: 'json' };
import { assertContract, type ModelPolicy, type ResearchProfile } from './contracts.js';

const PROFILES_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../profiles');

const parsedBlackHistoryProfile = assertContract('ResearchProfile', blackHistoryProfileValue);

export const blackHistoryProfile: ResearchProfile = Object.freeze(
  structuredClone(parsedBlackHistoryProfile),
);

/**
 * Load and validate a ResearchProfile by built-in id (e.g. "black-history",
 * "women-science-brazil") or by filesystem path to a JSON file.
 */
export function loadResearchProfile(idOrPath: string): ResearchProfile {
  const trimmed = idOrPath.trim();
  if (!trimmed) throw new Error('Research profile id or path is required');
  if (trimmed === 'black-history') return blackHistoryProfile;
  const candidatePath =
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(trimmed) && !existsSync(trimmed)
      ? join(PROFILES_DIR, `${trimmed}.v1.json`)
      : resolve(trimmed);
  if (!existsSync(candidatePath)) {
    throw new Error(`Research profile not found: ${trimmed} (${candidatePath})`);
  }
  const raw = JSON.parse(readFileSync(candidatePath, 'utf8')) as unknown;
  const parsed = assertContract('ResearchProfile', raw);
  return Object.freeze(structuredClone(parsed));
}

/** Check whether a URL host is permitted by a profile's standing capture host policy. */
export function isHostAllowedByProfile(url: string, profile: ResearchProfile): boolean {
  const policy = profile.standingCaptureHosts;
  if (!policy) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
  const host = parsed.hostname.toLowerCase();
  const matches = (domain: string): boolean => {
    const normalized = domain.toLowerCase().replace(/^\./u, '');
    return host === normalized || host.endsWith(`.${normalized}`);
  };
  if (policy.denyDomains?.some(matches)) return false;
  return policy.allowDomains.some(matches);
}

export function modelPolicyFor(profile: ResearchProfile, mode: ModelPolicy['mode']): ModelPolicy {
  const policy = profile.modelPolicies.find((candidate) => candidate.mode === mode);
  if (policy === undefined) throw new Error(`No model policy is registered for mode ${mode}`);
  return policy;
}

export function assertModelAdmitted(
  profile: ResearchProfile,
  mode: ModelPolicy['mode'],
  modelId: string,
  benchmarkPassed: boolean,
): ModelPolicy {
  const policy = modelPolicyFor(profile, mode);
  if (!policy.modelIds.includes(modelId)) {
    throw new Error(`Model ${modelId} is not admitted for ${mode}`);
  }
  if (policy.requiresBenchmark && !benchmarkPassed) {
    throw new Error(`Model ${modelId} has no passing benchmark for ${mode}`);
  }
  return policy;
}

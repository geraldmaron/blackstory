#!/usr/bin/env node
/**
 * Boundary gate for `@repo/mcp-public` (Public MCP Unlock Criterion #6):
 * - Runtime source files under `src/` (excluding `*.test.ts`) must never import Node built-ins,
 *   `@repo/operator-mcp`, `@repo/ops-data`, `@repo/data-access`, `@repo/domain`, `pg`, Supabase,
 *   or `apps/web` modules.
 * - Runtime dependencies are strictly limited to `@repo/public-contracts`.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');
const MANIFEST = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

const FORBIDDEN_SPECIFIERS = [
  /^node:/,
  /^@repo\/operator-mcp/,
  /^@repo\/ops-data/,
  /^@repo\/data-access/,
  /^@repo\/domain/,
  /^@repo\/security/,
  /^pg(?:\/|$)/,
  /^@supabase\//,
  /apps\/web/,
];

const IMPORT_RE =
  /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

const errors = [];

for (const dep of Object.keys(MANIFEST.dependencies ?? {})) {
  if (dep !== '@repo/public-contracts') {
    errors.push(`unexpected runtime dependency "${dep}" (only @repo/public-contracts allowed)`);
  }
}

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')) out.push(full);
  }
  return out;
}

const files = walk(SRC);
for (const file of files) {
  const source = readFileSync(file, 'utf8');
  for (const match of source.matchAll(IMPORT_RE)) {
    const spec = match[1] ?? match[2] ?? match[3];
    if (!spec) continue;
    if (FORBIDDEN_SPECIFIERS.some((pattern) => pattern.test(spec))) {
      errors.push(`${file}: forbidden runtime import "${spec}"`);
    }
  }
}

if (errors.length > 0) {
  console.error('[mcp-public check-boundary] FAILED:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(`[mcp-public check-boundary] PASSED — ${files.length} runtime file(s) scanned.`);

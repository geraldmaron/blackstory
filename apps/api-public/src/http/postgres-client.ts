/**
 * Server-only lazy Postgres pool for public structured-data reads (`published.*`).
 * Uses `DATABASE_URL` or `APP_DATABASE_URL`; never accepts `NEXT_PUBLIC_*` credentials.
 * Mirrors `apps/web/src/lib/public-data/postgres-client.ts` so api-public and web share one
 * connection contract without cross-app imports.
 */
import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';

let pool: pg.Pool | undefined;

const FORBIDDEN_BROWSER_KEYS = ['NEXT_PUBLIC_DATABASE_URL', 'NEXT_PUBLIC_POSTGRES_URL'] as const;

export function assertNoBrowserDatabaseCredentials(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): void {
  for (const key of FORBIDDEN_BROWSER_KEYS) {
    if (environment[key]) {
      throw new Error(`${key} must never be set; database credentials cannot be public`);
    }
  }
}

export function resolvePostgresConnectionString(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): string | undefined {
  assertNoBrowserDatabaseCredentials(environment);
  const url = environment.DATABASE_URL?.trim() || environment.APP_DATABASE_URL?.trim();
  return url || undefined;
}

function wantsManagedSsl(
  connectionString: string,
  environment: Readonly<Record<string, string | undefined>>,
): boolean {
  return (
    environment.DATABASE_SSL === '1' ||
    environment.DATABASE_SSL === 'true' ||
    /supabase\.(co|com)/i.test(connectionString)
  );
}

export function normalizePgConnectionString(
  connectionString: string,
  environment: Readonly<Record<string, string | undefined>> = process.env,
): {
  readonly connectionString: string;
  readonly ssl?: { readonly rejectUnauthorized: false };
} {
  if (!wantsManagedSsl(connectionString, environment)) {
    return { connectionString };
  }

  let normalized = connectionString;
  try {
    const url = new URL(connectionString);
    url.searchParams.delete('sslmode');
    url.searchParams.set('uselibpqcompat', 'true');
    url.searchParams.set('sslmode', 'require');
    normalized = url.toString();
  } catch {
    normalized = connectionString.replace(/([?&])sslmode=[^&]*/g, '$1').replace(/[?&]$/, '');
    const join = normalized.includes('?') ? '&' : '?';
    normalized = `${normalized}${join}uselibpqcompat=true&sslmode=require`;
  }

  return {
    connectionString: normalized,
    ssl: { rejectUnauthorized: false },
  };
}

const POSTGRES_TIMEOUT_DEFAULTS = {
  connectionTimeoutMillis: 5_000,
  statementTimeoutMillis: 10_000,
  queryTimeoutMillis: 12_000,
  idleTimeoutMillis: 5_000,
  max: 4,
} as const;

function readPositiveInteger(raw: string | undefined, fallback: number): number {
  const value = raw?.trim() ? Number(raw) : Number.NaN;
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

export function resolvePostgresPoolSettings(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): {
  readonly max: number;
  readonly connectionTimeoutMillis: number;
  readonly idleTimeoutMillis: number;
  readonly query_timeout: number;
  readonly statement_timeout: number;
} {
  const statementTimeout = readPositiveInteger(
    environment.DATABASE_STATEMENT_TIMEOUT_MS,
    POSTGRES_TIMEOUT_DEFAULTS.statementTimeoutMillis,
  );
  return {
    max: readPositiveInteger(environment.DATABASE_POOL_MAX, POSTGRES_TIMEOUT_DEFAULTS.max),
    connectionTimeoutMillis: readPositiveInteger(
      environment.DATABASE_CONNECT_TIMEOUT_MS,
      POSTGRES_TIMEOUT_DEFAULTS.connectionTimeoutMillis,
    ),
    idleTimeoutMillis: readPositiveInteger(
      environment.DATABASE_IDLE_TIMEOUT_MS,
      POSTGRES_TIMEOUT_DEFAULTS.idleTimeoutMillis,
    ),
    statement_timeout: statementTimeout,
    query_timeout: Math.max(
      statementTimeout + 2_000,
      readPositiveInteger(
        environment.DATABASE_QUERY_TIMEOUT_MS,
        POSTGRES_TIMEOUT_DEFAULTS.queryTimeoutMillis,
      ),
    ),
  };
}

/**
 * Supavisor transaction mode (port 6543) shares one backend across clients and rejects startup
 * `statement_timeout` options; query_timeout stays active client-side.
 */
const TRANSACTION_POOLER_DEFAULT_MAX = 5;

export function publicPoolSettings(
  connectionString: string,
  environment: Readonly<Record<string, string | undefined>> = process.env,
): Partial<ReturnType<typeof resolvePostgresPoolSettings>> & {
  readonly allowExitOnIdle?: boolean;
} {
  const settings = resolvePostgresPoolSettings(environment);
  let port = '';
  try {
    port = new URL(connectionString).port;
  } catch {
    // Unparseable URL fails at connect with the real error; keep session-mode settings.
  }
  if (port !== '6543') return { ...settings, allowExitOnIdle: true };
  const { statement_timeout: _startupOptionOnly, ...transactionSafe } = settings;
  const max = environment.DATABASE_POOL_MAX?.trim()
    ? transactionSafe.max
    : TRANSACTION_POOLER_DEFAULT_MAX;
  return { ...transactionSafe, max, allowExitOnIdle: true };
}

export function getPostgresPool(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): pg.Pool {
  const connectionString = resolvePostgresConnectionString(environment);
  if (!connectionString) {
    throw new Error('DATABASE_URL or APP_DATABASE_URL is required for postgres public reads');
  }
  if (!pool) {
    const conn = normalizePgConnectionString(connectionString, environment);
    pool = new pg.Pool({
      connectionString: conn.connectionString,
      ...publicPoolSettings(connectionString, environment),
      ...(conn.ssl ? { ssl: conn.ssl } : {}),
    });
    attachDatabasePool(pool);
    pool.on('error', (error) => {
      console.error('postgres pool client error', error);
    });
  }
  return pool;
}

export async function queryPostgres<T extends pg.QueryResultRow = pg.QueryResultRow>(
  sql: string,
  params: readonly unknown[] = [],
  environment: Readonly<Record<string, string | undefined>> = process.env,
): Promise<readonly T[]> {
  const result = await getPostgresPool(environment).query<T>(sql, [...params]);
  return result.rows;
}

/** Test seam: tear down the module pool between cases. */
export async function __resetPostgresPoolForTests(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

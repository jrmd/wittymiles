import pg from 'pg';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

const { Pool } = pg;

export type Database = NodePgDatabase<typeof schema>;

const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '::1', '[::1]', '0.0.0.0']);

function getConnectionString(): string | null {
  const value = process.env.DATABASE_URL?.trim();
  return value && value.length > 0 ? value : null;
}

export function createSslConfig(connectionString: string): boolean | { rejectUnauthorized: boolean } {
  try {
    const parsed = new URL(connectionString);
    const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();

    if (sslMode === 'disable') {
      return false;
    }

    if (sslMode === 'require' || sslMode === 'verify-ca' || sslMode === 'verify-full') {
      return { rejectUnauthorized: true };
    }

    const hostname = parsed.hostname.toLowerCase();
    if (LOCAL_HOSTNAMES.has(hostname)) {
      return false;
    }

    if (hostname.endsWith('.neon.tech') || hostname.length > 0) {
      return { rejectUnauthorized: true };
    }

    return false;
  } catch {
    return false;
  }
}

export function isDatabaseConfigured(): boolean {
  return getConnectionString() !== null;
}

let activeConnectionString: string | null = null;
let poolInstance: pg.Pool | null = null;
let dbInstance: Database | null = null;

function buildPool(connectionString: string): pg.Pool {
  const instance = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: createSslConfig(connectionString),
  });

  // Prevent unhandled errors when idle Neon connections close during scale-to-zero.
  instance.on('error', () => {
    // Callers observe connection failures on query execution.
  });

  return instance;
}

export function getPool(): pg.Pool | null {
  const connectionString = getConnectionString();
  if (!connectionString) {
    return null;
  }

  if (!poolInstance || activeConnectionString !== connectionString) {
    poolInstance = buildPool(connectionString);
    dbInstance = drizzle(poolInstance, { schema });
    activeConnectionString = connectionString;
  }

  return poolInstance;
}

export const pool: pg.Pool | null = getPool();

export function getDb(): Database | null {
  const currentPool = getPool();
  if (!currentPool) {
    return null;
  }

  if (!dbInstance) {
    dbInstance = drizzle(currentPool, { schema });
  }

  return dbInstance;
}

function requireDb(): Database {
  const instance = getDb();
  if (!instance) {
    throw new Error('DATABASE_URL is not configured');
  }
  return instance;
}

/**
 * Lazy Drizzle database client that avoids throwing at module import time when
 * DATABASE_URL is absent (for example during unit tests that only import app).
 */
export const db: Database = new Proxy({} as Database, {
  get(_target, prop) {
    if (prop === 'then' || prop === Symbol.toStringTag || prop === Symbol.iterator) {
      return undefined;
    }
    const instance = requireDb();
    const value = Reflect.get(instance, prop, instance) as unknown;
    return typeof value === 'function' ? value.bind(instance) : value;
  },
  has(_target, prop) {
    const instance = getDb();
    return instance ? Reflect.has(instance, prop) : false;
  },
});

export async function pingDatabase(): Promise<boolean> {
  const currentPool = getPool();
  if (!currentPool) {
    return false;
  }

  try {
    await currentPool.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export { schema };
export {
  activitySpruces,
  spruceProfiles,
  stravaConnections,
  trialRedemptions,
  users,
  webhookEvents,
} from './schema';
export type {
  ActivitySpruce,
  NewActivitySpruce,
  NewSpruceProfile,
  NewStravaConnection,
  NewTrialRedemption,
  NewUser,
  NewWebhookEvent,
  SpruceProfile,
  StravaConnection,
  TrialRedemption,
  User,
  WebhookEvent,
} from './schema';

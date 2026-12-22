import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createSslConfig } from './index';

const { Client } = pg;

const EXPECTED_TABLES = [
  'users',
  'strava_connections',
  'spruce_profiles',
  'activity_spruces',
  'webhook_events',
  'trial_redemptions',
] as const;

const currentDir = dirname(fileURLToPath(import.meta.url));

function parseEnvValue(filePath: string, key: string): string | null {
  if (!existsSync(filePath)) {
    return null;
  }

  const contents = readFileSync(filePath, 'utf8');
  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    const equalsIndex = line.indexOf('=');
    if (equalsIndex === -1) {
      continue;
    }

    const envKey = line.slice(0, equalsIndex).trim();
    if (envKey !== key) {
      continue;
    }

    let envValue = line.slice(equalsIndex + 1).trim();
    if (
      (envValue.startsWith('"') && envValue.endsWith('"')) ||
      (envValue.startsWith("'") && envValue.endsWith("'"))
    ) {
      envValue = envValue.slice(1, -1);
    }

    return envValue.length > 0 ? envValue : null;
  }

  return null;
}

function loadDatabaseUrl(): string | null {
  const direct = process.env.DATABASE_URL?.trim();
  if (direct) {
    return direct;
  }

  const candidates = [
    resolve(currentDir, '../../../../.env.local'),
    resolve(currentDir, '../../../../.env'),
    resolve(process.cwd(), '../../.env.local'),
    resolve(process.cwd(), '../../.env'),
    resolve(process.cwd(), '.env.local'),
    resolve(process.cwd(), '.env'),
  ];

  for (const candidate of candidates) {
    const value = parseEnvValue(candidate, 'DATABASE_URL');
    if (value) {
      return value;
    }
  }

  return null;
}

async function runMigration(): Promise<void> {
  const connectionString = loadDatabaseUrl();
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set in environment or fallback .env file.');
  }

  const drizzleDir = resolve(currentDir, '../../drizzle');
  if (!existsSync(drizzleDir)) {
    throw new Error(`Migrations directory not found at ${drizzleDir}`);
  }

  const migrationFiles = readdirSync(drizzleDir)
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  if (migrationFiles.length === 0) {
    throw new Error(`No .sql migration files found in ${drizzleDir}`);
  }

  const client = new Client({
    connectionString,
    ssl: createSslConfig(connectionString),
  });

  try {
    await client.connect();
    for (const file of migrationFiles) {
      const migrationPath = resolve(drizzleDir, file);
      const migrationSql = readFileSync(migrationPath, 'utf8');
      await client.query(migrationSql);
      console.log(`Applied migration ${file}`);
    }

    const verification = await client.query<{ table_name: string }>(
      `
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name = ANY($1::text[])
        ORDER BY table_name ASC
      `,
      [EXPECTED_TABLES],
    );

    const foundTables = new Set(verification.rows.map((row) => row.table_name));
    const missingTables = EXPECTED_TABLES.filter((name) => !foundTables.has(name));

    if (missingTables.length > 0) {
      throw new Error(`Migration verification failed; missing tables: ${missingTables.join(', ')}`);
    }

    console.log(
      `Migrations applied (${migrationFiles.join(', ')}). Verified tables: ${EXPECTED_TABLES.join(', ')}`,
    );
  } finally {
    await client.end().catch(() => {
      // Ignore close errors after primary execution completes.
    });
  }
}

runMigration()
  .then(() => {
    process.exit(0);
  })
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Unknown migration error';
    console.error(`Database migration failed: ${message}`);
    process.exit(1);
  });

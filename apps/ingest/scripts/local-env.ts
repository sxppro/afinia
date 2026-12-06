/**
 * Loads apps/ingest/.env.local if present, overriding variables that are
 * already set.
 *
 * Note: drizzle-kit auto-loads apps/ingest/.env and process.loadEnvFile
 * does not override values already set
 */
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { parseEnv } from 'util';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]'];

const envFile = join(__dirname, '..', '.env.local');
if (existsSync(envFile)) {
  Object.assign(process.env, parseEnv(readFileSync(envFile, 'utf8')));
}

/**
 * Returns DATABASE_URL, throwing if it is unset or not a local database
 */
export const getLocalDbUrl = ({ message = '' }: { message: string }) => {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Add it to apps/ingest/.env.local, e.g. DATABASE_URL=postgresql://postgres:example@localhost:5432/afinia'
    );
  }

  const { hostname } = new URL(url);
  if (!LOCAL_HOSTS.includes(hostname)) {
    throw new Error(
      `This is intended for a local database, got host "${hostname}".${message ? ` ${message}` : ''}`
    );
  }

  return url;
};

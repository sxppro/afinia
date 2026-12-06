/**
 * Local development Drizzle config
 *
 * The default `drizzle.config.ts` reads the database URL from SST
 * (`Resource.DATABASE_URL`), which requires AWS credentials. This config reads
 * `DATABASE_URL` from the environment so schema can be applied to a local
 * Postgres without SST, e.g.:
 *   DATABASE_URL=postgres://... drizzle-kit push --config=drizzle.local.config.ts
 */
import { defineConfig } from 'drizzle-kit';

const url = process.env.DATABASE_URL ?? '';

const { hostname } = new URL(url);
// Check if local db connection string
if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(hostname)) {
  throw new Error(
    `Error: drizzle.local.config.ts only targets a local database, got host "${hostname}"`
  );
}

export default defineConfig({
  dialect: 'postgresql',
  schema: [
    '../../packages/common/db/schema/afinia.ts',
    '../../packages/common/db/schema/auth.ts',
  ],
  out: './drizzle',
  schemaFilter: ['public', 'afinia'],
  dbCredentials: { url },
});

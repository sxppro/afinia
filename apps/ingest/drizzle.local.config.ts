/**
 * Local development Drizzle config
 *
 * The default `drizzle.config.ts` reads the database URL from SST
 * (`Resource.DATABASE_URL`), which requires AWS credentials. This config reads
 * `DATABASE_URL` from the environment or apps/ingest/.env.local so schema can
 * be applied to a local Postgres without SST
 */
import { defineConfig } from 'drizzle-kit';
import { getLocalDbUrl } from './scripts/local-env';

const url = getLocalDbUrl({
  message: 'If you want to migrate your hosted database, run db:migrate.',
});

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

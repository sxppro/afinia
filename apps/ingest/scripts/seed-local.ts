/**
 * Seed a local database from the Up API
 *
 * The ingest code reads config through SST's `Resource`,
 * so we set those values here to seed the local database
 */
import { getLocalDbUrl } from './local-env';

const url = getLocalDbUrl({
  message: 'If you want to seed your hosted database, run db:seed.',
});

if (!process.env.UP_API_KEY) {
  throw new Error(
    'Up API key not provided. Add your Up personal access token to apps/ingest/.env.local'
  );
}

const setResource = (name: string, value: Record<string, unknown>) => {
  process.env[`SST_RESOURCE_${name}`] = JSON.stringify(value);
};

setResource('App', { name: 'afinia', stage: 'local' });
setResource('DATABASE_URL', { value: url });
setResource('UP_API_KEY', { value: process.env.UP_API_KEY });
setResource('DISCORD_WEBHOOK_URL', { value: '' });
setResource('DISCORD_USER_ID', { value: '' });

import('../src/provider/up/modules/seed');

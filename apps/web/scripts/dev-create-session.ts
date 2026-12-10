/**
 * Local development auth helper - not for deployed environments
 *
 * This script creates a user (matching the whitelist) and a better-auth session
 * directly in the local database, then prints a signed session cookie to access
 * authenticated routes locally.
 *
 * The cookie name depends whether BASE_URL is https or not:
 * `__Secure-better-auth.session_token`, otherwise `better-auth.session_token`.
 *
 * Usage (from apps/web, with apps/web/.env.local populated):
 *   pnpm dev:session
 */
import { authSchema } from 'afinia-common/schema';
import { randomBytes } from 'crypto';
import { eq } from 'drizzle-orm';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '::1', '[::1]'];

async function makeSignature(value: string, secret: string) {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(value)
  );
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      'DATABASE_URL is not set. Point it to a local DB in apps/web/.env.local.'
    );
  }

  const { hostname } = new URL(url);
  if (!LOCAL_HOSTS.includes(hostname)) {
    throw new Error(
      `This only creates sessions in a local database, got host "${hostname}". Point DATABASE_URL to a local DB.`
    );
  }

  const email = process.env.AUTH_WHITELIST;
  const secret = process.env.AUTH_SECRET;
  if (!email || !secret) {
    throw new Error('AUTH_WHITELIST and AUTH_SECRET must be set');
  }

  // Imported after the checks above so they hit the local db
  const { auth } = await import('../lib/auth/config');
  const { db, client } = await import('../lib/db/client');

  await db
    .insert(authSchema.user)
    .values({
      id: 'dev-user-1',
      name: 'Dev User',
      email,
      emailVerified: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .onConflictDoNothing();

  // Use whichever user owns the email
  const [user] = await db
    .select({ id: authSchema.user.id })
    .from(authSchema.user)
    .where(eq(authSchema.user.email, email));
  if (!user) throw new Error(`No user found for ${email}`);

  const token = randomBytes(24).toString('hex');
  await db.insert(authSchema.session).values({
    id: 'sess-' + token.slice(0, 12),
    token,
    userId: user.id,
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  const cookieName = (await auth.$context).authCookies.sessionToken.name;
  const signed = await makeSignature(token, secret);
  const cookieValue = encodeURIComponent(`${token}.${signed}`);

  const session = await auth.api.getSession({
    headers: new Headers({ cookie: `${cookieName}=${cookieValue}` }),
  });

  console.log('VERIFY_SESSION_USER=' + (session?.user?.email ?? 'NULL'));
  console.log('BASE_URL=' + (process.env.BASE_URL ?? 'http://localhost:3000'));
  console.log('COOKIE_NAME=' + cookieName);
  console.log('COOKIE_VALUE=' + cookieValue);
  await client.end();
  process.exit(session ? 0 : 1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});

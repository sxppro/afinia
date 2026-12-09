<!-- intent-skills:start -->

## Skill Loading

Before substantial work:

- Skill check: run `pnpm dlx @tanstack/intent@latest list`, or use skills already listed in context.
- Skill guidance: if one local skill clearly matches the task, run `pnpm dlx @tanstack/intent@latest load <package>#<skill>` and follow the returned `SKILL.md`.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->

## Browser Automation

Use `agent-browser` for web automation. Run `agent-browser --help` for all commands.

Core workflow:

1. `agent-browser open <url>` - Navigate to page
2. `agent-browser snapshot -i` - Get interactive elements with refs (@e1, @e2)
3. `agent-browser click @e1` / `fill @e2 "text"` - Interact using refs
4. Re-snapshot after page changes

### Authenticated pages (`/app/*`)

`/app/*` is behind an auth proxy (`proxy.ts`) that redirects to `/login` without a session, and login is Google OAuth only. Log agent-browser in with a minted session instead:

```bash
pnpm dev:login            # from apps/web, with the dev server running; optional path arg, default /app
```

This runs `dev:session` (creates a session in the local DB and prints the cookie), sets the cookie in this worktree's agent-browser session, opens `/app`, and saves state to `apps/web/.agent-browser/auth.json`. Afterwards, either:

- keep using the printed session: `agent-browser --session <name> open $BASE_URL/app/...`, or
- start a fresh browser from saved state: `agent-browser --state .agent-browser/auth.json --ignore-https-errors open $BASE_URL/app` (drop `--ignore-https-errors` on http)

Notes:

- Run the dev server with https if possible: `pnpm dev --experimental-https` with `BASE_URL=https://localhost:3000`. Fall back to plain `pnpm dev` with `BASE_URL=http://localhost:3000` if that fails. See "Running the web app" in the root `AGENTS.md`. `BASE_URL` must match the protocol, or the session cookie won't be sent.
- `dev:login` reads `BASE_URL` and adapts. On https it sets a `Secure` cookie and launches with `--ignore-https-errors` (self-signed certificate); on http it does neither. Pass `--ignore-https-errors` yourself only when launching a new browser against https.
- The cookie must be set **before** the first `/app` navigation. `dev:login` opens a blank page first for that reason. If you hit `/login`, rerun `pnpm dev:login`.
- Requires `apps/web/.env.local` to point `DATABASE_URL` at the local Docker DB. The session script will refuse remote databases.
- Sessions last 30 days. Do not paste the cookie value or `auth.json` contents anywhere.

# Ahmed's Productivity Manager

Personal routine, study and reminder app. React + Vite, Progressive Web App (PWA).

- Data stays in the browser (localStorage) and works with no account.
- Optional Supabase login gives the same data on PC and phone.
- Web Push reminders work when the app is closed.

Full product plan: [BLUEPRINT.md](BLUEPRINT.md).

## Requirements

- Node.js 20 or newer (tested on Node 24)
- npm 10 or newer
- Chrome or Edge for the reminder tests

## Install

```bash
npm ci
cp .env.example .env.local   # then fill in your values
```

`npm ci` installs the exact versions from `package-lock.json`. Use `npm install` only when you add or change a package.

Do not copy the `node_modules` folder between computers. The Rollup and esbuild binaries inside it are built for one operating system. A copied folder breaks `npm run build` on another system. Run `npm ci` instead.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server on http://localhost:5173 |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the built `dist/` folder |
| `npm run icons` | Regenerate the PWA icons in `public/` |
| `npm run test:ui` | Chrome UI checks (needs `npm run dev`) |
| `npm run test:push` | Closed-app Web Push check (needs `npm run dev` and mock env) |
| `npm run test:cloud` | Sign-in and sync check (starts its own server) |
| `npm run test:responsive` | Layout check at phone and tablet sizes (needs `npm run dev`) |

All checks print `PASS` or `FAIL` per item and exit with code 1 on a failure.

### Test details

- `test:ui` opens Chrome against `http://localhost:5173`. Start `npm run dev` first.
- `test:push` needs a dev server started with the mock Supabase URL:

  ```bash
  # set in .env.local, then restart the dev server
  VITE_SUPABASE_URL=http://127.0.0.1:5439
  VITE_SUPABASE_ANON_KEY=test-anon-key
  ```

  It reads the VAPID keys from `.env.local`. Set the two variables back after the test.
- `test:responsive` opens the app at 360x800, 320x640, 768x1024 and 1280x800. It reports sideways scrolling, elements outside the screen, small tap targets and very small text. Screenshots go to `tmp-shots/`. Set `APP_URL` to use another address.
- `test:cloud` starts its own mock auth server and its own Vite server on port 5174. Keep port 5174 free.

Use `127.0.0.1` in tests, not `localhost`. On Windows `localhost` can resolve to IPv6 and the mock servers listen on IPv4.

## Environment

See [.env.example](.env.example). `.env.local` is ignored by Git because it holds the VAPID private key.

Leave `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` empty to run the app local-only.

## Supabase setup

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the SQL editor. It is safe to run more than once.
3. Run `supabase/push.sql` the same way.
4. Deploy the `send-reminders` edge function from `supabase/functions/send-reminders/`.
5. Set the function secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`.
6. Schedule the function with cron every minute.
7. Put the project URL and anon key into `.env.local`.
8. Create an account on one device, then sign in with the same account on the other device.

## Project structure

```
src/                 React app (views, components, utils)
public/              static files, service worker, icons, manifest
supabase/            SQL schema, push tables, edge function
scripts/             checks and helper scripts
dist/                build output (ignored by Git)
BLUEPRINT.md         product plan and decisions
```

## Git

- `main` is the working branch.
- `node_modules/`, `dist/` and `.env.local` are ignored.
- Line endings are normalised to LF by `.gitattributes`.

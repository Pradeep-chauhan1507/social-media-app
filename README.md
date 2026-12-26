# Social Media App

Next.js 16, React 19, Supabase. Needs Node.js 20.9 or newer.

## Run locally
1. In Supabase > SQL Editor run `database/01-setup.sql` (skip if already done), then `database/02-upgrade.sql`.
2. Copy `.env.example` to `.env.local` and fill in your Project URL and publishable key.
3. `npm install`
4. `npm run dev`, then open http://localhost:3000

## Login providers
Enable Google, GitHub or X under Supabase > Authentication > Sign In / Providers.

## Deploy on Render
Build command: `npm ci && npm run build`. Start command: `npm start`.
Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` before the first build,
then add the Render address in Supabase > Authentication > URL Configuration.

## Note for Windows
The scripts use `--webpack` and include `@next/swc-wasm-nodejs`, so the app still runs if
Windows blocks the native compiler. Tailwind stays on version 3 for the same reason.

# Social Media App

A social networking web app where you can post, connect with friends and chat.

**Live demo:** https://social-media-app-nxdt.onrender.com/

> The demo runs on a free plan, so the first visit after a quiet period can be slow.

## Features

**Sign in**
- Log in with Google. GitHub and X (Twitter) work if enabled in Supabase.

**Posts**
- Write posts with photos, a mood, a check-in location and tagged people
- Like, comment (with a photo) and delete your own posts and comments
- Share a post to your feed, copy its link or send it to a friend

**Post menu**
- Save, hide or report a post
- Turn comment notifications on or off

**Friends and chat**
- Search people by name
- Send, accept, decline or cancel friend requests, and unfriend
- Private chat with friends, with unread counts, "Seen" status and message delete

**Profile**
- Change your profile photo and cover image
- Edit your name, location and "About" text
- Posts, About, Friends and Photos tabs

**Notifications**
- Likes, comments, shares, tags and friend requests, with an unread badge

The layout works on desktop and mobile.

## Tech stack

| Part | Technology |
|---|---|
| Frontend | Next.js 16 (Pages Router), React 19 |
| Styling | Tailwind CSS 3 |
| Database, login, image storage | Supabase |
| Hosting | Render |

## Run locally

### Requirements
- Node.js 20.9 or newer
- Git
- A Supabase account
- A Google Cloud account (for Google login)

### 1. Get the code
```bash
git clone https://github.com/Pradeep-chauhan1507/social-media-app.git
cd social-media-app
npm install
```

### 2. Set up the database
Create a Supabase project. In **SQL Editor**, run these files in order:
1. `database/01-setup.sql` (run once, on a new project)
2. `database/02-upgrade.sql`
3. `database/03-chat.sql`

### 3. Add environment variables
Create `.env.local` in the project folder:
```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-PUBLISHABLE-KEY
```
Never commit this file or put your Supabase secret key in it.

### 4. Set up Google login
1. In Google Cloud, create an OAuth client of type **Web application**.
2. Authorised JavaScript origin: `http://localhost:3000`
3. Authorised redirect URI: `https://YOUR-PROJECT-REF.supabase.co/auth/v1/callback`
4. In Supabase, open **Authentication > Sign In / Providers > Google**, paste the Client ID and secret, and enable it.
5. In **Authentication > URL Configuration**, set the Site URL to `http://localhost:3000`.

### 5. Start the app
```bash
npm run dev
```
Open http://localhost:3000

## Deploy on Render

| Setting | Value |
|---|---|
| Build Command | `npm ci && npm run build` |
| Start Command | `npm start` |
| Environment variables | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NODE_VERSION=22.22.0` |

After deploying:
- In Supabase, set the Site URL to your Render address, and add it and `http://localhost:3000` to Redirect URLs.
- In Google, add the Render address to Authorised JavaScript origins.

## Project structure
```
components/   Reusable UI (posts, navigation, composer)
database/     SQL scripts
lib/          Supabase client and helper functions
pages/        App screens and routes
styles/       Global styles
```

## Privacy note
Signed-in users can see all profiles, posts and comments. Uploaded images can be opened by anyone with the direct link. Chat messages are visible to the sender and recipient through the app (the project owner can access them in Supabase), and are not end-to-end encrypted.

## Windows note
The scripts use `--webpack` and include `@next/swc-wasm-nodejs`, so the app can run even if Windows blocks the native compiler.

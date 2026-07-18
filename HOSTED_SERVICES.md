# RisuCon Squirrel Quest — Hosted Services & Replication Guide

This document lists every backend service the site currently uses from the Manus hosting platform, what each one does, and what you need to stand up yourself if you migrate to your own infrastructure (Railway + Supabase + GitHub).

The code you have in `iamabotama/risucon_code` is a standard **React 19 + Vite frontend** and a **Node.js/Express + tRPC backend** — none of it is proprietary. What *is* Manus-specific are the managed services it talks to via environment variables. Those are what you must replace.

---

## 1. Architecture Overview

```
Browser (React SPA, built by Vite)
   │  /api/trpc/*  (all game/API traffic)
   ▼
Express server (server/_core/index.ts — serves the SPA + tRPC API)
   ├── MySQL database          (stories, chapters, users, progress, chat logs)
   ├── LLM API                 (Riki's AI chat — OpenAI-compatible endpoint)
   ├── OAuth login service     (sign-in, session cookie)
   ├── S3 object storage       (images: covers, scenes, map, mascot)
   └── Analytics (optional)    (Umami page analytics)
```

**Key point:** this is NOT a static site. GitHub Pages can only host the compiled frontend files; the Express server and everything below it must run somewhere that executes Node.js (Railway is a good choice).

---

## 2. Service-by-Service Inventory

### 2.1 Web/App server (currently: Manus Autoscale hosting)
| | |
|---|---|
| What it does | Runs `node dist/index.js` — one Express process that serves the built SPA **and** the tRPC API under `/api/trpc` |
| Build | `pnpm build` → runs `vite build` (frontend → `dist/`) + `esbuild` (server → `dist/index.js`) |
| Start | `pnpm start` (respects `PORT` env var — never hardcoded) |
| Replicate with | **Railway service** pointed at the repo. Railway auto-detects Node; set build command `pnpm install && pnpm build`, start command `pnpm start` |

### 2.2 Database (currently: Manus-managed MySQL/TiDB)
| | |
|---|---|
| What it does | Stores all 5 tables: `users`, `stories`, `chapters`, `game_progress`, `chat_messages`. All story content is data — new stories are added with SQL inserts, zero code changes |
| Schema | `drizzle/schema.ts` (Drizzle ORM, MySQL dialect). Migrations in `drizzle/migrations/` |
| Env var | `DATABASE_URL` (standard MySQL connection string) |
| Replicate with | **Railway MySQL plugin** (one click) — copy its connection string into `DATABASE_URL`, then run `pnpm db:push` once to create tables, and `node scripts/seed-stories.mjs` to load the Golden Acorn story content |
| Supabase note | Supabase is **Postgres**, not MySQL. If you insist on Supabase for the DB, the Drizzle schema must be ported from `drizzle-orm/mysql-core` to `drizzle-orm/pg-core` (roughly 1–2 hours of mechanical changes: `mysqlTable`→`pgTable`, `int`→`integer`, enum syntax, etc.). Railway MySQL avoids that work entirely |

### 2.3 AI chat — "Talk to Riki" (currently: Manus built-in LLM gateway)
| | |
|---|---|
| What it does | `server/riki.ts` sends the per-chapter system prompt + chat history to an **OpenAI-compatible** `POST {BUILT_IN_FORGE_API_URL}/v1/chat/completions` endpoint with a JSON-schema structured response (`{reply, chapterComplete}`) |
| Env vars | `BUILT_IN_FORGE_API_URL`, `BUILT_IN_FORGE_API_KEY` |
| Replicate with | Any OpenAI-compatible provider. Options: **OpenAI** (`https://api.openai.com`), **xAI/Grok** (`https://api.x.ai` — matches your original spec), **OpenRouter**, etc. Edit `server/_core/llm.ts` to point at your provider and set a `model` (e.g. `grok-3-mini`, `gpt-4o-mini`); the request format barely changes. The API key stays server-side — never put it in frontend code |
| Cost note | Each chat message = 1 LLM call. A cheap/fast model is fine for Riki's short in-character replies |

### 2.4 Authentication (currently: Manus OAuth portal)
| | |
|---|---|
| What it does | `/api/oauth/callback` completes login, upserts the user row, signs a JWT session cookie (`app_session_id`). `protectedProcedure` reads it on every request |
| Env vars | `VITE_APP_ID`, `OAUTH_SERVER_URL`, `VITE_OAUTH_PORTAL_URL`, `JWT_SECRET`, `OWNER_OPEN_ID` |
| Replicate with | **Supabase Auth** (matches your original plan). Work needed: swap the login redirect in `client/src/const.ts` + `useAuth` hook for `supabase-js` sign-in (email/password or magic link), and replace `server/_core/oauth.ts` session verification with Supabase JWT verification (Supabase publishes a JWKS URL; or verify with the project's JWT secret). The `users` table and `openId` column map cleanly to Supabase's `user.id` UUID |
| Simpler alternative | Roll your own email+password with the existing JWT cookie plumbing — `JWT_SECRET` signing already works; you'd add register/login endpoints and a password hash column |

### 2.5 Object storage / static assets (currently: Manus S3 + `/manus-storage/*` proxy)
| | |
|---|---|
| What it does | All game art (3 story covers, 7 chapter scenes, quest map, Riki mascot, hero art) is served from S3 via the `/manus-storage/...` path proxied by the server (`server/_core/storageProxy.ts`). `server/storage.ts` has `storagePut/storageGet` helpers |
| Referenced files | `cover_golden_acorn_*.png`, `cover_great_escape_*.png`, `cover_saves_day_*.png`, `hero_riki_*.png`, `quest_map_*.png`, `riki_mascot_*.png` + 7 `scene_ch*.png` URLs stored in the `chapters.mediaUrl` DB column |
| Replicate with | Easiest: download all images from the currently-published site and commit them to the repo under `client/public/assets/` (they're small, ~15 files), then update the URL constants in `client/src/lib/assets.ts` and the `mediaUrl` values in the DB. Alternative: **Supabase Storage** or **Cloudflare R2** bucket with public URLs |

### 2.6 Analytics (currently: Manus/Umami — optional)
| | |
|---|---|
| What it does | `client/index.html` loads an Umami script tag using `VITE_ANALYTICS_ENDPOINT` / `VITE_ANALYTICS_WEBSITE_ID` |
| Replicate with | Delete the script tag, or point it at your own Umami/Plausible/GA. Nothing breaks if the vars are empty |

---

## 3. Full Environment Variable Reference

| Variable | Used by | Replacement on your stack |
|---|---|---|
| `DATABASE_URL` | Drizzle/MySQL | Railway MySQL connection string |
| `JWT_SECRET` | Session cookie signing | Any long random string you generate |
| `BUILT_IN_FORGE_API_URL` | LLM chat | Your provider base URL (e.g. `https://api.x.ai`) |
| `BUILT_IN_FORGE_API_KEY` | LLM chat | Your provider API key |
| `VITE_APP_ID` | OAuth app identity | Replaced by Supabase project config (or removed) |
| `OAUTH_SERVER_URL` | OAuth backend | Replaced by Supabase Auth (or removed) |
| `VITE_OAUTH_PORTAL_URL` | Login redirect | Replaced by Supabase Auth (or removed) |
| `OWNER_OPEN_ID`, `OWNER_NAME` | Auto-grants you the admin role | Your Supabase user id (or removed) |
| `PORT` | Express listen port | Railway sets this automatically |
| `VITE_ANALYTICS_*` | Umami analytics | Optional — your own analytics or delete |
| `VITE_FRONTEND_FORGE_*` | Frontend AI calls | Unused by this game — safe to remove |

---

## 4. Recommended Migration Path (Railway + Supabase)

1. **Railway project** → add two things: a *service* from the `risucon_code` GitHub repo, and the *MySQL plugin*.
2. Set env vars on the Railway service: `DATABASE_URL` (from the plugin), `JWT_SECRET` (random string), LLM provider URL + key.
3. One-time setup from your machine: `pnpm db:push` then `node scripts/seed-stories.mjs` (with `DATABASE_URL` pointed at Railway) to create and fill the tables.
4. **Assets**: commit the downloaded images into the repo (or a Supabase Storage bucket) and update `client/src/lib/assets.ts` + `chapters.mediaUrl` rows.
5. **Auth**: create a Supabase project, enable Email auth, wire `supabase-js` into the `useAuth` hook and replace the server-side session verification. (This is the largest code change — roughly a day of work.)
6. **LLM**: point `server/_core/llm.ts` at xAI/OpenAI and pick a model.
7. **Domain**: point your domain's DNS at the Railway service (Railway gives you a CNAME target).
8. GitHub Pages, if you still want it, can host **only** a marketing/landing snapshot — the playable game must live on the Railway URL/domain.

### What does NOT need replicating
- QR codes: generated client-side (`qrcode.react`) from `window.location.origin` — they automatically show whatever domain the site runs on.
- The game logic, story engine, progress tracking, tests: all plain code in the repo, no external service.

---

## 5. Effort Summary

| Task | Effort |
|---|---|
| Railway service + MySQL + env vars | ~1 hour |
| Seed DB + move image assets | ~1 hour |
| Swap LLM endpoint to xAI/OpenAI | ~30 min |
| Replace Manus OAuth with Supabase Auth | ~1 day (largest item) |
| Analytics removal/replacement | ~10 min |

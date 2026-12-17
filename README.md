# CharmShow — Full-Stack OTT Streaming & Discovery Platform

CharmShow is a production-ready, Netflix-inspired OTT streaming and entertainment discovery platform built with **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, **Appwrite Cloud** (Auth, TablesDB, Storage, Functions, Realtime), **HLS.js**, **Framer Motion**, and **Zod**.

## Features

- **Multi-Provider Entertainment Aggregation**:
  - **Works out-of-the-box (No API Key Required)**: AniList GraphQL, Jikan v4 (fallback), TVmaze, and Internet Archive (public-domain & Creative Commons verified streams).
  - **Optional API Integrations (Graceful Degradation)**: TMDB, OMDb, Watchmode, YouTube Data API, Mux, Cloudflare Stream, Stripe, and Razorpay.
- **Advanced Adaptive Video Player (`HLS.js`)**:
  - Adaptive bitrate & manual quality selection, multi-audio tracks, subtitle tracks + caption size customization, Picture-in-Picture, playback speed (0.5x–2x), Skip Intro/Recap, auto-play next episode, keyboard shortcuts, and automatic playback progress saving to Appwrite.
  - Strictly distinguishes **metadata-only discovery** from **authorized playable streams**—never fakes streams or bypasses DRM.
- **Authentication & Multi-Profile Support**:
  - Email/Password, Google OAuth2, Password Recovery, HTTP-only session cookies, Viewing Profiles with Kids Mode & PIN protection.
- **Unified Search & Personalized Dashboard**:
  - Debounced live suggestions, multi-filter search (type, genre, year, language, rating, playable-only), watchlist, watch history management, and rule-based recommendations.
- **Protected Admin Console (`/admin`)**:
  - RBAC-protected console to publish authorized streams, trigger content synchronization, inspect sync jobs, and monitor API integrations.

---

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your Appwrite credentials and any optional third-party API keys:

```bash
cp .env.example .env.local
```

### 3. Provision Appwrite Database, Tables & Storage

Run the automated setup script to create `charmshow_db`, all 25 TablesDB tables, indexes, storage buckets, categories, and sample openly-licensed videos:

```bash
npm run setup:appwrite
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## API Key Acquisition Guide

| Provider | Required? | Where to Obtain |
|---|---|---|
| **Appwrite Cloud** | Yes | [cloud.appwrite.io](https://cloud.appwrite.io) — Create project & API key (`databases`, `tables`, `storage`, `users`, `sessions`) |
| **AniList / Jikan / TVmaze / Internet Archive** | No | Public APIs enabled automatically |
| **TMDB** | Recommended | [developer.themoviedb.org](https://developer.themoviedb.org/) — Settings → API |
| **OMDb** | Optional | [omdbapi.com/apikey.aspx](https://www.omdbapi.com/apikey.aspx) |
| **Watchmode** | Optional | [api.watchmode.com](https://api.watchmode.com/) |
| **YouTube Data API v3** | Optional | [console.cloud.google.com](https://console.cloud.google.com/) — Enable YouTube Data API v3 |
| **Mux / Cloudflare Stream** | Optional | [mux.com](https://www.mux.com/) or [dash.cloudflare.com](https://dash.cloudflare.com/) |
| **Stripe / Razorpay** | Optional | Disabled automatically until credentials are configured |

---

## Testing & Verification

```bash
# TypeScript check
npx tsc --noEmit

# Unit & integration tests
npm test

# Production build
npm run build
```

---

## Production Security Recommendations

1. **Secrets**: Keep `APPWRITE_API_KEY`, `CRON_SECRET`, `PLAYBACK_SIGNING_SECRET`, `TMDB_ACCESS_TOKEN`, and payment keys strictly server-side (never prefix with `NEXT_PUBLIC_`).
2. **Admin RBAC**: Promote trusted users by updating `role` to `"admin"` in the `users_profiles` table via Appwrite Console.
3. **Scheduled Sync**: Deploy `functions/content-sync/src/main.ts` as an Appwrite Function on a cron schedule (e.g. `0 */6 * * *`) calling `/api/cron/sync` with `Authorization: Bearer <CRON_SECRET>`.
4. **CSP & Headers**: Security headers (`X-Frame-Options`, `CSP`, `HSTS`, `X-Content-Type-Options`) are configured in `next.config.ts`.

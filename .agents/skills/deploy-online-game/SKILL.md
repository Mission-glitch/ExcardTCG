---
name: deploy-online-game
description: Deploy a 2.5D online web game (Vite client + authoritative Node.js WebSocket server) so friends can play over the internet. Use when the user asks to put the game online, host the server, share a play link, set up production builds, environment variables, wss:// URLs, or fix "works on localhost but not online" connection errors.
---

# Deploy the Online Game (Client + Authoritative Server)

An online game is two deployments: a **static client** and a **long-running WebSocket server**. Never try to run the game server on a host that only supports static files or short-lived serverless functions; WebSocket rooms need a process that stays alive.

## 1. Pick the Hosting Split
- **Client (`/client`, Vite build output `dist/`):** any static host (e.g., Netlify, Cloudflare Pages, Vercel, GitHub Pages, itch.io HTML5 upload).
- **Server (`/server`):** a host that runs a persistent Node.js process with WebSocket support (e.g., Render, Railway, Fly.io, a VPS, or Colyseus Cloud for Colyseus projects).
- Ask the user which hosts they already have accounts on before choosing; check the host's current docs for free-tier limits (many free servers sleep when idle and need a cold start).

## 2. Make the Code Production-Ready
- **Server port & bind:** `const port = Number(process.env.PORT) || 2567;` and listen on `0.0.0.0`, never a hardcoded port only.
- **Client server URL:** read it from a Vite env var, never hardcode `localhost`:
  ```ts
  const SERVER_URL = import.meta.env.VITE_SERVER_URL ?? "ws://localhost:2567";
  ```
  Set `VITE_SERVER_URL=wss://<your-server-host>` in the static host's build settings. Pages served over `https://` must connect with **`wss://`**, not `ws://` (browsers block mixed content).
- **Allowed origins / CORS:** allow only the deployed client origin(s) plus `localhost` for dev, via an env var such as `ALLOWED_ORIGINS`.
- **Health check:** expose `GET /health` returning `200 ok` so the host can detect a dead process.
- **Admin tools:** never expose the Colyseus monitor/playground or debug endpoints publicly without auth.
- **Vite `base`:** set `base` in `vite.config.ts` when the client is served from a sub-path (GitHub Pages, itch.io).

## 3. Monorepo Build Commands
- Use npm workspaces (`/client`, `/server`, `/shared`) so `/shared` is built/linked before both apps.
- Document the exact commands in `handoff.md`, for example:
  - Client build: `npm ci && npm run build -w client` → publish `client/dist`
  - Server build/start: `npm ci && npm run build -w server` → `npm run start -w server`
- Keep secrets in the host's environment settings, never in the repo or in `VITE_*` variables (those are bundled into the public client).

## 4. Scaling Rules (Keep It Simple First)
- Start with **one server instance**. Rooms live in memory, so multiple instances need sticky sessions or a shared presence/driver (e.g., Colyseus + Redis) — only add this when one instance is genuinely full.
- Handle `SIGTERM` gracefully: stop accepting new rooms, notify players, then exit.

## 5. Post-Deploy Verification Checklist
1. Open the deployed client URL in **two different devices or browsers** (not just two localhost tabs).
2. Confirm the DevTools Network tab shows a `wss://` connection with status 101.
3. Both players join the same room, see each other move, and disconnect cleanly.
4. Reload after the server has been idle to confirm cold-start behavior is acceptable.
5. Record the live URLs, env vars (names only), and redeploy steps in `handoff.md`.

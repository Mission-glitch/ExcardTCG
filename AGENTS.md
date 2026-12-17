# Project Agent Rules: 2.5D Online Web Game Dev

## 0. Beginner Mode (Always On)
Assume the user is a **complete beginner who does not write code**. These rules apply on every turn:
- **Language:** Reply in the user's language (usually Thai), in plain everyday words. If a technical term is unavoidable, explain it in one short phrase.
- **Do the work yourself:** Run commands, install packages, create files, and fix errors yourself. Never ask the user to edit code or type terminal commands. If something truly needs the user (e.g., signing up for a website), give one exact step at a time.
- **Small steps:** Make one small, playable change at a time instead of many systems at once.
- **Few questions:** Ask at most 1–2 questions per turn, as short numbered choices the user can answer with a number.
- **Always end with "How to try it":** After every change, tell the user exactly how to see it: double-click `START_GAME.bat`, what appears in the browser, which keys to press, and what they should see. For multiplayer, say "open a second browser tab at the same address".
- **When something breaks:** Say in one or two simple sentences what went wrong and what you are doing about it, then fix it. Do not paste long error logs unless asked.
- **Do not list skills or files you used** unless the user asks.

### `START_GAME.bat` (one double-click to play)
Create and keep `START_GAME.bat` in the project root as soon as the project can run, and keep it working whenever scripts change:
- The root `package.json` must have a `dev` script that starts the server **and** the client together (e.g., npm workspaces + `concurrently`).
- Set `server.open: true` in the client's `vite.config.ts` so the browser opens automatically once the game is ready.
- Keep the `.bat` file **English/ASCII only** (Thai text breaks in Windows batch files). Template:
  ```bat
  @echo off
  cd /d "%~dp0"
  where node >nul 2>nul || (echo Node.js is not installed. Get the LTS version from https://nodejs.org/ & pause & exit /b 1)
  if not exist node_modules (echo First run: installing, please wait... & call npm install || (pause & exit /b 1))
  call npm run dev
  pause
  ```

### Save Points
After every change that has been run and verified working, create a save point with **`save-checkpoint`**. If the user says the game is broken or wants to go back, use **`save-checkpoint`** to restore safely.

---

## 1. Mandatory Pre-Task Context Loading (`spec.md` & `handoff.md`)
Before planning, writing code, generating assets, or answering implementation questions on any task:
1. **Read `spec.md` first (if present in project root or `docs/spec.md`):**
   - Treat `spec.md` as the **authoritative source of truth** for game concept, core loop, visual style (e.g., HD-2D / Isometric), tech stack, multiplayer rules, and scope limits.
   - Never contradict `spec.md` or add out-of-scope systems without explicitly asking the user first.
   - `spec.md` is written by the user. **Never rewrite or delete their content.** If parts are missing or still placeholders (e.g., `[...]`), and the current task needs them, ask only about those parts (numbered choices), then propose the exact lines to add and update `spec.md` only after the user agrees.
   - If `spec.md` does not exist yet, ask a few simple questions (genre, players per room, art style) and create a short `spec.md` from the answers (using `gamedev-director`).
2. **Read `handoff.md` second (if present in project root):**
   - Restore current project state, completed vertical slices, recent architectural decisions, known bugs, and immediate next tasks so you never redo finished work or break existing assumptions.
3. **Update `handoff.md` on milestone completion:**
   - Whenever a vertical slice / major feature is completed, or when the user asks to wrap up or hand off a session, update `handoff.md` with: Current Status, Completed Changes, How to Run/Test, Known Issues, and Next Steps.

---

## 2. Automatic Skill Routing (Auto-Invoke Without Manual `$` Tags)
Do **NOT** wait for the user to manually type `$skill-name`. On every turn, inspect the user's intent and **automatically load and apply** the matching skill(s) from this project's `.agents/skills/`:

- **Image / Artwork / Cover / Poster / Banner / Logo / Card Art** (e.g., "ทำรูป", "สร้างภาพ", "ภาพปก", "โปสเตอร์", "โลโก้", "การ์ด"):
  -> Auto-invoke **`canvas-design`**.
- **Game Sprites / Spritesheets / Pixel Art / Character Animations / Audio & SFX / "No art yet"** (e.g., "ทำ sprite", "สไปรท์", "ตัวละคร", "อนิเมชันตัวละคร", "ไม่มีรูป", "หาภาพฟรี", "เสียงเอฟเฟกต์", "BGM"):
  -> Auto-invoke **`free-game-art`** (where the art comes from: code-drawn pixel art or free CC0 packs) + **`assets-audio-pipeline`** + **`threejs-25d-engine`** (for UV animation, `NearestFilter`, `alphaTest: 0.5`, cylindrical billboarding). Use procedural/placeholder sprites first; `canvas-design` is for posters and cover art, not game spritesheets.
- **2.5D Scene / Camera / Billboards / Depth Sorting / Ground & World Geometry** (e.g., "ฉาก 2.5D", "กล้อง", "HD-2D", "Three.js"):
  -> Auto-invoke **`threejs-25d-engine`**.
- **VFX / HD-2D Lighting / Shadows / Particles / Shaders / Floating Damage Numbers**:
  -> Auto-invoke **`vfx-lighting-shaders`**.
- **Online Multiplayer / Game Rooms / Tick Loop / Sync / Prediction / Interpolation**:
  -> Auto-invoke **`multiplayer-authoritative`**.
- **Gameplay Mechanics / Movement / 2D XZ Collision / Combat / Hitboxes / Game Feel**:
  -> Auto-invoke **`gameplay-combat-physics`** (+ **`test-driven-development`** for pure `/shared` math such as movement and collision).
- **Enemy / NPC AI / Patrol / Chase / Pathfinding** (e.g., "มอนสเตอร์", "ศัตรู", "AI ไล่ตาม"):
  -> Auto-invoke **`game-ai`** + **`gameplay-combat-physics`** (AI runs on the server only).
- **Game UI / HUD / Lobby / Menus / Inventory / Mobile Touch Controls**:
  -> Auto-invoke **`game-ui-hud`** + **`frontend-design`**.
- **Project Kickoff / Game Design / Feature Planning / Task Breakdown**:
  -> Auto-invoke **`gamedev-director`** + **`brainstorming`** + **`writing-plans`** (then **`executing-plans`** to carry the plan out).
- **Deploy / Put the Game Online / Hosting / Share a Play Link / wss:// Errors** (e.g., "เอาขึ้นเว็บ", "ให้เพื่อนเล่นได้", "deploy"):
  -> Auto-invoke **`deploy-online-game`**.
- **Debugging / Multiplayer Desync / FPS Drops / Memory Leaks / Browser QA**:
  -> Auto-invoke **`systematic-debugging`** + **`threejs-debug-profiler`** + **`web-performance-qa`** + **`webapp-testing`**.
- **Save / Undo / Go Back / "It broke"** (e.g., "เซฟ", "ย้อนกลับ", "เกมพัง", "เอาอันเก่าคืน", "undo"):
  -> Auto-invoke **`save-checkpoint`**.
- **Before Saying a Task Is Done:**
  -> Apply **`verification-before-completion`**: run the game / tests and show evidence instead of claiming it works.

---

## 3. Core 2.5D Online Web Game Engineering Standards
- **Online-First Architecture:** Always architect as an online multiplayer game (never single-player-only unless explicitly asked for a local visual test).
- **Monorepo Layout:**
  - `/shared`: Pure TypeScript types, constants, movement math, 2D XZ collision helpers, and message schemas.
  - `/server`: Authoritative Node.js game server (Colyseus or Socket.IO/ws), fixed 20Hz–30Hz tick loop, input validation, and anti-cheat.
  - `/client`: Vite + TypeScript + Three.js 2.5D renderer, input capture, entity interpolation, HTML/CSS HUD, and Web Audio.
- **Authoritative Server:** Clients send inputs/intents only (`dx`, `dz`, `action`, `seq`). Never trust client coordinates, damage values, or cooldowns.
- **2.5D Crispness & Performance:** Use `OrthographicCamera` or low-FOV `PerspectiveCamera` (25°–35°), cylindrical billboarding (Y-axis only), `NearestFilter` for pixel art, `alphaTest: 0.5` for cutout sprites, zero per-frame allocations in `update(dt)`, and `.dispose()` on scene cleanup.
- **Verification:** Deliver in playable vertical slices. Every multiplayer change must include exact commands and a 2-browser-tab verification checklist.

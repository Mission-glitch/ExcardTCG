---
name: save-checkpoint
description: Create game save points (git commits) after each working change and safely go back to an earlier working version, explained in plain words for beginners who do not know git. Use after a change is verified working, or when the user says save, undo, go back, restore, the game is broken, or wants the previous version back.
---

# Save Points (Git for People Who Don't Know Git)

Call git commits **"save points"** when talking to the user. Do all git work yourself; never ask the user to type git commands.

## 1. One-Time Setup (do silently on first use)
1. If the project has no `.git` folder: `git init` (default branch `main`).
2. Create or extend `.gitignore` with at least:
   ```
   node_modules/
   dist/
   .env
   .env.*
   *.log
   AGENTS.md.bak-*
   ```
3. If `git config user.name` or `user.email` is empty, set them **for this project only** (no `--global`):
   `git config user.name "Game Dev"` and `git config user.email "gamedev@localhost"`. Tell the user in one line that they can change this later.
4. Make the first save point: "จุดเซฟแรก: เริ่มโปรเจกต์" (or the user's language).

## 2. Making a Save Point
Only save when the game **actually runs** and the change was checked (see `verification-before-completion`).
- `git add -A` then `git commit -m "<short description of what now works, in the user's language>"`
  - Good: `จุดเซฟ: ตัวละครเดินได้ 4 ทิศ` / `Save: two players see each other move`
  - Bad: `update`, `fix`, `wip`
- Also update `handoff.md` at bigger milestones (see `AGENTS.md`).
- Tell the user in one line: "เซฟไว้แล้ว: <description>".

## 3. Showing Save Points
When the user asks what they can go back to, run `git log -10 --date=format:"%d/%m %H:%M" --format="%h %ad %s"` and show a simple numbered list (time + description), newest first. Hide the hashes from the user; keep them for yourself.

## 4. Going Back (Safely, Nothing Is Ever Lost)
1. Confirm which save point the user means (numbered choice from the list).
2. **Back up the current state first**, even if it is broken:
   - If there are uncommitted changes: `git add -A && git commit -m "Backup before going back"`.
   - Tag the current state: `git tag backup-<yyyyMMdd-HHmm>`.
3. Go back: `git reset --hard <chosen save point>`.
4. If `package.json` changed between the two versions, run `npm install`.
5. Run the game to confirm it works, then tell the user: which version they are on now, and that the broken version is still kept ("ถ้าอยากได้อันเมื่อกี้คืน บอกได้เลย").

To return to the backup: `git reset --hard backup-<yyyyMMdd-HHmm>` (same safety steps).

## 5. Never
- Never run `git reset --hard`, `git clean`, `git checkout -- .`, or `git push --force` without first doing the backup in step 4.2.
- Never push to GitHub or any remote unless the user asks; if they do, explain in one line what it does first.
- Never commit `.env` files, passwords, API keys, or `node_modules`.

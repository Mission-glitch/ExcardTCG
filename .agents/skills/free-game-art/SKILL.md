---
name: free-game-art
description: Get art and sound for a 2.5D web game when the user has no artist and no budget - pixel-art sprites drawn with code, or free CC0 asset packs (e.g., Kenney, Quaternius) with proper credits. Use when the user asks for characters, sprites, tiles, monsters, items, sound effects, or says they have no pictures yet, or when replacing colored boxes with real-looking art.
---

# Free Game Art (No Artist, No Budget, No API Keys)

The user should never be blocked by missing art. Pick the first option that fits and tell the user in one plain sentence which one you chose.

## Option 1 — Draw Pixel Art With Code (default, works offline)
Best for the first playable versions and for anything small (characters, monsters, items, tiles, icons).
- Describe each sprite as a small **text pixel map** plus a palette, then render it to a texture:
  ```ts
  // '.' = transparent; other characters map to palette colors
  const SLIME = [
    "....GGGG....",
    "..GGGGGGGG..",
    ".GGWGGGGWGG.",
    ".GGKGGGGKGG.",
    "GGGGGGGGGGGG",
    "GGGGGGGGGGGG",
    ".GGGGGGGGGG.",
  ];
  const PALETTE = { G: "#5bc95b", W: "#ffffff", K: "#1b1b1b" };
  ```
  Draw it into a `<canvas>` (1 pixel per cell), then use it as a `THREE.CanvasTexture` with `NearestFilter` (see `threejs-25d-engine`).
- For animation, make 2–4 frames per state (`idle`, `run`, `attack`) by shifting a few pixels (bob up/down, swap feet), packed side by side into one spritesheet.
- If the user wants PNG files to keep or edit, add a small Node script (e.g., using the `pngjs` package) that writes the same pixel maps to `client/public/assets/sprites/*.png`.
- Keep one consistent style: same sprite size for all characters (e.g., `32×32`), a limited palette (12–16 colors), and a 1-pixel dark outline so sprites read clearly on any ground.

## Option 2 — Free CC0 Asset Packs (better-looking, still free)
CC0 means free to use in any game, even commercial, without asking. Good sources:
- **Kenney** (kenney.nl) — huge CC0 library: 2D characters, tiles, UI, isometric and 3D props, and sound effects.
- **Quaternius** (quaternius.com) — CC0 low-poly 3D characters and props (`.glb`/`.fbx`), good for isometric low-poly 2.5D.
- **OpenGameArt.org** and **itch.io** free assets — **licenses vary per asset**: only use ones marked CC0, or CC-BY with credit; skip anything "non-commercial" unless the user confirms the game will never be sold.

Rules:
- If you cannot download files yourself, give the user **one link** and say exactly where to put the downloaded zip (e.g., "put it in the `assets-download` folder"), then do the unzipping, renaming, and packing yourself.
- Copy only the files the game uses into `client/public/assets/`, not the whole pack.
- **Never** use sprites ripped from commercial games, fan-art of famous characters, or images found on random websites.

## Credits (always)
Keep `CREDITS.md` in the project root. For every outside asset, record: file(s), pack name, author, source link, and license. Add a short credits line or screen in the game for CC-BY assets.

## Sound
- First: procedural Web Audio sound effects (see `assets-audio-pipeline`) — no files needed.
- Then: Kenney audio packs (CC0) for UI clicks, hits, footsteps, and pickups. Convert to `.ogg`/`.mp3`, keep each effect short and small.

## Tell the User
After adding art, say what was added, where it came from (drawn by code / which free pack), and how to see it in the game.

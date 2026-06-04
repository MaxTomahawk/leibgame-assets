# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project overview

**leibgame-assets** is the asset pipeline and library for [Leib the Game](https://github.com/MaxTomahawk/leibgame) — a browser-based third-person RPG platformer. This repo is not the game client itself. Work here focuses on:

1. **Blender character assembly** (`model_pipeline/`) — merges FBX source models and a shared animation library into animated GLBs in `raw_assets/`.
2. **Node.js GLTF optimization** (`scripts/optimize-assets.mjs`) — builds four quality tiers (`ultra`, `high`, `medium`, `low`) with Draco compression, mesh simplification, and WebP textures in `assets/`.

## Tech stack

- **Node.js** 18+ (ES modules; tested on v22)
- **npm** for dependency management
- **Blender** (optional) with Python `bpy` for the model assembly pipeline

## Setup

From the repository root:

```bash
npm install
npm install --prefix scripts
```

Root dependencies power the optimizer (`@gltf-transform/*`, `draco3d`, `meshoptimizer`, `sharp`). The `scripts/` package adds `@gltf-transform/cli` for optional GLB inspection.

## Running the asset optimizer (primary workflow)

```bash
node scripts/optimize-assets.mjs
```

Reads every `.glb` in `raw_assets/` and writes tiered outputs to `assets/` (e.g. `coin_ultra.glb`, `coin_high.glb`, …).

**Note:** `npm run optimize` currently points at `scripts/optimize-assets.js`, which does not exist. Use the `.mjs` path above until the npm script is fixed.

A full run over all raw assets takes several minutes (large character models). For a quick smoke test, verify dependencies with:

```bash
node -e "import('@gltf-transform/core').then(() => console.log('deps OK'))"
```

Optional GLB inspection (after `scripts/` install):

```bash
npx --prefix scripts gltf-transform inspect assets/coin_low.glb
```

## Blender pipeline (optional)

To rebuild characters from FBX sources:

1. Open `model_pipeline/pipeline.blend` in Blender.
2. Run `model_pipeline/assemble_character.py` (exports incrementally to `raw_assets/` using `build_manifest.json`).
3. Run the Node optimizer above.

Blender is not required to validate the Node optimization pipeline.

## Related repository: leibgame (game client)

The playable game lives in a separate repo: **https://github.com/MaxTomahawk/leibgame**

Clone it as a sibling directory inside this workspace (gitignored):

```bash
git clone https://github.com/MaxTomahawk/leibgame.git leibgame
cd leibgame && npm install
```

### Running the game locally

From `leibgame/`:

```bash
python3 launcher.py
# or: python3 -m http.server 8000
```

Open **http://localhost:8000** in a browser.

3D models and audio are loaded from GitHub Pages (`MaxTomahawk.github.io/leibgame-assets/assets/`) by default, so the game works without copying files from this repo. After optimizing assets here, publish or host `assets/` for the game to pick up new builds.

### Playwright tests (leibgame)

One-time browser install:

```bash
cd leibgame && npx playwright install chromium
```

Run tests (starts `launcher.py` automatically via `playwright.config.js`):

```bash
cd leibgame && npm run test:e2e
```

Some tests expect Firebase multiplayer connectivity and may fail in offline/cloud VMs; the HTTP server and page load are the main smoke checks.

## Lint and tests

This assets repo has no ESLint, Prettier, or automated test suite. Validation is done by running the optimizer and checking generated GLBs in `assets/`. End-to-end game tests live in the **leibgame** repo.

## Key directories

| Path | Purpose |
|------|---------|
| `raw_assets/` | Intermediate animated GLBs (optimizer input) |
| `assets/` | Final tiered GLBs, textures, and audio |
| `scripts/` | Optimizer script and CLI tooling |
| `model_pipeline/` | Blender project, FBX sources, animation library |

## Cursor Cloud specific instructions

### leibgame-assets (this repo)

- **Required runtime:** Node.js for the asset optimizer. No database or Docker.
- **Dependency refresh:** Run `npm install` at root and `npm install --prefix scripts` after pulling changes (see VM update script).
- **Run command:** Always use `node scripts/optimize-assets.mjs`, not `npm run optimize`.
- **Runtime:** Full optimization over all `raw_assets/*.glb` can take several minutes; use a tmux session for long jobs.
- **Platform note:** `sharp` installs platform-specific native binaries. If `node_modules` was committed from another OS, run `npm install` on Linux to refresh bindings before optimizing.

### leibgame (game client, `leibgame/`)

- **Clone once:** `git clone https://github.com/MaxTomahawk/leibgame.git leibgame` (see VM update script).
- **Run:** `python3 -m http.server 8000` from `leibgame/` (or `python3 launcher.py`; launcher also opens a browser).
- **Tests:** `npm install --prefix leibgame`, then `npx playwright install chromium` once; run `npm run test:e2e --prefix leibgame`.
- **Assets:** Game fetches GLBs from GitHub Pages by default; local asset iteration requires hosting `assets/` or changing `ASSET_BASE_URL` in the game source.

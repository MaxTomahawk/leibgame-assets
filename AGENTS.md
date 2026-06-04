# AGENTS.md

Guidance for AI coding agents working in this repository.

## Project overview

**leibgame-assets** is an asset pipeline and library for the Leib Game 3D project. It is not a runnable game client or server. Work here focuses on:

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

## Lint and tests

This repo has no ESLint, Prettier, or automated test suite. Validation is done by running the optimizer and checking generated GLBs in `assets/`.

## Key directories

| Path | Purpose |
|------|---------|
| `raw_assets/` | Intermediate animated GLBs (optimizer input) |
| `assets/` | Final tiered GLBs, textures, and audio |
| `scripts/` | Optimizer script and CLI tooling |
| `model_pipeline/` | Blender project, FBX sources, animation library |

## Cursor Cloud specific instructions

- **Required runtime:** Node.js only for the main development loop. No database, Docker, or dev server.
- **Dependency refresh:** Run `npm install` at root and `npm install --prefix scripts` after pulling changes (see VM update script).
- **Run command:** Always use `node scripts/optimize-assets.mjs`, not `npm run optimize`.
- **Runtime:** Full optimization over all `raw_assets/*.glb` can take several minutes; the tmux session is a good place to run it for long jobs.
- **Platform note:** `sharp` installs platform-specific native binaries. If `node_modules` was committed from another OS, run `npm install` on Linux to refresh bindings before optimizing.
- **No lint/test scripts:** Skip lint and unit-test steps unless you add tooling; success means the optimizer completes without errors and tiered GLBs appear in `assets/`.

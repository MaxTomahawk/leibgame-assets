# leibgame-assets

GLB, audio, and texture CDN for [leibgame](https://github.com/MaxTomahawk/leibgame). Shipped files live in `assets/`; the game loads them via GitHub Pages or a local junction (`leibgame/assets` → this folder).

## Layout

```
leibgame-assets/
  raw_assets/     ← source GLBs (from pipeline promote or manual drop)
  assets/         ← optimized tiers shipped to CDN / local junction
  scripts/        ← optimize-assets.mjs + npm deps
```

## Optimize pipeline

Place source `.glb` files in `raw_assets/`, then generate multi-tier outputs in `assets/`:

```powershell
cd D:\Code\Leibgame Master Folder\leibgame-assets\scripts
npm install
cd ..
node scripts/optimize-assets.mjs
```

`scripts/optimize-assets.mjs` reads `raw_assets/*.glb` and writes `{name}_{ultra|high|medium|low}.glb` into `assets/`.

Run from the **repo root** so paths resolve correctly.

## Art factory (leibgame-pipeline)

New assets flow: **ComfyUI → pipeline `staging/` → `promote.mjs` → `raw_assets/` → optimize → `assets/`**.

See `../leibgame-pipeline/docs/PROMOTE_CONTRACT.md` and `../leibgame/docs/WORKSPACE.md`.

## Local game dev

From sibling `leibgame/`:

```cmd
mklink /J assets "..\leibgame-assets\assets"
```

If `assets/` is empty after clone, run `git lfs pull`.

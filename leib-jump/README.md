# Leib Jump!

NSMB-inspired 2D platformer using **leibgame-assets** GLB models, animations, and sound effects.

## Run

From the **repository root** (so `/assets/` is served):

```bash
python3 -m http.server 8080
```

Open http://localhost:8080/leib-jump/

## Features

- Procedural levels with a validated main path (always completable)
- Easy / Normal / Hard difficulty with higher coin & star rewards on harder settings
- Play as Leib, Katinka, or Marco with correct run/jump/idle animations and facing
- Stomp enemies, collect coins, reach the flag
- Web Audio: BGM (`hava_leib.mp3`), jump, coin, win, fail, stomp SFX

## Controls

| Key | Action |
|-----|--------|
| ← → or A D | Move |
| Space / ↑ / W | Jump |

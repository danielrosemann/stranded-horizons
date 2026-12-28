# Stranded Horizons

A browser survival game you can play in one minute: defend waves, collect coins, buy upgrades. No install, no account, no build step.

![Stranded Horizons landing page](docs/screenshots/landing.png)

*The landing page, local run.*


**What you need:** a modern browser. That is all.

**Play it (one command):**

```bash
git clone https://github.com/danielrosemann/stranded-horizons.git && cd stranded-horizons && python3 -m http.server 8000
# open http://localhost:8000 and click Play Now
```

**Controls:** WASD or arrow keys to move, mouse to aim and shoot. Click the canvas first if keys do nothing.

**What actually runs today:** single-player wave survival in vanilla HTML/CSS/JavaScript with Canvas, shop upgrades and a localStorage highscore, plus a Three.js 3D mode, a procedural city and a Hanau map with HSB bus routes. Multiplayer and the persistent one-world plan are plans, not live.

## How it works

You control a survivor, fight off waves, collect coins and buy speed and damage upgrades in the shop. Rendering is HTML5 Canvas with a real-time game loop; the highscore stays in your browser (`localStorage`).

## Start here (beginners)

1. Open `index.html` — the landing page.
2. Open `game.html` and `game.js` — the whole game loop.
3. Change a balancing value at the top of `game.js` (`health`, `speed`, `damage`, spawn interval, upgrade prices), reload, and see the effect. Every value is one edit away.

## Repository layout

- `index.html` — landing page
- `game.html` — game screen
- `game.js` — game logic
- `assets/` — images
- `docs/` — renderer notes, telemetry, licence audit
- `devlog/` — screenshots and notes

## Troubleshooting

- **Black screen:** JavaScript enabled? Asset paths correct?
- **No input:** click the canvas to give it focus.
- **Assets do not load:** file names in `assets/` must match `game.js` exactly.
- **Local file blocked:** use `python3 -m http.server 8000` instead of double-clicking.

## History

Started 2026-04-08 as a much larger multiplayer survival idea (character creation, builder/scout/medic/engineer, stamina). It became a focused wave-survival game, ideal for learning a vanilla JS game loop. It is Daniel's only project with Vercel auto-deploys.

## Roadmap (plans, not live)

- Persistent one-world F2P: every player keeps one chunk forever, efficiency drops with distance from the centre, factions can connect chunks, admins can edit live and import Minecraft worlds.
- Factories instead of survival: build grids, mines, belts, walls and towers, computed server-side.
- Separate admin panel with a live map and chunk editor.
- Minecraft import: `.schematic`/`.schem` and region folders mapped to game blueprints.
- Hosting on Daniel's own server (kranwerk), free to play without pay-to-win.

## Licence

MIT since 2026-10-24, see [LICENSE](LICENSE). Older states remain GNU GPLv3.

## Resources

- [Security policy](SECURITY.md) · [Contributing](CONTRIBUTING.md)
- [Code of conduct](CODE_OF_CONDUCT.md) · [Changelog](CHANGELOG.md)
- [Cheat sheet](cheat-sheet.md)

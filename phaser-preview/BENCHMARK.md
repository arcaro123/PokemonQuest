# Browser performance checks

The game uses Phaser Canvas by default. `?level=1&renderer=webgl` explicitly requests WebGL. In headless Chromium, forcing SwiftShader on a 2D canvas added substantial overhead. The default tests let Chromium choose its normal 2D rendering path. Set `PQ_RENDERER=webgl` to measure the software WebGL path separately.

## Phaser movement and combat

After `npm run build`, run `npx playwright test browser/benchmark.spec.ts`. After a short warm-up, the test moves, jumps and fires for 60 seconds. It saves the engine intervals, browser version, renderer and attack count to `evidence/phaser-60s.json`.

## Matched keyboard replay

The comparison uses a temporary copy of the visual Python game with one timing callback per iteration. It waits for the Python game loop to enter the playing state. The original source and the public site are never used as test servers.

1. Follow the isolated build steps in the `legacy` job in [phaser-check.yml](../.github/workflows/phaser-check.yml). Install Python 3.12, pygame and pygbag in a virtual environment. Run `browser/prepare_legacy.py` on the temporary copy of `visual/main.py` before compiling it.
2. Serve the resulting `game_visual/build/web` on localhost with `python3 -m http.server 4174 --bind 127.0.0.1 --directory game_visual/build/web` from the repository root.
3. From `phaser-preview/`, run the command below. Chromium must be able to load Pygbag's runtime from the pygame-web CDN.

```sh
PQ_LEGACY_URL=http://127.0.0.1:4174/ PQ_REPEATS=3 npx playwright test browser/compare-legacy.spec.ts
```

Without `PQ_REPEATS=3`, CI runs one pair. Each pair uses fresh pages in the same browser context, level 1 on normal difficulty, a 1024 × 720 game surface, a three-second warm-up and a one-minute replay. The same 30 cycles of left, right, jump and crouch keep both players near the entrance. Identical key timings can yield different paths because the two simulations integrate movement differently.

The report in `evidence/paired-replay.json` separates game loop intervals from browser animation callbacks. It includes FPS, p95, p99, the longest frame, intervals over 50 ms, page readiness and JS heap where supported. Readiness includes menu navigation in Pygbag. Browser JS heap excludes many GPU and WebAssembly allocations. Treat both as diagnostics. Trials after the first can benefit from caching. The test checks page visibility, gameplay state, measured duration and uncaught errors.

Results apply to the tested browser and scenario. They do not establish complete gameplay parity, physical input-to-display latency or sustained performance in every encounter. Run the same replay on target hardware and verify the full campaign before release.

## Resultats de les tres comparacions al nivell 1

En aquest entorn, **Phaser Canvas ha assolit una mitjana de 59,84 FPS i Pygame amb Pygbag, de 30,42 FPS**. En els tres minuts mesurats per motor, Phaser ha registrat 5 intervals de més de 50 ms i Pygame, 112.

| Prova | Motor | FPS | p95 (ms) | p99 (ms) | Intervals de més de 50 ms |
|---:|:---|---:|---:|---:|---:|
| 1 | Pygame | 30,38 | 40,8 | 79,7 | 46 |
| 1 | Phaser | 59,92 | 17,1 | 19,3 | 1 |
| 2 | Pygame | 29,97 | 42,8 | 66,8 | 41 |
| 2 | Phaser | 59,79 | 17,4 | 19,5 | 2 |
| 3 | Pygame | 30,91 | 40,9 | 54,4 | 25 |
| 3 | Phaser | 59,82 | 17,5 | 20,1 | 2 |

Les dades provenen del bucle de joc (`game` a `evidence/paired-replay.json`). Els percentils p95 i p99 indiquen el temps màxim entre actualitzacions per al 95 % i el 99 % dels intervals, respectivament.

Les proves s'han executat en Chromium 156.0.8078.79 sense interfície gràfica, a 1024 × 720 i en dificultat normal. A cada prova s'ha obert una pàgina nova per motor, primer amb Pygame i després amb Phaser. Després de 3 segons d'escalfament, cada motor ha rebut la mateixa seqüència de tecles durant 60 segons prop de l'entrada del nivell. Una compilació de Vite pot haver coincidit amb el primer escalfament. Aquest recorregut no permet extrapolar el rendiment als combats finals ni a altres dispositius.

# Phaser migration status

The Phaser source lives in `phaser-preview/`. GitHub Pages builds the release from `main` and serves it at `/PokemonQuest/play-visual/`. The Pygame versions remain available at `play/` and `play-visual-v1/` with their own save keys. Run these commands in this directory with Node 22 or newer.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Set `PQ_CHROMIUM` to an installed Chromium executable to use that binary. See [BENCHMARK.md](BENCHMARK.md) for the paired test, which also needs an isolated Pygbag build.

## Play and persistence

- Open the root to choose a difficulty, buy upgrades, view records and medals, or start or resume a campaign. The game requires a keyboard. The menus work on touch devices.
- Move with A/D or the horizontal arrows. Jump with Space, W or Up. Press twice to double jump. Down or S crouches on solid ground and drops through a floating ledge. Release the key and press again to drop another level. Buy the last upgrade for a character to enable the basic (X/J) and special (C/K) attacks.
- Switch between installed characters with 1–6 or Tab. Each retains its remaining extra lives during the level. P or Esc pauses the scene. N toggles sound.
- When a character runs out of lives, choose a remaining teammate with their number key, click their card or use Enter and B for the first two options. Fallen characters stay out for the rest of the campaign. The final encounter restores its remaining health and phase after a loss. Losing all six characters ends the campaign and leaves the points, upgrades, records and medals in the profile.
- The campaign restores the saved level, layout variant, character, difficulty and cumulative death count. The current attempt restarts on reload. Reopening an old link cannot award points twice or skip a level.
- Pickups are worth one point in levels 1–4, two in levels 5–7, and three in levels 8–10, plus personal bonuses. A rapid third or subsequent pickup by the same character adds one point. Death forfeits only that character’s unbanked points, including on an extra-life revival. Pickups still count toward the gate; surviving characters retain their rewards through a handoff in the same regular-level scene. A page reload starts a fresh attempt. Enter the door to bank points. Winning the final encounter awards a medal for the selected difficulty. TOP requires zero deaths, including revivals.
- Q flashes remaining pickups for 2.6 seconds, once per attempt. E activates an evolution after four pickups by a single character (or four confirmed final-boss hits). It lasts 12 seconds, gives 25% more speed and one point of bonus damage, and ends after absorbing one non-fall hit or switching characters. Both Shift keys activate the purchased 42-point dodge for that character, with a 180 ms dodge and a 2.5 s cooldown.
- Optional moving ledges are introduced in level 5; crumbling ledges appear from level 7. Original mandatory routes and pickups do not change.
- The first load on the same origin can read the original visual game's saved points, upgrades, records and medals. The classic profile is a fallback. Only `pokemonquest-phaser-v1` is written. A private preview on a different origin has separate browser storage.
- A direct link such as `?level=3&variant=2` opens practice. It cannot grant campaign rewards. F9 puts timing diagnostics in the status bar.

## Private level review

After building, serve the contents of `dist` on port 3000 and run `node review/capture.mjs` with Node 24 and Chromium. Set `REVIEW_URL` for another local port. The script generates a private gallery at `/revisio/` from the 33 practice scenes. Ordinary Vite builds clear this directory. The visitor can compare terrain diagrams with captures and open practice links. Local notes use a separate browser storage key. They are never submitted automatically.

## Verification scope

Unit tests cover level layouts, shop prices, movement modifiers, boss phases, rewards, profile validation and conversion. A 60 Hz trajectory test checks for paths to each platform and back across 33 layouts using base abilities, with enemies and hazards excluded.

Playwright covers the menus, keyboard inputs, pause, attack damage, character collision sizes, deaths, retries and final medals. Separate keyboard tests play level 1 through its exit and defeat the final boss on easy. They start with saved upgrades and use keyboard inputs throughout each level. The eleven-level checkpoint test positions the player, disables regular enemies and applies damage through the boss health API. It verifies level transitions and persistence independently of encounter balance. Test-only scene access is injected into the Playwright response.

All six characters and 18 regional enemies are enabled. See [the art notes](src/player/ASSETS.md) for animation coverage and how to regenerate the first three characters. Full difficulty balance, longer runs on different hardware and asset provenance remain open before release. The private review gallery is excluded from the Pages build.

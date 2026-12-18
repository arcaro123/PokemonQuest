# Player and enemy artwork

The preview uses the six members in shortcut order. Pikachu, Jolteon and Flareon use frame sequences based on the project’s hand drawings. Their source rigs are in `artwork/starter-rigs.mjs`. With Playwright and Chromium available, run `node artwork/animate.mjs` from this directory's project root (`phaser-preview`) to regenerate those three sets. Set `PQ_CHROMIUM` to an installed executable if needed. The original assets remain untouched.

Vaporeon, Leafeon and Umbreon use the transparent art from `poke.zip`. Each player faces right. PNG sheets use 112-pixel square cells with the baseline at 104 and nominal height of 84. The game presents this as 60 world pixels, separately from physics. The menu uses the standalone portraits.

- Each movement or action sheet contains nine frames in reading order. Frame sequences skip near-identical end poses when looping. Vaporeon's jump uses the last four clean airborne poses. Umbreon's jump reuses airborne running poses because the archive did not include a separate jump sheet.
- Crouching uses a low pose from Vaporeon's special, Leafeon's jump and Umbreon's run. The first three characters have a separate crouching pose.
- The six members keep separate upgrade levels and remaining lives. Unlocking the final shop item enables attacks in campaign mode. Practice enables them directly.

The 18 enemy designs use lossless WebP. The original movement sheets supplied nine cells each. Ten enemies use these frames. Beedrill, Butterfree, Scyther, Wingull, Pelipper, Krabby, Zubat and Golbat move with their original routes and a single drawing each. The walking sequence stored in the Krabby folder depicts Magmar and is assigned to Magmar. Duskull switches to its attack art at close range and plays a separate defeat sequence.

`src/enemies/art.ts` defines facing, visible bounds and frame counts. `src/enemies/appearance.ts` selects drawings per route. The volcano introduces the floating ghosts before the final encounter. The animation changes do not enlarge collision areas or alter patrol paths.

// Source rigs for the three hand-drawn starters. Pose and palette references:
// ../assets/{pikachu,baix,jolteon,flareon}.png and their original running cycles.
// Bake once with node artwork/animate.mjs. Only the compact PNGs ship to the game.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { drawPose } from './starter-rigs.mjs';

const browser = await chromium.launch({ executablePath: process.env.PQ_CHROMIUM });
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: drawPose.toString() });
  for (const actor of ['pikachu', 'jolteon', 'flareon']) {
    const dir = 'public/actors/players/' + actor;
    mkdirSync(dir, { recursive: true });
    for (const clip of ['idle', 'run', 'duck', 'jump', 'attack', 'special', 'portrait']) {
      const result = await page.evaluate(
        ({ actor, clip }) => {
          const single = ['duck', 'portrait'].includes(clip);
          const size = clip === 'portrait' ? 224 : 112;
          const output = document.createElement('canvas');
          output.width = output.height = size * (single ? 1 : 3);
          const ctx = output.getContext('2d');
          for (let i = 0; i < (single ? 1 : 9); i++) {
            ctx.save();
            ctx.translate((i % 3) * size, Math.floor(i / 3) * size);
            ctx.scale(size / 112, size / 112);
            ctx.beginPath();
            ctx.rect(0, 0, 112, 112);
            ctx.clip();
            drawPose(ctx, actor, clip === 'portrait' ? 'idle' : clip, i);
            ctx.restore();
          }
          return output.toDataURL().split(',')[1];
        },
        { actor, clip },
      );
      writeFileSync(dir + '/' + clip + '.png', Buffer.from(result, 'base64'));
    }
  }
} finally {
  await browser.close();
}

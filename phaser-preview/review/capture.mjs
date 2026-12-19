// Local, opt-in design review only. Run after building and serving dist on port 3000.
// A normal build never generates this gallery or includes its review controls.
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { routes } from '../src/levels/layouts.ts';
import { biomeFor } from '../src/biomes/regions.ts';
import { decimetres } from '../src/core/heights.ts';

const dir = 'dist/revisio/';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.PQ_CHROMIUM });
const team = ['Jolteon', 'Flareon', 'Pikachu', 'Leafeon', 'Vaporeon', 'Umbreon'];
const review = [];
try {
  const page = await browser.newPage({
    baseURL: process.env.REVIEW_URL || 'http://127.0.0.1:3000',
    viewport: { width: 1024, height: 768 },
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()]);
  });
  // Only the capture browser gets access to the scene object.
  await page.route('**/game-*.js', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(/__pq:\s*\{/, '__pq:{scene:this,');
    await route.fulfill({ response, body });
  });
  const door = async (name) => {
    const buf = await page.evaluate(() => {
      const cut = document.createElement('canvas');
      cut.width = 128;
      cut.height = 134;
      cut.getContext('2d').drawImage(document.querySelector('canvas'), 884, 544, 128, 134, 0, 0, 128, 134);
      return cut.toDataURL('image/png').split(',')[1];
    });
    writeFileSync(dir + name + '.png', Buffer.from(buf, 'base64'));
  };
  for (let level = 1; level <= 11; level++)
    for (let v = 0; v < 3; v++) {
      const id = level + 'ABC'[v];
      const character = team[((level - 1) * 3 + v) % team.length];
      const url = '?level=' + level + '&variant=' + v + '&difficulty=normal&character=' + character;
      await page.goto('/' + url);
      await page.waitForFunction(() => window.__pq?.snapshot().grounded, null, { timeout: 12000 });
      const result = await page.evaluate(async () => {
        const { scene, snapshot } = window.__pq;
        const s = snapshot();
        const canvas = document.querySelector('canvas');
        const balls = scene.balls.getChildren().map((b) => [b.x, b.y]);
        let best = Infinity,
          image;
        for (let tick = 0; tick < 27; tick++) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          const actors = scene.enemies.map((e) => e.sprite.getBounds());
          let penalty = 0;
          for (const [i, r] of actors.entries()) {
            const intersects = (l, t, w, h) =>
              Math.max(0, Math.min(r.right, l + w) - Math.max(r.left, l)) *
              Math.max(0, Math.min(r.bottom, t + h) - Math.max(r.top, t));
            for (const [x, y] of balls) penalty += intersects(x - 19, y - 19, 38, 38) * 2;
            for (const q of actors.slice(0, i)) penalty += intersects(q.x, q.y, q.width, q.height);
          }
          if (penalty < best) {
            best = penalty;
            image = canvas.toDataURL('image/webp', 0.94).split(',')[1];
          }
          if (!penalty) break;
        }
        return {
          image,
          balls,
          count: s.enemies.length,
          character: s.character,
          variant: s.variant,
          level: s.level,
          hp: s.boss?.hp,
          heights: s.displayHeight,
        };
      });
      const data = routes[level][v];
      if (
        result.level !== level ||
        result.variant !== v ||
        result.character !== character ||
        Math.abs((result.heights * 84) / 112 - decimetres[character] * 8) > 0.01 ||
        (level === 11 ? result.hp !== 22 : result.balls.length !== 8 || result.count === 0) ||
        errors.length
      )
        throw Error(JSON.stringify({ id, errors, result: { ...result, image: undefined } }));
      writeFileSync(dir + id + '.webp', Buffer.from(result.image, 'base64'));
      review.push({
        id,
        level,
        v,
        biome: biomeFor(level).name,
        character,
        ...data,
        balls: result.balls,
        count: result.count,
        url,
      });
      if (id === '1A') {
        await door('tancada');
        await page.evaluate(() => {
          const scene = window.__pq.scene;
          for (const b of scene.balls.getChildren()) scene.collect(b);
        });
        await page.waitForTimeout(875);
        await door('oberta');
      }
      console.log(id, character, result.count, result.balls.length);
    }
  writeFileSync(dir + 'routes.js', 'window.routes=' + JSON.stringify(review) + ';');
  for (const name of ['index.html', 'review.css', 'review.js'])
    if (existsSync('review/' + name)) copyFileSync('review/' + name, dir + name);
} finally {
  await browser.close();
}

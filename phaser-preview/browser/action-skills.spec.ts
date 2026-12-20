import { test, expect, type Page } from '@playwright/test';
import { captureScene } from './scene-fixture';
import { emptySave, saveKey } from '../src/save/profile';

async function start(page: Page) {
  await captureScene(page);
  const data = emptySave();
  data.run = { level: 8, variant: 1, deaths: 0, character: 'Pikachu', difficulty: 'facil' };
  data.upgrades.Pikachu = { esquiva: 1, cua: 1 };
  await page.addInitScript(({ key, data }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data));
  }, { key: saveKey, data });
  await page.goto('/?campaign=1&level=8&variant=1');
  await page.waitForFunction(() => (window as any).__pq?.ready);
  // Keep the frame timing assertions independent of unrelated patrols and sky hazards.
  await page.evaluate(() => {
    const scene = (window as any).__pq.scene;
    for (const enemy of scene.enemies) enemy.sprite.disableBody(true, true);
    scene.sky.update = () => false;
  });
}

const state = (page: Page) => page.evaluate(() => (window as any).__pq.snapshot());

async function pickUp(page: Page, count: number) {
  await page.evaluate((count) => {
    const scene = (window as any).__pq.scene;
    for (const ball of scene.balls.getChildren().filter((b: any) => b.active).slice(0, count))
      scene.collect(ball);
  }, count);
}

test('Q flashes pending pickups once, E speeds up and absorbs one hit, both Shifts dodge', async ({ page }) => {
  await start(page);
  await page.keyboard.press('q');
  await expect.poll(async () => (await state(page)).revealMs).toBeGreaterThan(0);
  await page.keyboard.press('e');
  expect((await state(page)).evolveMs).toBe(0);
  await pickUp(page, 4);
  expect(await state(page)).toMatchObject({ pickupValue: 3, collected: 4, pendingPoints: 14, evolveCharge: 4 });
  await page.keyboard.press('e');
  await expect.poll(async () => (await state(page)).evolveMs).toBeGreaterThan(0);
  await page.keyboard.down('d');
  await expect.poll(async () => (await state(page)).vx).toBe(450);
  await page.keyboard.up('d');
  await page.keyboard.press('x');
  await expect.poll(() => page.evaluate(() => {
    const shots = (window as any).__pq.scene.activeShots;
    return [...shots.values()].map((shot: any) => shot.spec.damage);
  })).toContain(2);
  const absorbed = await page.evaluate(() => {
    const { scene, snapshot } = (window as any).__pq;
    const pending = snapshot().pendingPoints;
    scene.hurt();
    const after = snapshot();
    return { lost: pending - after.pendingPoints, evolved: after.evolveMs > 0, deaths: after.deaths };
  });
  expect(absorbed).toEqual({ lost: 0, evolved: false, deaths: 0 });
  await page.keyboard.press('e');
  expect((await state(page)).evolveMs).toBe(0);
  await page.waitForFunction(() => !(window as any).__pq.snapshot().revealMs);
  await page.keyboard.press('q');
  expect((await state(page)).revealMs).toBe(0);
  await page.evaluate(() => {
    const scene = (window as any).__pq.scene;
    const tryHit = (event: KeyboardEvent) => {
      if (event.code !== 'ShiftLeft') return;
      scene.input.keyboard.off('keydown', tryHit);
      scene.hurt();
    };
    scene.input.keyboard.on('keydown', tryHit);
  });
  await page.keyboard.press('ShiftLeft');
  await expect.poll(async () => (await state(page)).dodgeCooldown).toBeGreaterThan(0);
  expect((await state(page)).deaths).toBe(0);
  await page.waitForFunction(() => !(window as any).__pq.snapshot().dodgeCooldown);
  await page.keyboard.press('ShiftRight');
  await expect.poll(async () => (await state(page)).dodgeCooldown).toBeGreaterThan(0);
});

test('a fallen teammate loses only their own unbanked points and the next teammate continues', async ({ page }) => {
  await start(page);
  await pickUp(page, 1);
  await page.keyboard.press('2');
  await expect.poll(async () => (await state(page)).character).toBe('Jolteon');
  await pickUp(page, 1);
  expect(await state(page)).toMatchObject({ pendingPoints: 6, collected: 2 });
  await page.evaluate(() => (window as any).__pq.scene.hurt());
  await expect.poll(async () => (await state(page)).gameOver).toBe(true);
  expect(await state(page)).toMatchObject({ pendingPoints: 3, collected: 2, deaths: 1 });
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await state(page)).gameOver).toBe(false);
  expect(await state(page)).toMatchObject({ character: 'Pikachu', pendingPoints: 3, collected: 2, deaths: 1, variant: 1 });
  await page.getByRole('button', { name: 'Pausa', exact: true }).click();
  expect((await state(page)).paused).toBe(true);
});
